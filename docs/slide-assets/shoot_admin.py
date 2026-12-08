"""運営者向け資料のスクリーンショットを撮る（テスト用データのローカル環境）。390x780・2倍解像度。
出力: screens/a_*.png と boxes_admin.json（注釈の位置。画像の幅・高さに対する割合）"""
import asyncio, json
from playwright.async_api import async_playwright
B="http://localhost:3100"; OUT="slide-assets/screens"; boxes={}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def ctx(who):
            c=await b.new_context(viewport={"width":390,"height":780},device_scale_factor=2,locale="ja-JP")
            await c.add_cookies([{"name":"yosakoi_session","value":open(f"tok_{who}").read().strip(),"url":B}])
            return c, await c.new_page()
        async def go(pg,path): await pg.goto(B+path,wait_until="networkidle"); await pg.wait_for_timeout(500)
        async def scroll(pg,loc,off=90):
            y=await loc.first.evaluate("e=>e.getBoundingClientRect().top+window.scrollY")
            await pg.evaluate(f"window.scrollTo(0,{max(0,y-off)})"); await pg.wait_for_timeout(300)
        async def mark(name,key,locs,pad=4):
            rs=[await l.first.evaluate("e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}") for l in locs]
            x0=min(r[0] for r in rs)-pad;y0=min(r[1] for r in rs)-pad;x1=max(r[2] for r in rs)+pad;y1=max(r[3] for r in rs)+pad
            boxes.setdefault(name,{})[key]=[round(x0/390,4),round(y0/780,4),round((x1-x0)/390,4),round((y1-y0)/780,4)]
        async def shot(pg,name): await pg.screenshot(path=f"{OUT}/{name}.png"); print("ok",name)
        T=lambda pg,s: pg.get_by_text(s).first
        up=lambda l: l.locator("xpath=ancestor::*[self::a or self::button][1]")
        # 管理トップ
        c,pg=await ctx("a1"); await go(pg,"/admin")
        await mark("a_admin","tiles",[up(T(pg,"予定を作成")),up(T(pg,"メンバー管理"))],6)
        await shot(pg,"a_admin")
        await scroll(pg,T(pg,"これからの予定をまとめてCSVダウンロード"),90)
        await mark("a_csv","box",[T(pg,"これからの予定をまとめてCSVダウンロード").locator("xpath=ancestor::*[contains(@class,'rounded')][1]")],2)
        await shot(pg,"a_csv")
        # 予定の管理
        await go(pg,"/admin/events/e1")
        await mark("a_event","btns",[T(pg,"編集する"),T(pg,"メンバー画面で見る（写真の追加はこちら）")],8)
        await mark("a_event","csv",[T(pg,"出欠CSV")],6)
        await shot(pg,"a_event")
        await scroll(pg,T(pg,"選んだメンバーの回答を取り消す（未回答に戻す）"),560)
        await shot(pg,"a_proxy")
        await go(pg,"/admin/events/e1"); await T(pg,"LINEに貼る文章").click(); await pg.wait_for_timeout(600)
        await scroll(pg,T(pg,"LINEに貼る文章"),70)
        await pg.evaluate("""()=>{for(const ta of document.querySelectorAll('textarea')){const v=ta.value.replace(/http:\\/\\/localhost:3100/g,'https://yosakoi-app-source.vercel.app');if(v!==ta.value){Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(ta,v);ta.dispatchEvent(new Event('input',{bubbles:true}))}}}""")
        await pg.wait_for_timeout(300)
        await mark("a_line","tabs",[T(pg,"告知"),T(pg,"参加者への案内")],6)
        await mark("a_line","copy",[T(pg,"コピー"),T(pg,"LINEで送る")],4)
        await shot(pg,"a_line")
        # アンケートの紐づけ
        await go(pg,"/admin/events/e2")
        await scroll(pg,T(pg,"この予定のアンケート"),120)
        await mark("a_survey","box",[T(pg,"この予定のアンケート").locator("xpath=ancestor::*[contains(@class,'rounded')][1]")],4)
        await shot(pg,"a_survey")
        # メンバー管理
        await go(pg,"/admin/members")
        await mark("a_members","status",[T(pg,"📋 登録状況を確認").locator("xpath=ancestor::a[1]")],4)
        await mark("a_members","hint",[T(pg,"名前を押すと、メールアドレスなどの登録内容と操作ボタンが開きます。")],4)
        await shot(pg,"a_members")
        await T(pg,"鈴木 一郎").click(); await pg.wait_for_timeout(500)
        await scroll(pg,T(pg,"鈴木 一郎"),110)
        await shot(pg,"a_member_open")
        await go(pg,"/admin/members")
        await T(pg,"山田 太郎").locator("xpath=ancestor::*[self::summary or self::button or self::div][1]").click(); await pg.wait_for_timeout(500)
        await scroll(pg,T(pg,"山田 太郎"),110)
        await shot(pg,"a_member_master")
        # 登録状況
        await go(pg,"/admin/members/status")
        await T(pg,"生年月日・性別が未登録").click(); await pg.wait_for_timeout(400)
        await T(pg,"規約に未同意").click(); await pg.wait_for_timeout(400)
        await mark("a_status","list",[T(pg,"初回登録が終わっていない"),T(pg,"勤務地が未登録")],6)
        await shot(pg,"a_status")
        await c.close()
        # 片日参加（メンバー側）
        c,pg=await ctx("m1"); await go(pg,"/events/e4")
        await T(pg,"どうしても片日しか参加できない場合").click(); await pg.wait_for_timeout(500)
        await scroll(pg,T(pg,"どうしても片日しか参加できない場合"),120)
        await shot(pg,"a_partial_open")
        await c.close(); await b.close()
    json.dump(boxes,open("slide-assets/boxes_admin.json","w"),ensure_ascii=False,indent=1); print(json.dumps(boxes,ensure_ascii=False))
asyncio.run(main())
