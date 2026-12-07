"""
利用者向け資料のスクリーンショットを撮り直すスクリプト（テスト用データのローカル環境で実行）。
出力: screens/*.png（390x780, 2倍解像度）と boxes.json（注釈の位置。画像の幅・高さに対する割合）
"""
import asyncio, json, sys
from playwright.async_api import async_playwright
B = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
OUT = "slide-assets/screens"
boxes = {}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def ctx(who=None):
            c = await b.new_context(viewport={"width": 390, "height": 780}, device_scale_factor=2, locale="ja-JP")
            if who:
                await c.add_cookies([{"name": "yosakoi_session", "value": open(f"tok_{who}").read().strip(), "url": B}])
            return c, await c.new_page()
        async def go(pg, path, top_text=None, offset=90):
            await pg.goto(B + path, wait_until="networkidle")
            if top_text:
                y = await pg.get_by_text(top_text).first.evaluate("e => e.getBoundingClientRect().top + window.scrollY")
                await pg.evaluate(f"window.scrollTo(0, {max(0, y - offset)})")
            await pg.wait_for_timeout(400)
        async def mark(pg, name, key, locator):
            r = await locator.first.evaluate("e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }")
            boxes.setdefault(name, {})[key] = [round(r[0] / 390, 4), round(r[1] / 780, 4), round(r[2] / 390, 4), round(r[3] / 780, 4)]
        async def shot(pg, name):
            await pg.screenshot(path=f"{OUT}/{name}.png"); print("ok", name)

        c, pg = await ctx()
        await go(pg, "/login")
        await mark(pg, "login", "google", pg.get_by_text("Googleでログイン"))
        await shot(pg, "login"); await c.close()

        c, pg = await ctx("m0")
        await go(pg, "/welcome"); await shot(pg, "welcome"); await c.close()

        c, pg = await ctx("m1")
        await go(pg, "/dashboard", "回答してください", 150)
        await mark(pg, "home", "card", pg.locator("text=通常練習").nth(1).locator("xpath=ancestor::div[contains(@class,'rounded')][1]"))
        btns = pg.get_by_role("button", name="調整中")
        await mark(pg, "home", "buttons", btns.first.locator("xpath=.."))
        await mark(pg, "home", "bulk", pg.get_by_text("まとめて回答").first)
        await shot(pg, "home")
        await btns.first.locator("xpath=ancestor::div[contains(@class,'rounded')][1]").screenshot(path=f"{OUT}/home_card.png")

        await go(pg, "/events/answer"); await shot(pg, "bulk")

        await go(pg, "/events/e3", "あなたの回答", 100)
        await shot(pg, "detail")
        await pg.get_by_text("あなたの回答").first.locator("xpath=ancestor::*[contains(@class,'rounded-2xl')][1]").screenshot(path=f"{OUT}/detail_answer.png")

        await go(pg, "/events/e4", "あなたの回答", 100); await shot(pg, "festival")
        await go(pg, "/events/e4", "一緒に参加するお子さん", 60); await shot(pg, "festival_kids")
        await go(pg, "/me", "家族（お子さん）", 60); await shot(pg, "me_kids")

        await go(pg, "/events")
        await mark(pg, "events", "tabs", pg.get_by_text("カレンダー").first.locator("xpath=.."))
        await mark(pg, "events", "chips", pg.get_by_text("練習", exact=True).first.locator("xpath=.."))
        await mark(pg, "events", "today", pg.locator("text=2026年12月").first)
        await shot(pg, "events")

        await go(pg, "/notices"); await shot(pg, "notices")
        await pg.locator("nav").last.screenshot(path=f"{OUT}/nav.png")
        await go(pg, "/members"); await shot(pg, "members")
        await go(pg, "/members/x0"); await shot(pg, "card")
        await go(pg, "/me")
        await mark(pg, "me", "header", pg.locator("header a[href='/me']").first)
        await mark(pg, "me", "name", pg.get_by_text("フルネーム").first.locator("xpath=.."))
        await shot(pg, "me")
        await go(pg, "/help"); await shot(pg, "help")
        await c.close()

        c, pg = await ctx("m4")
        await go(pg, "/surveys"); await shot(pg, "surveys"); await c.close()
        await b.close()
    json.dump(boxes, open("slide-assets/boxes.json", "w"), ensure_ascii=False, indent=1)
    print(json.dumps(boxes, ensure_ascii=False))
asyncio.run(main())
