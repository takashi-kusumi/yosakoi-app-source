"""スライドの自動チェック（はみ出し・崩れ・文字数・表記ルール）。
使い方: python3 slide-assets/check.py <artifactのフォルダ>
各スライドを 1920x1080 で描画して、指摘を出す。指摘が0件になるまで直す。
"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright

ROOT = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
BL = json.load(open(os.path.join(HERE, "blobs_admin.json")))
LOCAL = {
    "app_icon": "app-icon.png", "app_qr": "app-qr.png",
}
ORDER = json.load(open(os.path.join(HERE, "order_admin.json")))
css = open(os.path.join(ROOT, "project/deck.css")).read()
EXEMPT_FIG = {"cover", "divider"}

JS = r"""
() => {
  const sec = document.querySelector('section');
  const issues = [];
  const SW = 1920, SH = 1080;
  const vis = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden'; };
  for (const el of sec.querySelectorAll('*')) {
    if (!vis(el) || el.tagName === 'ASIDE' || el.closest('aside')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > SW + 1 || r.bottom > SH + 1 || r.left < -1 || r.top < -1)
      issues.push(`スライドの外にはみ出し: <${el.tagName.toLowerCase()} class="${el.className}"> ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && (el.scrollWidth > el.clientWidth + 2) && getComputedStyle(el).overflow !== 'visible')
      issues.push(`文字が枠からはみ出し: ${el.textContent.trim().slice(0, 20)}`);
    // 本文が下の余白（ページ番号の帯）に入っていないか
    if (own && !el.classList.contains('pageno') && !sec.classList.contains('dark') && !sec.classList.contains('divider') && r.bottom > 925)
      issues.push(`下の余白に入っている: ${el.textContent.trim().slice(0, 20)} (bottom ${Math.round(r.bottom)})`);
  }
  // 文字どうしの重なり（同じ親の中で、文字を持つ要素の重なり）
  const texts = [...sec.querySelectorAll('h1,h2,h3,p,td,th,span')].filter(e => vis(e) && !e.closest('aside') && e.textContent.trim() && !e.classList.contains('mk') && !e.classList.contains('pageno'));
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (a.contains(b) || b.contains(a)) continue;
    const A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
    const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left), oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
    if (ox > 4 && oy > 4) issues.push(`文字が重なっている: ${a.textContent.trim().slice(0, 12)} / ${b.textContent.trim().slice(0, 12)}`);
  }
  const clone = sec.cloneNode(true); clone.querySelectorAll('aside').forEach(e => e.remove());
  const text = clone.textContent.replace(/\s+/g, '');
  const hasTable = !!sec.querySelector('table');
  const hasFig = !!sec.querySelector('img, svg, x-shape, .fig');
  return { issues, chars: text.length, hasTable, hasFig, text, layout: sec.dataset.layout || '', cls: sec.className };
}
"""


async def main():
    results = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        for sid in ORDER:
            html = open(os.path.join(ROOT, f"project/slides/{sid}.html")).read()
            for k, u in BL.items():
                f = LOCAL.get(k, f"screens/{k}.png")
                html = html.replace(u, "file://" + os.path.join(HERE, f))
            doc = ("<html><head><meta charset='utf-8'><style>*{margin:0;padding:0;box-sizing:border-box}"
                   "body{width:1920px;height:1080px;overflow:hidden}section{width:1920px;height:1080px;position:relative;overflow:hidden}"
                   "x-icon,x-shape{display:block} aside{display:none}" + css + "</style></head><body>" + html + "</body></html>")
            path = os.path.join(HERE, "preview", f"{sid}.html")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, "w").write(doc)
            await pg.goto("file://" + path)
            await pg.wait_for_timeout(1300)
            r = await pg.evaluate(JS)
            await pg.screenshot(path=path.replace(".html", ".png"))
            r["id"] = sid
            results.append(r)
        await b.close()

    total = 0
    layouts = {}
    run = 0
    for i, r in enumerate(results):
        iss = list(r["issues"])
        limit = 400 if r["hasTable"] else 220
        if r["chars"] > limit:
            iss.append(f"文字数オーバー: {r['chars']}字（上限{limit}字）")
        if "「" in r["text"] or "」" in r["text"]:
            iss.append("カギカッコを使っている")
        if re.search(r"(?<![0-9])0[1-9](?![0-9])", r["text"]):
            iss.append("01のようなゼロ埋めの数字がある")
        if r["layout"] not in EXEMPT_FIG and not r["hasFig"]:
            iss.append("図・写真・ロゴ・グラフがない")
        layouts[r["layout"]] = layouts.get(r["layout"], 0) + 1
        # 文字と表だけのスライドが3枚続いていないか
        run = run + 1 if (not r["hasFig"] and r["layout"] not in EXEMPT_FIG) else 0
        if run >= 3:
            iss.append("文字と表だけのスライドが3枚続いている")
        print(f"{i + 1:>2} {r['id']:<12} {r['layout']:<13} {r['chars']:>3}字  " + ("OK" if not iss else ""))
        for s in iss:
            print("     - " + s)
        total += len(iss)
    n = len(results)
    for k, v in layouts.items():
        if v / n > 0.2:
            print(f"   - 同じレイアウトが多すぎる: {k} {v}/{n}")
            total += 1
    if re.search(r"border-left\s*:|<hr", css + "".join(open(os.path.join(ROOT, f"project/slides/{s}.html")).read() for s in ORDER)):
        print("   - 左の縦線・仕切り線を使っている")
        total += 1
    print(f"指摘: {total}件")


asyncio.run(main())
