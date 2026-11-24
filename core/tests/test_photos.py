# SPDX-License-Identifier: AGPL-3.0-or-later
import pytest

from annona_core.photos import (
    PhotoCandidate,
    PhotoChoice,
    check_choice,
    is_free_license,
    plain_text,
    usable,
)


@pytest.mark.parametrize(
    ("name", "free"),
    [
        ("CC0", True),
        ("Public domain", True),
        ("CC BY 4.0", True),
        ("CC BY-SA 3.0", True),
        ("cc-by-sa-4.0", True),
        ("CC BY-NC 2.0", False),
        ("CC BY-NC-SA 4.0", False),
        ("CC BY-ND 4.0", False),
        ("GFDL", False),  # not refused by Commons, but its attribution terms do not fit an app
        ("", False),
    ],
)
def test_free_licenses(name, free):
    assert is_free_license(name) is free


def test_plain_text_strips_markup():
    assert plain_text('<a href="//x">Jane&nbsp;Doe</a>\n (talk)') == "Jane Doe (talk)"


def candidate(**extra) -> PhotoCandidate:
    base = {
        "title": "Paella.jpg",
        "image_url": "https://upload.wikimedia.org/x.jpg",
        "page_url": "https://commons.wikimedia.org/wiki/File:Paella.jpg",
        "license": "CC BY-SA 4.0",
        "mime": "image/jpeg",
        "width": 1200,
    }
    return PhotoCandidate(**{**base, **extra})


def test_usable_keeps_free_photos_of_a_useful_size():
    good = candidate()
    kept = usable(
        [
            good,
            candidate(license="CC BY-NC 2.0"),
            candidate(mime="image/svg+xml"),
            candidate(mime="application/pdf"),
            candidate(width=200),
        ]
    )
    assert kept == [good]


def test_check_choice_rejects_out_of_range():
    check_choice(PhotoChoice(index=None), 0)
    check_choice(PhotoChoice(index=2), 3)
    with pytest.raises(ValueError, match="out of range"):
        check_choice(PhotoChoice(index=3), 3)
