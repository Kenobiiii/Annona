# SPDX-License-Identifier: AGPL-3.0-or-later
"""Find, store and describe the photo of a planned meal's recipe.

Files live in :func:`photos_dir` as ``recipe-<id>.<ext>`` with a ``recipe-<id>.json`` sidecar
(source and attribution), so no database change is needed. "No photo found" is remembered for
:data:`RETRY_AFTER` so the services are not asked again on every screen refresh; network and
model errors are not remembered.
"""

from __future__ import annotations

import json
import logging
import os
from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import UTC, date, datetime, timedelta
from functools import partial
from pathlib import Path
from typing import Literal, Protocol

from sqlalchemy.engine import Engine
from sqlmodel import Session

from annona_core.domain import MealSlot
from annona_core.llm import LLMClient, LLMError, LLMRequest, Message, Tier
from annona_core.photos import (
    PhotoCandidate,
    PhotoChoice,
    check_choice,
    search_queries,
    usable,
)
from annona_providers.base import ProviderError

from ..planner.recipes import load_meal
from .generate import PhotoGenerator

log = logging.getLogger(__name__)

RETRY_AFTER = timedelta(days=30)
EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
TASK = "pick_meal_photo"
SYSTEM = (
    "You choose the photo for a recipe card. You get a dish name and numbered photo files from "
    "Wikimedia Commons (file name and description). Answer the index of the one photo that shows "
    "a cooked or plated dish of the same kind with the same main ingredient; sides, garnishes and "
    "small differences are fine, a different main ingredient is not. Answer null if none fits: a "
    "wrong photo is worse than no photo. Do not pick raw ingredients, shops, menus, people, "
    "packaging or maps."
)

Source = Literal["wikimedia", "ai", "none"]


class Searcher(Protocol):
    def search(self, query: str, limit: int = 8) -> list[PhotoCandidate]: ...
    def download(self, url: str) -> tuple[bytes, str]: ...


@dataclass(frozen=True)
class PhotoInfo:
    recipe_id: int
    source: Source
    file: str | None = None
    title: str | None = None
    author: str | None = None
    license: str | None = None
    page_url: str | None = None
    checked_at: str | None = None


def photos_dir(engine: Engine) -> Path:
    """``ANNONA_PHOTOS_DIR``, or ``photos/`` next to the SQLite file (like receipts)."""
    configured = os.environ.get("ANNONA_PHOTOS_DIR")
    if configured:
        return Path(configured)
    database = engine.url.database
    if engine.dialect.name == "sqlite" and database and database != ":memory:":
        return Path(database).parent / "photos"
    return Path("data/photos")


def photo_file(folder: Path, recipe_id: int) -> Path | None:
    """The stored picture of a recipe, if any."""
    info = _read(folder, recipe_id)
    if info is None or info.file is None:
        return None
    path = folder / info.file
    return path if path.is_file() else None


def meal_photo(
    session: Session,
    folder: Path,
    llm_factory: Callable[[Session], LLMClient],
    household_id: int,
    day: date,
    slot: MealSlot,
    *,
    search: Searcher,
    generate: PhotoGenerator | None = None,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> PhotoInfo:
    """The photo of the meal's recipe: stored, else searched (and, if enabled, generated)."""
    recipe = load_meal(session, household_id, day, slot).recipe
    assert recipe.id is not None
    stored = _read(folder, recipe.id)
    if stored is not None and (stored.source != "none" or not _stale(stored, now())):
        return stored

    stamp = now().isoformat()
    try:
        found = _from_commons(session, llm_factory, recipe.title, search)
    except (ProviderError, LLMError) as error:
        log.warning("photo search for recipe %s failed: %s", recipe.id, error)
        found = None
        if generate is None:
            return PhotoInfo(recipe_id=recipe.id, source="none")  # transient: not remembered
    if found is not None:
        candidate, data, media_type = found
        return _store(
            folder,
            PhotoInfo(
                recipe_id=recipe.id,
                source="wikimedia",
                file=f"recipe-{recipe.id}.{EXTENSIONS[media_type]}",
                title=candidate.title,
                author=candidate.artist or None,
                license=candidate.license,
                page_url=candidate.page_url,
                checked_at=stamp,
            ),
            data,
        )
    if generate is not None:
        try:
            data, media_type = generate(recipe.title)
        except Exception as error:  # provider errors vary; never break the screen
            log.warning("photo generation for recipe %s failed: %s", recipe.id, error)
            return PhotoInfo(recipe_id=recipe.id, source="none")
        if media_type in EXTENSIONS:
            return _store(
                folder,
                PhotoInfo(
                    recipe_id=recipe.id,
                    source="ai",
                    file=f"recipe-{recipe.id}.{EXTENSIONS[media_type]}",
                    checked_at=stamp,
                ),
                data,
            )
    return _store(folder, PhotoInfo(recipe_id=recipe.id, source="none", checked_at=stamp), None)


def _from_commons(
    session: Session,
    llm_factory: Callable[[Session], LLMClient],
    title: str,
    search: Searcher,
) -> tuple[PhotoCandidate, bytes, str] | None:
    """Try :func:`search_queries` in turn; the model judges each batch against the full name."""
    for query in search_queries(title):
        candidates = usable(search.search(query))
        if not candidates:
            continue
        index = _pick(session, llm_factory, title, candidates)
        if index is not None:
            candidate = candidates[index]
            data, media_type = search.download(candidate.image_url)
            return candidate, data, media_type
    return None


def _pick(
    session: Session,
    llm_factory: Callable[[Session], LLMClient],
    title: str,
    candidates: list[PhotoCandidate],
) -> int | None:
    listing = [
        {"index": i, "file": c.title, "description": c.description}
        for i, c in enumerate(candidates)
    ]
    request = LLMRequest(
        tier=Tier.SMALL,
        task=TASK,
        system=SYSTEM,
        messages=(
            Message("user", json.dumps({"dish": title, "photos": listing}, ensure_ascii=False)),
        ),
        max_tokens=64,
    )
    choice = llm_factory(session).complete_json(
        request, PhotoChoice, check=partial(check_choice, count=len(candidates))
    )
    return choice.index


def _sidecar(folder: Path, recipe_id: int) -> Path:
    return folder / f"recipe-{recipe_id}.json"


def _read(folder: Path, recipe_id: int) -> PhotoInfo | None:
    try:
        raw = json.loads(_sidecar(folder, recipe_id).read_text(encoding="utf-8"))
        return PhotoInfo(**raw)
    except (OSError, ValueError, TypeError):
        return None


def _stale(info: PhotoInfo, now: datetime) -> bool:
    if info.checked_at is None:
        return True
    return now - datetime.fromisoformat(info.checked_at) > RETRY_AFTER


def _store(folder: Path, info: PhotoInfo, data: bytes | None) -> PhotoInfo:
    folder.mkdir(parents=True, exist_ok=True)
    if data is not None and info.file is not None:
        (folder / info.file).write_bytes(data)
    _sidecar(folder, info.recipe_id).write_text(json.dumps(asdict(info)), encoding="utf-8")
    return info
