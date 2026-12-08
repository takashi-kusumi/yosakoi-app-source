"""運営者向け説明スライドを生成する（project/deck.css と project/slides/*.html と deck.json）。
使い方: python3 gen_admin.py <出力フォルダ>
素材: blobs_admin.json（アップロード済み画像）、boxes_admin.json（注釈の位置）、base.css（利用者向けと共通のCSS）"""
import json, sys, os
ROOT = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
BL = json.load(open(os.path.join(HERE, "blobs_admin.json"))); BX = json.load(open(os.path.join(HERE, "boxes_admin.json")))
CSS = open(os.path.join(HERE, "base.css")).read() + """
/* 運営者向け 追加分 */
.cards3 { display: flex; flex-direction: row; gap: 32px; flex: 1; align-items: stretch; }
.cards3 .card { flex: 1; justify-content: flex-start; }
.cards3 .card p { font-size: 30px; line-height: 1.6; color: var(--muted); }
.two { display: flex; flex-direction: row; gap: 56px; align-items: center; justify-content: center; flex: 1; }
.cap { display: flex; flex-direction: column; gap: 20px; width: 420px; }
.cap p { font-size: 30px; line-height: 1.6; color: var(--muted); }
.fl3 { display: flex; flex-direction: row; align-items: center; gap: 20px; }
.fl3 .card { flex: 1; padding: 28px 30px; }
.fl3 .card p { font-size: 28px; line-height: 1.5; color: var(--muted); }
.arch { display: flex; flex-direction: row; align-items: center; gap: 24px; }
.node { flex: 1; background: var(--card); border: 3px solid var(--line); border-radius: 24px; padding: 28px 24px; display: flex; flex-direction: column; gap: 8px; align-items: center; }
.node h3 { font-size: 34px; text-align: center; }
.node p { font-size: 26px; color: var(--muted); text-align: center; }
.node.main { border-color: var(--accent); background: var(--accent-soft); }
.cost { display: flex; flex-direction: row; align-items: center; gap: 36px; background: var(--card); border: 2px solid var(--line); border-radius: 24px; padding: 28px 36px; }
.cost .yen { font-size: 64px; font-weight: 900; color: var(--accent-dark); white-space: nowrap; }
.cost p { font-size: 30px; line-height: 1.6; color: var(--muted); }
.nest.l2, .nest.l3 { flex: none; }
.nest { justify-content: center; }
.nest.fig { margin-bottom: 32px; }
table.t.sm { font-size: 28px; }
table.t.sm td, table.t.sm th { padding: 14px 20px; }
"""
SIZES = {"": (310, 620, 10), "sm": (244, 488, 8), "xs": (184, 368, 8)}
def phone(key, alt, size="", marks=None, extra_cls=""):
    w, h, pad = SIZES[size]
    cls = ("phone " + size + " " + extra_cls).strip()
    out = [f'<div class="{cls}"><img src="{BL[key]}" alt="{alt}">']
    for m in marks or []:
        n, bk = m[0], m[1]; side = m[2] if len(m) > 2 else "r"
        x, y, bw, bh = BX[key][bk]
        L, T, W, H = pad + x * w, pad + y * h, bw * w, bh * h
        out.append(f'<div class="hl" style="left:{L-4:.0f}px;top:{T-4:.0f}px;width:{W+8:.0f}px;height:{H+8:.0f}px"></div>')
        mx = L + W - 34 if side == "r" else L - 22
        out.append(f'<p class="mk" style="left:{mx:.0f}px;top:{T+H/2-28:.0f}px">{n}</p>')
    out.append("</div>"); return "".join(out)
ui = lambda t: f'<span class="ui">{t}</span>'
def step(no, title, text, on=True):
    return f'<div class="st"><p class="no{"" if on else " off"}">{no}</p><div class="tx"><h3>{title}</h3><p>{text}</p></div></div>'
CH = ["1 管理者の操作", "2 メンバー管理と個人情報", "3 運用"]
def divider(sid, n, title, sub):
    chips = "".join(f'<p class="chap{" on" if i == n-1 else ""}">{c}</p>' for i, c in enumerate(CH))
    return f'<section id="{sid}" class="divider" data-layout="divider"><div class="chapters">{chips}</div><p class="num">{n}</p><h2>{title}</h2><p class="sub">{sub}</p></section>'
