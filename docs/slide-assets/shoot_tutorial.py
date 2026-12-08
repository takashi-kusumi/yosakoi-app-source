"""アプリ内「使い方」の画像（public/tutorial/*.webp）を撮り直すスクリプト。ローカルのテスト環境で実行（shoot.py と同じ tok_a1 / tok_m1 の署名つきJWTと、テスト用データが必要）。
出力: slide-assets/tutorial-out/*.webp（540x1037）。a2hs.webp は手順の説明画像なので撮り直さない"""
import asyncio, sys
from playwright.async_api import async_playwright
from PIL import Image
B="http://localhost:3100"; OUT="slide-assets/tutorial-out"
import os; os.makedirs(OUT,exist_ok=True)
OR="#f97316"

async def frame(pg, locs, pad=6):
    """locs: Locator のリスト。全部を囲む1つのオレンジ枠をviewport上に描く"""
    rects=[]
    for l in locs:
        rects.append(await l.first.evaluate("e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}"))
    x0=min(r[0] for r in rects)-pad; y0=min(r[1] for r in rects)-pad
    x1=max(r[2] for r in rects)+pad; y1=max(r[3] for r in rects)+pad
    await pg.evaluate("""([x0,y0,x1,y1,c])=>{const d=document.createElement('div');
      d.style.cssText=`position:fixed;left:${x0}px;top:${y0}px;width:${x1-x0}px;height:${y1-y0}px;border:3px solid ${c};border-radius:14px;box-shadow:0 0 0 2px #fff;z-index:99999;pointer-events:none`;
      document.body.appendChild(d)}""",[x0,y0,x1,y1,OR])

async def scroll_to(pg, loc, offset=90):
    y=await loc.first.evaluate("e=>e.getBoundingClientRect().top+window.scrollY")
    await pg.evaluate(f"window.scrollTo(0,{max(0,y-offset)})"); await pg.wait_for_timeout(300)

async def save(pg,name):
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=f"{OUT}/{name}.png")
    Image.open(f"{OUT}/{name}.png").convert("RGB").resize((540,1037),Image.LANCZOS).save(f"{OUT}/{name}.webp","WEBP",quality=82)
    print("ok",name)

def card(btn):
    return btn.locator("xpath=ancestor::*[contains(@class,'rounded-xl') or contains(@class,'rounded-2xl') or contains(@class,'rounded-3xl')][1]")

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(who):
            c=await b.new_context(viewport={"width":390,"height":749},device_scale_factor=2,locale="ja-JP")
            await c.add_cookies([{"name":"yosakoi_session","value":open(f"tok_{who}").read().strip(),"url":B}])
            return c, await c.new_page()
        async def go(pg,path): await pg.goto(B+path,wait_until="networkidle")
        c,pg=await ctx("m1")
        await go(pg,"/dashboard")
        await scroll_to(pg,pg.get_by_text("回答してください").first,70)
        await frame(pg,[card(pg.locator("button:has-text('調整中')").first)]); await save(pg,"home")
        await go(pg,"/dashboard")
        await frame(pg,[pg.locator("nav").last],2); await save(pg,"badges")
        await go(pg,"/events/answer")
        await pg.wait_for_timeout(1500)
        await scroll_to(pg,pg.get_by_text("未回答 4件を").first,60)
        await frame(pg,[card(pg.get_by_text("調整中",exact=True).first)]); await save(pg,"bulk")
        await go(pg,"/events/e1")
        await pg.get_by_placeholder("例: 30分遅れます").first.fill("30分遅れます")
        await scroll_to(pg,pg.get_by_text("あなたの回答").first,90)
        await frame(pg,[pg.get_by_text("あなたの回答").first.locator("xpath=ancestor::*[contains(@class,'rounded-2xl')][1]")]); await save(pg,"detail")
        await go(pg,"/events/e1")
        await scroll_to(pg,pg.get_by_text("体験者を追加").first,80)
        await pg.get_by_placeholder("体験者の名前").fill("高橋 さくら")
        await pg.get_by_placeholder("メモ（任意）例: ○○さんの友人").fill("花子の友だち")
        await scroll_to(pg,pg.get_by_text("体験者を追加").first,70)
        await frame(pg,[pg.get_by_text("体験者を追加").first.locator("xpath=ancestor::*[contains(@class,'rounded-2xl') or contains(@class,'rounded-xl')][1]")]); await save(pg,"guest")
        await go(pg,"/events")
        await frame(pg,[pg.get_by_text("カレンダー",exact=True).first.locator("xpath=..")],4); await save(pg,"events")
        await go(pg,"/me")
        await frame(pg,[pg.get_by_text("フルネーム").first.locator("xpath=ancestor::*[contains(@class,'rounded-2xl') or contains(@class,'rounded-xl')][1]")]); await save(pg,"profile")
        await c.close()
        c,pg=await ctx("a1")
        await go(pg,"/admin")
        t=lambda s: pg.get_by_text(s).first
        up=lambda s: pg.get_by_text(s).first.locator("xpath=ancestor::a[1]")
        await frame(pg,[up("予定を作成"),up("CSVで予定を一括登録"),up("メンバー管理")],6); await save(pg,"admin")
        await go(pg,"/admin/events/e1")
        await frame(pg,[t("編集する"),t("メンバー画面で見る")],8); await save(pg,"admin-event")
        await go(pg,"/admin/events/e1")
        await pg.get_by_text("LINEに貼る文章").first.click(); await pg.wait_for_timeout(600)
        await pg.evaluate("""()=>{for(const ta of document.querySelectorAll('textarea')){const v=ta.value.replace(/http:\\/\\/localhost:3100/g,'https://yosakoi-app-source.vercel.app');if(v!==ta.value){Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(ta,v);ta.dispatchEvent(new Event('input',{bubbles:true}))}}}""")
        await scroll_to(pg,pg.get_by_text("LINEに貼る文章").first,70)
        await frame(pg,[pg.get_by_text("LINEに貼る文章").first.locator("xpath=ancestor::*[contains(@class,'rounded-2xl') or contains(@class,'rounded-xl')][1]")]); await save(pg,"admin-line")
        await b.close()
asyncio.run(main())
