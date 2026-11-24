# SPDX-License-Identifier: AGPL-3.0-or-later
"""Optional AI-generated dish photos (off unless ``ANNONA_IMAGE_MODEL`` is set).

Each image costs money with most providers and not every provider can draw, so it is a separate
setting from the text models, used only when Wikimedia Commons has no suitable photo, and every
result is stored so a recipe is drawn at most once.
"""

from __future__ import annotations

import base64
import os
import time
from datetime import UTC, datetime
from decimal import Decimal
from typing import Protocol

import httpx

from annona_core.llm import Tier
from annona_core.llm.types import UsageRecord

from ..config import load_env

TASK = "meal_photo_generate"
PROMPT = (
    'Appetising, realistic food photograph of the home-cooked dish "{title}", served on a plate, '
    "natural light, top-down three-quarter view, no text, no people, no logos."
)


class PhotoGenerator(Protocol):
    def __call__(self, title: str) -> tuple[bytes, str]:
        """(bytes, media type) of a picture of the dish."""
        ...


def image_model() -> str | None:
    load_env()
    return os.environ.get("ANNONA_IMAGE_MODEL", "").strip() or None


class LiteLLMPhotoGenerator:
    """Draws with LiteLLM's ``image_generation``; records the call in the usage table."""

    def __init__(self, model: str, usage) -> None:
        self.model = model
        self.usage = usage

    def __call__(self, title: str) -> tuple[bytes, str]:
        import litellm  # heavy: imported only when a picture is actually drawn

        started = time.monotonic()
        error: str | None = None
        cost: Decimal | None = None
        try:
            response = litellm.image_generation(
                prompt=PROMPT.format(title=title), model=self.model, n=1, size="1024x1024"
            )
            hidden = getattr(response, "_hidden_params", None) or {}
            if hidden.get("response_cost") is not None:
                cost = Decimal(str(hidden["response_cost"]))  # as reported, never guessed
            item = response.data[0]
            if getattr(item, "b64_json", None):
                return base64.b64decode(item.b64_json), "image/png"
            if getattr(item, "url", None):
                downloaded = httpx.get(item.url, timeout=60.0)
                downloaded.raise_for_status()
                media_type = downloaded.headers.get("content-type", "image/png").split(";")[0]
                return downloaded.content, media_type
            raise RuntimeError("the image model returned no picture")
        except Exception as exc:
            error = str(exc)[:500]
            raise
        finally:
            if self.usage is not None:
                self.usage.record(
                    UsageRecord(
                        at=datetime.now(UTC),
                        task=TASK,
                        tier=Tier.LARGE,
                        model=self.model,
                        input_tokens=None,
                        output_tokens=None,
                        cost_usd=cost,
                        latency_ms=int((time.monotonic() - started) * 1000),
                        success=error is None,
                        error=error,
                    )
                )