S = {}
S["s-cover"] = f'''<section id="s-cover" class="dark" data-layout="cover"><div class="cover"><div class="tx">
<p class="pill">運営者向け</p><h1>部活の出欠と連絡を、<br>ひとつのアプリに</h1><p class="lead">ソフトバンクよさこい部アプリ</p><p class="meta">2026年12月</p></div>
<img class="logo rise" style="--i:1" src="{BL["app_icon"]}" alt="ソフトバンクよさこい部のロゴ">{phone("a_admin","管理者の管理画面","sm",extra_cls="rise")}</div>
<aside>運営する側（管理者）向けの資料です。メンバー向けの使い方は別の資料にあります。画面はすべてテスト用のデータです。</aside></section>'''
S["s-overview"] = f'''<section id="s-overview" data-layout="cards-logo"><h2>予定・出欠・名簿を、管理者はこの1つのアプリで管理する</h2>
<div class="body" style="gap:56px"><img class="logo" src="{BL["app_icon"]}" alt="ソフトバンクよさこい部のロゴ">
<div class="cards3">
<div class="card"><h3>予定</h3><p>練習・お祭り・飲み会を作り、締切や参加費を決めます</p></div>
<div class="card"><h3>出欠</h3><p>参加・調整中・不参加を集め、未回答の人がすぐ分かります</p></div>
<div class="card"><h3>名簿</h3><p>入館証・団体登録・保険の名簿をCSVで出せます</p></div></div></div>
<p class="note">連絡はこれまでどおりLINEで行います。</p><p class="pageno"></p></section>'''
S["s-d1"] = divider("s-d1", 1, "管理者の操作", "予定 ・ 出欠 ・ LINE ・ アンケート ・ CSV")
S["s-create"] = f'''<section id="s-create" class="alt" data-layout="annotated"><h2>予定は、1件ずつでも、CSVでまとめてでも作れる</h2>
<div class="body"><div class="steps">
{step(1, "1件ずつ作る", "種類・日時・場所・参加費・締切を入れます")}
{step(2, "CSVでまとめて作る", "1年分を取り込む前に、内容を確認できます")}
{step(3, "複製して作る", "似た予定は、コピーして日付だけ直します", False)}</div>
{phone("a_admin","管理画面。予定を作成、CSVで予定を一括登録、お知らせ、アンケート、メンバー管理",marks=[(1,"tiles","l")])}</div><p class="pageno"></p></section>'''
S["s-festival"] = f'''<section id="s-festival" data-layout="phone-vflow"><h2>片日だけ参加するときは、許可のチェックが要る</h2>
<div class="body">{phone("a_partial_open","お祭りの回答画面。片日だけ参加する場合の、許可済みのチェック欄",marks=[(1,"check","l")])}
<div class="col" style="gap:20px"><div class="card"><h3>2日間のお祭りは全日参加が基本</h3><p class="note">ふつうは参加ボタンを押します</p></div>
<div class="card"><h3>片日だけのとき</h3><p class="note">{ui("どうしても片日しか参加できない場合")}を開き、日を選びます</p></div>
<div class="card"><h3>許可をもらってチェック</h3><p class="note">りか、のりこ、くすみんのいずれかです。代理入力は対象外</p></div></div></div><p class="pageno"></p></section>'''
S["s-event"] = f'''<section id="s-event" class="alt" data-layout="two-phones"><h2>予定の画面で出欠を確かめ、聞いた分は代理で入力できる</h2>
<div class="two">{phone("a_event","予定の管理画面。編集、複製、受付の締め切り、出欠CSVのボタン","sm",marks=[(1,"btns","l")])}
<div class="cap"><p>1　編集・複製・締め切り・出欠CSVは、予定の画面から</p><p>2　LINEなどで聞いた出欠は、メンバーを選んで代理で入れます</p></div>
{phone("a_proxy","代理で回答を入力する欄。メンバーを選び、参加・調整中・不参加を押す","sm")}</div><p class="pageno"></p></section>'''
S["s-line"] = f'''<section id="s-line" data-layout="phone-cards"><h2>LINEに貼る文章は、ボタンひとつで作れる</h2>
<div class="body">{phone("a_line","LINEに貼る文章を作る画面。告知、リマインド、参加者への案内",marks=[(1,"tabs","l"),(2,"copy","l")])}
<div class="steps">{step(1,"3つの文章から選ぶ","告知・リマインド・参加者への案内です")}
{step(2,"コピーしてLINEに貼る","送る前に、文章は自由に直せます")}
{step(3,"リマインドは名前入り","未回答の人の名前が入ります",False)}</div></div><p class="pageno"></p></section>'''
S["s-survey"] = f'''<section id="s-survey" class="alt" data-layout="flow-phone"><h2>アンケートは予定に紐づけて、参加・調整中の人にだけ聞ける</h2>
<div class="body"><div class="col" style="gap:22px"><div class="fl3"><div class="card"><h3>予定の画面で作る</h3><p>{ui("＋ 作成")}を押します</p></div><x-shape kind="arrow-right" class="right"></x-shape>
<div class="card"><h3>対象は自動で決まる</h3><p>参加・調整中の人だけに出ます</p></div></div>
<x-shape kind="arrow-down" class="down"></x-shape><div class="done"><p>回答は出欠CSVの列に入る</p></div>
<p class="note">あとから参加にした人にも、アンケートが出ます。</p></div>
{phone("a_survey","予定の管理画面。この予定のアンケートの欄",marks=[(1,"box","l")])}</div><p class="pageno"></p></section>'''
S["s-csv"] = f'''<section id="s-csv" data-layout="table-phone"><h2>出欠CSVで、役割・性別・参加費・アンケートの回答まで取れる</h2>
<div class="body"><div class="col"><table class="t sm">
<tr><th>CSV</th><th>主な列</th></tr>
<tr><td>予定ごとの出欠</td><td>メール・性別・回答・参加日・役割・参加費・アンケートの回答</td></tr>
<tr class="z"><td>これからの予定まとめ</td><td>〇×△-。お祭りは役割つき</td></tr>
<tr><td>団体登録用の名簿</td><td>氏名・区分・住所・勤務地</td></tr>
<tr class="z"><td>保険用の名簿</td><td>氏名・生年月日・年齢・性別</td></tr></table>
<p class="note">お祭りの出欠CSVは、上に日ごとの人数がまとまります。</p></div>
{phone("a_csv","管理画面のCSVダウンロードの欄",marks=[(1,"box","l")])}</div><p class="pageno"></p></section>'''
S["s-d2"] = divider("s-d2", 2, "メンバー管理と個人情報", "1人1行 ・ 登録状況 ・ 権限 ・ 退部処理")
S["s-members"] = f'''<section id="s-members" class="alt" data-layout="two-phones"><h2>メンバー管理は1人1行で、詳細は名前を押して開く</h2>
<div class="two">{phone("a_members","メンバー管理の一覧。1人1行","sm",marks=[(1,"hint","l")])}
<div class="cap"><p>1　一覧には、名前と権限のラベルだけを出します</p><p>2　名前を押すと、メールや住所、操作ボタンが開きます</p><p>お子さんは、親の下に常に出ます。</p></div>
{phone("a_member_open","メンバーの詳細。メール、生年月日、住所、操作ボタン","sm")}</div><p class="pageno"></p></section>'''
S["s-status"] = f'''<section id="s-status" data-layout="phone-chips"><h2>登録状況の確認で、未登録の人がすぐ分かる</h2>
<div class="body">{phone("a_status","登録状況を確認する画面。項目ごとの未登録の人数",marks=[(1,"list","l")])}
<div class="col" style="gap:22px"><div class="card" style="padding:26px 36px;gap:16px"><h3>項目ごとに、未登録の人が見える</h3><div class="chips"><p class="chip">初回登録</p><p class="chip">生年月日・性別</p><p class="chip">規約の同意</p><p class="chip">住民票の住所</p><p class="chip">勤務地</p></div></div>
<p class="note">項目を押すと、名前が開きます。</p><p class="note">場所は、メンバー管理の一番上です。</p></div></div><p class="pageno"></p></section>'''
S["s-privacy"] = f'''<section id="s-privacy" class="alt" data-layout="nest"><h2>見られる情報は、役割と権限で分けている</h2>
<div class="body" style="align-items:stretch"><div class="nest fig"><div class="lv"><p class="who">メンバー全員</p><p class="what">名前・出欠・自己紹介</p></div>
<div class="nest l2"><div class="lv"><p class="who">管理者全員</p><p class="what">メール・住所・勤務地・性別（出欠CSV）</p></div>
<div class="nest l3"><div class="lv"><p class="who">閲覧を許可された管理者</p><p class="what">生年月日・保険用の名簿</p></div></div></div></div></div>
<p class="note">生年月日は、ふだんの画面とは別の場所に保管しています。</p><p class="pageno"></p></section>'''
S["s-master"] = f'''<section id="s-master" data-layout="table-phone"><h2>退部処理と完全削除は、マスター管理者だけができる</h2>
<div class="body"><div class="col"><table class="t sm"><tr><th>操作</th><th>消えるもの</th><th>残るもの</th></tr>
<tr><td>退部処理</td><td>生年月日・性別・住所・勤務地・メール</td><td>名前と過去の出欠</td></tr>
<tr class="z"><td>完全に削除</td><td>そのメンバーのすべて</td><td>なし</td></tr></table>
<p class="note">完全に削除は元に戻せません。迷ったら退部処理です。</p></div>
{phone("a_member_open","メンバーの詳細。マスター管理者にだけ、退部処理と完全に削除のボタンが出る",marks=[(1,"btns","l")])}</div><p class="pageno"></p></section>'''
S["s-d3"] = divider("s-d3", 3, "運用", "1年の流れ ・ 仕組みと費用 ・ 困ったとき")
fl = [("a_admin","予定を作る","p1","管理"),("a_line","LINEで知らせる","p1","管理"),("a_event","出欠を確かめる","p2","管理"),("a_proxy","代理で入れる","p2","管理"),("a_csv","CSVで名簿を作る","p3","管理")]
fh = []
for i, (k, t, pc, pt) in enumerate(fl):
    if i: fh.append('<x-shape kind="arrow-right"></x-shape>')
    fh.append(f'<div class="fstep rise" style="--i:{i}">{phone(k, t, "xs")}<p class="n">{i+1}</p><h3>{t}</h3></div>')
