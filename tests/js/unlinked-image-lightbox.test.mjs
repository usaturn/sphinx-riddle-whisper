// リンクの無い画像（ビルド時に riddle-image の印が付いた img）から
// ライトボックスを開く経路の統合テスト。
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import {
  installRiddlePopover,
  resolveFootnoteContent,
  LIGHTBOX_FALLBACK_LABEL,
} from "../../src/sphinx_riddle_whisper/static/riddle.js";

// リンクの click で jsdom が出す「Not implemented: navigation」を握り潰す。
const silentConsole = new VirtualConsole();
silentConsole.on("jsdomError", () => {});

const IMG = '<img id="target" class="riddle-image" src="pic.png" alt="日本語の図">';

/**
 * 用語リンク・その template・脚注の参照と、対象の画像を持つ document を組む。
 * @param {string} html 画像を含む本文の HTML
 * @returns {Document}
 */
function makeDoc(html = `<p>${IMG}</p>`) {
  return new JSDOM(
    "<!DOCTYPE html><body><main>" +
      '<a class="reference internal" href="#term-0">Foo</a>' +
      '<a class="footnote-reference" href="#fn1">1</a>' +
      `${html}</main>` +
      '<template id="riddle-tip--term-0"><p>定義</p></template></body>',
    { url: "https://example.test/dir/page.html", virtualConsole: silentConsole },
  ).window.document;
}

/** jsdom はレイアウトを持たないため、元の大きさと表示の大きさを差し替える。 */
function setSize(img, { natural = 900, shown = 300 } = {}) {
  const sizes = {
    naturalWidth: natural,
    naturalHeight: natural,
    width: shown,
    height: shown,
  };
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(img, name, { configurable: true, value });
  }
}

/** 対象の画像を縮小表示の状態にしてから組み込む。 */
function install(doc, size, options = {}) {
  const img = doc.getElementById("target");
  setSize(img, size);
  installRiddlePopover(doc, { imagePopup: true, ...options });
  return img;
}

function click(el) {
  const ev = new el.ownerDocument.defaultView.MouseEvent("click", {
    bubbles: true,
    cancelable: true,
  });
  el.dispatchEvent(ev);
  return ev;
}

function press(el, key, init = {}) {
  const ev = new el.ownerDocument.defaultView.KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  el.dispatchEvent(ev);
  return ev;
}

const openLightboxOf = (doc) => doc.querySelector(".riddle-lightbox:not([hidden])");
const openPopoverOf = (doc) => doc.querySelector(".riddle-popover:not([hidden])");

for (const [name, open, isKey] of [
  ["クリック", click, false],
  ["Enter", (img) => press(img, "Enter"), true],
  ["Space", (img) => press(img, " "), true],
]) {
  test(`縮小表示の画像は${name}で開き、閉じるとフォーカスが戻る`, () => {
    const doc = makeDoc();
    const img = install(doc);

    const ev = open(img);

    const lightbox = openLightboxOf(doc);
    assert.ok(lightbox, "ライトボックスが開いていない");
    assert.equal(lightbox.querySelector("img").getAttribute("src"), "pic.png");
    assert.equal(lightbox.querySelector("img").alt, "日本語の図");
    assert.equal(lightbox.getAttribute("aria-label"), "日本語の図");
    if (isKey) {
      assert.equal(ev.defaultPrevented, true, "スクロールなどの既定動作が残っている");
    }

    press(doc.body, "Escape");
    assert.equal(openLightboxOf(doc), null);
    assert.equal(doc.activeElement, img, "フォーカスが画像に戻っていない");
  });
}

for (const [name, { html, size, options, before }] of Object.entries({
  "等倍の画像": { size: { shown: 900 } },
  "表示の大きさが 0 の画像": { size: { shown: 0 } },
  "印の無い画像": { html: `<p>${IMG.replace("riddle-image", "")}</p>` },
  "imagePopup が無効": { options: { imagePopup: false } },
  "リンクの中の画像": { html: `<a href="other.html">${IMG}</a>` },
  "初期化の後に src が data: に変わった画像": {
    before: (img) => img.setAttribute("src", "data:image/png;base64,AAAA"),
  },
})) {
  test(`開かない: ${name}`, () => {
    const doc = makeDoc(html);
    const img = install(doc, size, options);
    before?.(img);

    click(img);
    press(img, "Enter");

    assert.equal(openLightboxOf(doc), null);
  });
}

test("開かない: 押し続けた Enter と、Ctrl を押しながらの Enter", () => {
  const doc = makeDoc();
  const img = install(doc);

  press(img, "Enter", { repeat: true });
  press(img, "Enter", { ctrlKey: true });

  assert.equal(openLightboxOf(doc), null);
});

