# SPDX-License-Identifier: AGPL-3.0-or-later
"""Meal photos: Wikimedia Commons search (recorded responses), the stored-photo service and its
REST endpoints. No network: every request goes to an httpx.MockTransport."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from annona_core.llm import FakeLLM, Tier
from annona_providers.base import ProviderError
from annona_server.api import create_app
from annona_server.jobs import InlineExecutor, JobRunner
from annona_server.llm import make_llm_client
from annona_server.llm.config import LLMSettings
from annona_server.photos import WikimediaClient

from .test_api import AUTH, MONDAY, TOKEN, setup_home
from .test_planner_db import even_split

FIXTURES = Path(__file__).parent / "fixtures" / "commons"
JPEG = b"\xff\xd8\xff\xe0fake-jpeg"


def commons(search: str = "search_paella.json", photo_type: str = "image/jpeg"):
    """A MockTransport playing Commons: the recorded search, and a tiny 'photo' for any thumb."""
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        if request.url.path == "/w/api.php":
            return httpx.Response(200, json=json.loads((FIXTURES / search).read_text()))
        return httpx.Response(200, content=JPEG, headers={"content-type": photo_type})

    return httpx.MockTransport(handler), calls


def test_search_parses_commons_results_in_rank_order():
    transport, calls = commons()
    found = WikimediaClient(transport=transport).search("paella")
    assert len(found) == 8
    first = found[0]
    assert first.title == "Paella de fruit de mer.jpg"  # index 1 in the response
    assert first.license == "CC0" and first.mime == "image/jpeg" and first.width == 7867
    assert first.page_url.startswith("https://commons.wikimedia.org/wiki/File:")
    assert "<" not in "".join(c.artist for c in found)  # HTML stripped
    assert next(c for c in found if "Valenciana original" in c.title).artist == "Jan Harenburg"
    params = calls[0].url.params
    assert params["gsrsearch"] == "paella filetype:bitmap" and params["gsrnamespace"] == "6"


def test_search_with_no_results_and_downloads_that_are_not_photos():
    transport, _ = commons("search_nothing.json")
    assert WikimediaClient(transport=transport).search("zzqxwv") == []
    transport, _ = commons(photo_type="text/html")
    with pytest.raises(ProviderError, match="not a photo"):
        WikimediaClient(transport=transport).download("https://thumb.wikimedia.org/x.jpg")


# ---- the REST API -----------------------------------------------------------------------------


class Pick:
    """What the fake 'small model' answers to the photo question (and how often it was asked)."""

    def __init__(self) -> None:
        self.index: int | None = 0
        self.asked = 0

    def __call__(self, request) -> str:
        if request.task == "pick_meal_photo":
            self.asked += 1
            photos = json.loads(request.messages[0].text)["photos"]
            assert all({"index", "file", "description"} <= p.keys() for p in photos)
            return json.dumps({"index": self.index})
        return even_split(request)


@pytest.fixture
def api(engine, shop, tmp_path, monkeypatch):
    monkeypatch.setenv("ANNONA_PHOTOS_DIR", str(tmp_path / "photos"))
    monkeypatch.delenv("ANNONA_IMAGE_MODEL", raising=False)
    pick = Pick()
    transport, calls = commons()
    app = create_app(
        engine=engine,
        runner=JobRunner(engine, InlineExecutor()),
        token=TOKEN,
        llm_factory=lambda session: make_llm_client(
            session,
            settings=LLMSettings(models={Tier.SMALL: "fake/s", Tier.LARGE: "fake/l"}),
            backend=FakeLLM(responder=pick),
        ),
        photo_search_factory=lambda: WikimediaClient(transport=transport),
    )
    with TestClient(app) as client:
        setup_home(client)
        body = {"store_id": "demo", "schedule": {"week_start": MONDAY.isoformat(), "weekdays": [0]}}
        job = client.post("/api/v1/plans", json=body, headers=AUTH).json()
        assert client.get(job["status_url"], headers=AUTH).json()["status"] == "done"
        yield client, pick, calls, tmp_path / "photos"


LUNCH = {"day": MONDAY.isoformat(), "slot": "lunch"}


def test_finds_stores_and_serves_a_free_photo_once(api):
    client, pick, calls, folder = api
    info = client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH).json()
    assert info["source"] == "wikimedia" and info["license"] == "CC0"
    assert info["page_url"].startswith("https://commons.wikimedia.org/wiki/File:")
    picture = client.get(info["url"], headers=AUTH)
    assert picture.status_code == 200 and picture.content == JPEG
    assert client.get(info["url"]).status_code == 401  # the picture needs the token too

    again = client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH).json()
    assert again == info
    assert pick.asked == 1 and len(calls) == 2  # one search + one download, then stored
    assert sorted(p.suffix for p in folder.iterdir()) == [".jpg", ".json"]


def test_remembers_no_match_for_a_while(api, monkeypatch):
    client, pick, calls, folder = api
    pick.index = None  # the model sees no photo of this dish
    info = client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH).json()
    assert info == {
        "source": "none",
        "url": None,
        "author": None,
        "license": None,
        "page_url": None,
    }
    client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH)
    assert len(calls) == 1  # not searched again

    sidecar = next(folder.glob("*.json"))
    old = json.loads(sidecar.read_text())
    old["checked_at"] = (datetime.now(UTC) - timedelta(days=31)).isoformat()
    sidecar.write_text(json.dumps(old))
    info = client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH).json()
    assert len(calls) == 2  # stale: Commons is searched again...
    assert pick.asked == 1  # ...but the same candidates reuse the stored model answer
    assert info["source"] == "none"


def test_an_out_of_range_pick_is_repaired_or_refused(api):
    client, pick, _, _ = api
    pick.index = 99  # invalid twice: the client's one repair also fails -> no photo, not stored
    info = client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH).json()
    assert info["source"] == "none" and pick.asked == 2


def test_unknown_meal_and_other_households_photos(api):
    client, *_ = api
    missing = client.get("/api/v1/meals/photo", params={**LUNCH, "day": "2026-12-01"}, headers=AUTH)
    assert missing.status_code == 404
    assert client.get("/api/v1/photos/recipes/9999", headers=AUTH).status_code == 404


def test_generates_a_picture_when_commons_has_none(api, monkeypatch):
    from annona_server.photos import generate

    client, pick, _, _ = api
    pick.index = None
    drawn: list[str] = []

    class Fake:
        def __init__(self, model, usage):
            assert model == "openai/test-image"

        def __call__(self, title):
            drawn.append(title)
            return b"\x89PNG-fake", "image/png"

    monkeypatch.setenv("ANNONA_IMAGE_MODEL", "openai/test-image")
    monkeypatch.setattr("annona_server.api.routes.recipes.LiteLLMPhotoGenerator", Fake)
    assert generate.image_model() == "openai/test-image"
    info = client.get("/api/v1/meals/photo", params=LUNCH, headers=AUTH).json()
    assert info["source"] == "ai" and info["author"] is None and len(drawn) == 1
    assert client.get(info["url"], headers=AUTH).content == b"\x89PNG-fake"


def test_tries_the_plain_dish_when_the_full_name_finds_nothing(session, tmp_path):
    from annona_core.llm import LLMClient
    from annona_server.photos.service import _from_commons

    searched: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path != "/w/api.php":
            return httpx.Response(200, content=JPEG, headers={"content-type": "image/jpeg"})
        searched.append(request.url.params["gsrsearch"])
        name = "search_nothing.json" if len(searched) == 1 else "search_paella.json"
        return httpx.Response(200, json=json.loads((FIXTURES / name).read_text()))

    pick = Pick()
    llm = LLMClient(FakeLLM(responder=pick), {Tier.SMALL: "fake/s", Tier.LARGE: "fake/l"})
    found = _from_commons(
        session,
        lambda _: llm,
        "Paella con alcachofas",
        WikimediaClient(transport=httpx.MockTransport(handler)),
    )
    assert found is not None and found[0].license == "CC0"
    assert searched == ["Paella con alcachofas filetype:bitmap", "Paella filetype:bitmap"]
    assert pick.asked == 1  # the model judged only the batch that had photos
