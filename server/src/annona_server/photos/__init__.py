# SPDX-License-Identifier: AGPL-3.0-or-later
"""Dish photos for planned meals: a free photo from Wikimedia Commons, else (if configured) an
AI-generated one. See ``docs/recipes.md``."""

from .service import PhotoInfo, Searcher, meal_photo, photo_file, photos_dir
from .wikimedia import WikimediaClient

__all__ = ["PhotoInfo", "Searcher", "WikimediaClient", "meal_photo", "photo_file", "photos_dir"]