test("表示中に等倍になっても、閉じるとフォーカスが画像に戻る", () => {
  const doc = makeDoc();
  const img = install(doc);
  click(img);
  setSize(img, { shown: 900 });

  press(doc.body, "Escape");

  assert.equal(doc.activeElement, img);
  assert.equal(img.getAttribute("role"), null, "等倍の画像にボタンの役割が残っている");
  assert.equal(img.tabIndex, -1, "等倍の画像が Tab の順序に残っている");
});

test("ポップアップの表示中に画像から開くと、ポップアップが閉じる", () => {
  const doc = makeDoc();
  const img = install(doc);
  click(doc.querySelector("a[href='#term-0']"));
  assert.ok(openPopoverOf(doc));

  press(img, "Enter");

  assert.ok(openLightboxOf(doc));
  assert.equal(openPopoverOf(doc), null);
});

test("ポップアップの表示中に等倍の画像をクリックすると、ポップアップだけが閉じる", () => {
  const doc = makeDoc();
  const img = install(doc, { shown: 900 });
  click(doc.querySelector("a[href='#term-0']"));
  assert.ok(openPopoverOf(doc));

  click(img);

  assert.equal(openPopoverOf(doc), null);
  assert.equal(openLightboxOf(doc), null);
});

test("脚注のポップアップに複製した画像には、操作用の属性が残らない", () => {
  const doc = makeDoc(`<aside class="footnote" id="fn1"><p>${IMG}</p></aside>`);
  const img = install(doc);
  assert.equal(img.getAttribute("role"), "button", "前提: 原本は操作できる");

  const { fragment } = resolveFootnoteContent(
    doc,
    doc.querySelector(".footnote-reference"),
  );

  const copy = fragment.querySelector("img");
  for (const name of ["role", "tabindex", "aria-haspopup"]) {
    assert.equal(copy.hasAttribute(name), false, `${name} が残っている`);
  }
  assert.equal(copy.classList.contains("riddle-zoomable"), false);
});

test("alt が空の画像には、代わりの名前が付く", () => {
  const doc = makeDoc(`<p>${IMG.replace("日本語の図", "")}</p>`);
  const img = install(doc);

  assert.equal(img.getAttribute("aria-label"), LIGHTBOX_FALLBACK_LABEL);
});

/** 予約された処理を、呼び出したときにまとめて実行するタイマー。 */
function makeTimers() {
  const pending = new Map();
  let nextId = 1;
  return {
    options: {
      setTimeout: (run) => {
        pending.set(nextId, run);
        return nextId++;
      },
      clearTimeout: (id) => pending.delete(id),
    },
    flush() {
      for (const [id, run] of [...pending]) {
        pending.delete(id);
        run();
      }
    },
  };
}

test("参照から画像へフォーカスを移すと、ポップアップが閉じても画像に留まる", () => {
  const doc = makeDoc();
  const timers = makeTimers();
  const img = install(doc, undefined, timers.options);
  doc.querySelector("a[href='#term-0']").focus();
  timers.flush();
  assert.ok(openPopoverOf(doc), "前提: フォーカスでポップアップが開く");

  img.focus();
  timers.flush();

  assert.equal(openPopoverOf(doc), null);
  assert.equal(doc.activeElement, img, "フォーカスが参照に戻っている");
});

test("ポップアップの中で用語から隣のリンクへ移ると、2 段目が閉じても隣に留まる", () => {
  const doc = makeDoc(
    `<p>${IMG}</p><aside class="footnote" id="fn1"><p>` +
      '<a class="reference internal" href="#term-0">Foo</a> <a href="b.html">B</a></p></aside>',
  );
  const timers = makeTimers();
  install(doc, undefined, timers.options);
  click(doc.querySelector(".footnote-reference"));
  const popover = openPopoverOf(doc);
  popover.querySelector("a[href*='term-0']").focus();
  timers.flush();
  const nested = doc.getElementById("riddle-popover-2");
  assert.equal(nested?.hidden, false, "前提: 2 段目が開く");

  const next = popover.querySelector("a[href='b.html']");
  next.focus();
  timers.flush();

  assert.equal(nested.hidden, true);
  assert.equal(doc.activeElement, next, "フォーカスが用語に戻っている");
});

for (const key of ["Enter", " "]) {
  test(`画像を開いた ${JSON.stringify(key)} の長押しでは閉じるボタンが作動しない`, () => {
    const doc = makeDoc();
    press(install(doc), key);
    const closeBtn = doc.activeElement;
    assert.equal(closeBtn.localName, "button", "前提: 閉じるボタンに移る");

    assert.equal(press(closeBtn, key, { repeat: true }).defaultPrevented, true);
    assert.equal(
      press(closeBtn, key).defaultPrevented,
      false,
      "改めて押したキーまで止めている",
    );
  });
}
