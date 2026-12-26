"""サイズ指定もリンクも無い画像にだけ riddle-image の印が付くことを、実ビルドで確かめる。"""

from pathlib import Path

import pytest
from lxml.html import fromstring

#: testroot の画像のうち、印が付くものの alt。
UNLINKED = {"本文", "図", "CSV", "リスト"}


def _marked_alts(app) -> set[str]:
    """ビルドした index.html で、印の付いた画像の alt を集める。"""
    app.build()
    html = (Path(app.outdir) / "index.html").read_text(encoding="utf-8")
    return {img.get("alt") for img in fromstring(html).cssselect(".riddle-image")}


@pytest.mark.sphinx("html", testroot="unlinked-images", warningiserror=True)
def test_サイズ指定もリンクも無い画像にだけ印が付く(app):
    assert _marked_alts(app) == UNLINKED


@pytest.mark.sphinx(
    "html",
    testroot="unlinked-images",
    confoverrides={"html_scaled_image_link": False},
)
def test_拡大リンクを無効にしてもサイズ指定のある画像には印が付かない(app):
    assert _marked_alts(app) == UNLINKED


@pytest.mark.sphinx(
    "html",
    testroot="unlinked-images",
    confoverrides={"riddle_image_popup": False},
)
def test_画像ポップアップが無効なら印が付かない(app):
    assert _marked_alts(app) == set()
