"""リンクの無い本文画像への印付け。

ライトボックスで開ける可能性のある画像に、ビルド時にクラスを付ける。テーマが出すロゴや
アバターは doctree に無いため、ブラウザ側で本文の範囲を推測せずに区別できる。
実際に開けるか（縮小表示されているか）は riddle.js が表示中の大きさから判定する。
"""

from docutils import nodes
from sphinx.application import Sphinx

#: 印のクラス名（riddle.js の LIGHTBOX_IMAGE_SELECTOR と整合）。
RIDDLE_IMAGE_CLASS = "riddle-image"

#: Sphinx が拡大リンクを付ける条件になる属性。1 つでもあれば従来の挙動に任せる。
_SIZE_ATTRIBUTES = ("width", "height", "scale")

#: 拡大リンクを付けないことを書き手が指定する、Sphinx 標準のクラス名。
_NO_SCALED_LINK_CLASS = "no-scaled-link"


def _is_linked(node: nodes.Node) -> bool:
    """祖先に参照（リンク）があるかを返す。"""
    parent = node.parent
    while parent is not None:
        if isinstance(parent, nodes.reference):
            return True
        parent = parent.parent
    return False


def mark_unlinked_images(app: Sphinx, doctree: nodes.document, docname: str) -> None:
    """サイズ指定もリンクも無い画像に RIDDLE_IMAGE_CLASS を付ける。

    :param app: Sphinx アプリケーション。
    :param doctree: 書き出す文書の doctree。
    :param docname: 文書名（未使用）。
    """
    if app.builder.format != "html" or not app.config.riddle_image_popup:
        return
    for image in doctree.findall(nodes.image):
        classes = image["classes"]
        if (
            any(name in image for name in _SIZE_ATTRIBUTES)
            or _NO_SCALED_LINK_CLASS in classes
            or RIDDLE_IMAGE_CLASS in classes
            or _is_linked(image)
        ):
            continue
        classes.append(RIDDLE_IMAGE_CLASS)