S["s-flow"] = f'''<section id="s-flow" class="alt" data-layout="flow"><h2>予定ごとに、作って集めて名簿にする流れをくり返す</h2><div class="flow">{"".join(fh)}</div>
<p class="pageno"></p><aside>1つの予定が、この5ステップで回ります。</aside></section>'''
S["s-tech"] = f'''<section id="s-tech" data-layout="diagram"><h2>仕組みと費用は、無料枠でまかなえている</h2>
<div class="body" style="flex-direction:column;align-items:stretch;gap:48px;justify-content:center"><div class="arch fig">
<div class="node"><h3>スマホ</h3><p>ブラウザで開く</p></div><x-shape kind="arrow-right" class="right"></x-shape>
<div class="node main"><h3>Vercel</h3><p>アプリの公開</p></div><x-shape kind="arrow-right" class="right"></x-shape>
<div class="node main"><h3>Neon</h3><p>データの保存</p></div><x-shape kind="arrow-right" class="right"></x-shape>
<div class="node"><h3>Google</h3><p>ログイン・カレンダー</p></div></div>
<div class="cost"><p class="yen">0円</p><p>VercelとNeonの無料枠で運用中です。写真は1枚100〜200KBに縮めて保存します。</p></div></div><p class="pageno"></p></section>'''
S["s-contact"] = f'''<section id="s-contact" class="dark" data-layout="end"><h2>困ったときは、まず取扱説明書を開きます</h2>
<div class="body" style="gap:80px"><div class="qr"><img src="{BL["app_qr"]}" alt="アプリのURLのQRコード"><p>アプリを開くQRコード</p></div>
<div class="endsteps"><div class="es"><p class="no">1</p><p>取扱説明書で、操作を確かめる</p></div><div class="es"><p class="no">2</p><p>アプリの使い方で、画面を見る</p></div><div class="es"><p class="no">3</p><p>分からなければ、オーナーに連絡</p></div>
<p class="contact">yosakoi-app-source.vercel.app</p></div><img class="logo" src="{BL["app_icon"]}" alt="ソフトバンクよさこい部のロゴ"></div></section>'''
ORDER = ["s-cover","s-overview","s-d1","s-create","s-festival","s-event","s-line","s-survey","s-csv","s-d2","s-members","s-status","s-privacy","s-master","s-d3","s-flow","s-tech","s-contact"]
if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "project/slides"), exist_ok=True)
    open(os.path.join(ROOT, "project/deck.css"), "w").write(CSS.strip() + "\n")
    for sid in ORDER: open(os.path.join(ROOT, f"project/slides/{sid}.html"), "w").write(S[sid].strip() + "\n")
    json.dump(ORDER, open(os.path.join(HERE, "order_admin.json"), "w"))
    print("wrote", len(ORDER))
