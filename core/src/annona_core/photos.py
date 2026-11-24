# SPDX-License-Identifier: AGPL-3.0-or-later
"""Choosing a dish photo from image-search results. Pure: no I/O, no LLM call.

The server searches (e.g. Wikimedia Commons), this module keeps only files we may show (a free
licence, a photo format, a useful size) and validates the model's pick. The model only answers
*which* candidate shows the dish; everything else is checked here.
"""

from __future__ import annotations

import html
import re

from pydantic import BaseModel, Field

# Licences whose terms allow showing the photo with attribution. NonCommercial/NoDerivatives
# variants are refused by Commons itself, but are checked again here.
_FREE = re.compile(r"^(cc0|public domain|pd\b|cc[ -]by(-sa)?( \d\.\d)?\b)", re.IGNORECASE)
_NOT_FREE = re.compile(r"\b(nc|nd)\b", re.IGNORECASE)
PHOTO_TYPES = frozenset({"image/jpeg", "image/png", "image/webp"})
MIN_WIDTH = 400


class PhotoCandidate(BaseModel):
    title: str = Field(description="file name without the 'File:' prefix")
    description: str = ""
    image_url: str = Field(description="a scaled copy to download")
    page_url: str = Field(description="the file's page, for attribution")
    license: str
    artist: str = ""
    mime: str
    width: int


class PhotoChoice(BaseModel):
    """The model's answer: the index of the photo that shows the dish, or null if none does."""

    index: int | None = Field(default=None, ge=0)


def is_free_license(name: str) -> bool:
    name = name.strip()
    return bool(_FREE.match(name)) and not _NOT_FREE.search(name)


def plain_text(markup: str) -> str:
    """Commons metadata comes as HTML ("<a href=...>Jane</a>"): keep the readable text."""
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())


def usable(candidates: list[PhotoCandidate]) -> list[PhotoCandidate]:
    return [
        c
        for c in candidates
        if is_free_license(c.license) and c.mime in PHOTO_TYPES and c.width >= MIN_WIDTH
    ]


def check_choice(choice: PhotoChoice, count: int) -> None:
    """For ``LLMClient.complete_json(check=...)``: an index must point at a candidate."""
    if choice.index is not None and choice.index >= count:
        raise ValueError(f"index {choice.index} is out of range: there are {count} photos")
