# SPDX-License-Identifier: AGPL-3.0-or-later
"""Wikimedia Commons image search.

API: ``GET https://commons.wikimedia.org/w/api.php`` (``generator=search`` in the File namespace
plus ``prop=imageinfo``). Rules (https://www.mediawiki.org/wiki/API:Etiquette and the Wikimedia
User-Agent policy): an informative User-Agent with contact details, requests in series, and
caching. robots.txt disallows ``/w/`` for crawlers; the API documentation invites identified
clients, so this is the documented-API exception of CLAUDE.md. Only the dish name is sent.
"""

from __future__ import annotations

from typing import Any

import httpx

from annona_core.photos import PHOTO_TYPES, PhotoCandidate, plain_text
from annona_providers.base import ProviderError
from annona_providers.http import PoliteTransport

from ..ingest.off import off_user_agent

API = "https://commons.wikimedia.org/w/api.php"
DOCS = "https://www.mediawiki.org/wiki/API:Etiquette"
THUMB_WIDTH = 800
MAX_PHOTO_BYTES = 3 * 1024 * 1024
MIN_INTERVAL_SECONDS = 1.0  # one request at a time, never in parallel


class WikimediaClient:
    def __init__(self, *, transport: httpx.BaseTransport | None = None) -> None:
        self._client = httpx.Client(
            transport=transport
            or PoliteTransport(
                min_interval=MIN_INTERVAL_SECONDS,
                agent=off_user_agent(),
                robots_exception=True,
                exception_reason=f"documented Wikimedia API ({DOCS})",
            ),
            timeout=20.0,
        )

    def close(self) -> None:
        self._client.close()

    def search(self, query: str, limit: int = 8) -> list[PhotoCandidate]:
        """Bitmap files matching ``query``, best match first (licence not filtered here)."""
        params = {
            "action": "query",
            "format": "json",
            "formatversion": "2",
            "generator": "search",
            "gsrnamespace": "6",
            "gsrlimit": str(limit),
            "gsrsearch": f"{query} filetype:bitmap",
            "prop": "imageinfo",
            "iiprop": "url|mime|size|extmetadata",
            "iiurlwidth": str(THUMB_WIDTH),
            "iiextmetadatafilter": "LicenseShortName|Artist|ImageDescription|ObjectName",
        }
        try:
            response = self._client.get(API, params=params)
            response.raise_for_status()
            pages = response.json().get("query", {}).get("pages", [])
        except (httpx.HTTPError, ValueError) as error:
            raise ProviderError(f"Wikimedia Commons search failed: {error}") from error
        pages = sorted(pages, key=lambda p: p.get("index", 0))
        return [c for c in (_candidate(p) for p in pages) if c is not None]

    def download(self, url: str) -> tuple[bytes, str]:
        """(bytes, media type) of a scaled photo; refuses non-photos and oversized files."""
        try:
            response = self._client.get(url, follow_redirects=True)
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise ProviderError(f"photo download failed: {error}") from error
        media_type = response.headers.get("content-type", "").split(";")[0].strip()
        if media_type not in PHOTO_TYPES:
            raise ProviderError(f"not a photo: {media_type or 'unknown type'}")
        if len(response.content) > MAX_PHOTO_BYTES:
            raise ProviderError("photo too large")
        return response.content, media_type


def _candidate(page: dict[str, Any]) -> PhotoCandidate | None:
    infos = page.get("imageinfo") or []
    if not infos:
        return None
    info = infos[0]
    meta = info.get("extmetadata") or {}

    def text(key: str) -> str:
        return plain_text(str((meta.get(key) or {}).get("value", "")))

    image_url = info.get("thumburl") or info.get("url")
    if not image_url or not info.get("descriptionurl"):
        return None
    title = str(page.get("title", "")).removeprefix("File:")
    return PhotoCandidate(
        title=title,
        description=(text("ImageDescription") or text("ObjectName"))[:200],
        image_url=image_url,
        page_url=info["descriptionurl"],
        license=text("LicenseShortName"),
        artist=text("Artist")[:120],
        mime=str(info.get("mime", "")),
        width=int(info.get("width") or 0),
    )
