"""利用者向け説明スライドを生成する（project/deck.css と project/slides/*.html）。
使い方: python3 slide-assets/gen.py <artifactのフォルダ>
素材: slide-assets/blobs.json（アップロード済み画像のURL）、slide-assets/boxes.json（注釈の位置）
"""
import json, sys, os

ROOT = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
BL = json.load(open(os.path.join(HERE, "blobs.json")))
BX = json.load(open(os.path.join(HERE, "boxes.json")))
# 追加で測った位置（画像の幅・高さに対する割合: x, y, w, h）
BX.setdefault("festival", {}).update({"role": [0.0949, 0.2481, 0.8103, 0.0526], "attend": [0.0949, 0.316, 0.2564, 0.0538]})
BX["partial"] = {"link": [0.4, 0.1603, 0.51, 0.0224], "check": [0.095, 0.2147, 0.7, 0.0243], "days": [0.095, 0.2455, 0.81, 0.0538]}
BX.setdefault("events", {}).update({"legend": [0.07, 0.81, 0.86, 0.026]})
BX.setdefault("members", {}).update({"years": [0.0, 0.191, 1.0, 0.0436], "write": [0.5812, 0.0936, 0.3778, 0.0462]})
BX.setdefault("detail_answer", {}).update({"memo": [0.059, 0.548, 0.883, 0.176]})

CSS = r"""
:root {
  --ink: #1C1917; --muted: #57534E; --light: #FBF8F4; --light2: #F3ECE3; --card: #FFFDFA; --line: #E7DCCF;
  --accent: #EA580C; --accent-dark: #C2410C; --accent-soft: #FFEDD5;
  --go: #15803D; --go-soft: #DCFCE7; --hold: #0369A1; --hold-soft: #E0F2FE; --no: #57534E; --no-soft: #E7E5E4;
  --on-dark: #F5EFE8; --on-dark-muted: #CFC6BC;
}
body { font-family: 'Noto Sans JP', Arial, sans-serif; color: var(--ink); }
section { padding: 128px 128px 160px; background: var(--light); color: var(--ink); display: flex; flex-direction: column; counter-increment: page; }
section.alt { background: var(--light2); }
section.dark { background: var(--ink); color: var(--on-dark); padding: 128px; }
section.divider { background: var(--accent); color: var(--ink); padding: 128px; justify-content: center; }
h1 { font-size: 88px; font-weight: 900; line-height: 1.25; }
h2 { font-size: 56px; font-weight: 700; line-height: 1.3; color: var(--ink); }
h3 { font-size: 36px; font-weight: 700; line-height: 1.35; color: var(--ink); }
.pageno { position: absolute; right: 128px; bottom: 64px; width: 200px; text-align: right; font-size: 24px; color: var(--muted); }
.pageno::after { content: counter(page); }

/* 本文エリア（見出しの下） */
.body { flex: 1; display: flex; flex-direction: row; align-items: center; gap: 72px; margin-top: 40px; }
.col { display: flex; flex-direction: column; gap: 28px; flex: 1; }

/* アプリのボタン名など */
.ui { background: #FFFFFF; border: 2px solid var(--line); border-radius: 12px; padding: 2px 14px; font-weight: 700; color: var(--ink); white-space: nowrap; }
.txt { font-size: 32px; line-height: 1.7; color: var(--muted); }
.note { font-size: 30px; line-height: 1.6; color: var(--muted); }

/* スマホの画面 */
.phone { position: relative; width: 330px; height: 640px; padding: 10px; background: var(--ink); border-radius: 44px; flex-shrink: 0; box-shadow: 0 24px 56px rgba(28, 25, 23, 0.22); }
.phone img { width: 310px; height: 620px; border-radius: 34px; object-fit: cover; display: block; }
.phone.sm { width: 260px; height: 504px; padding: 8px; border-radius: 36px; }
.phone.sm img { width: 244px; height: 488px; border-radius: 28px; }
.phone.xs { width: 200px; height: 384px; padding: 8px; border-radius: 30px; }
.phone.xs img { width: 184px; height: 368px; border-radius: 22px; }

/* 注釈（番号の丸と囲み） */
.mk { position: absolute; width: 56px; height: 56px; border-radius: 28px; background: var(--accent); color: #FFFFFF; font-size: 30px; font-weight: 900; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 5px #FFFFFF; }
.hl { position: absolute; border: 5px solid var(--accent); border-radius: 14px; }

/* 番号つきの手順 */
.steps { display: flex; flex-direction: column; gap: 48px; flex: 1; }
.steps h3 { font-size: 40px; }
.st { display: flex; flex-direction: row; gap: 24px; align-items: flex-start; }
.st .no { width: 56px; height: 56px; border-radius: 28px; background: var(--accent); color: #FFFFFF; font-size: 30px; font-weight: 900; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.st .no.off { background: var(--light2); color: var(--accent-dark); }
.st .tx { display: flex; flex-direction: column; gap: 6px; flex: 1; }
.st .tx p { font-size: 30px; line-height: 1.6; color: var(--muted); }

/* 全体の流れ */
.flow { display: flex; flex-direction: row; align-items: flex-start; justify-content: space-between; margin-top: 64px; }
.fstep { display: flex; flex-direction: column; align-items: center; gap: 18px; width: 260px; }
.fstep .n { width: 52px; height: 52px; border-radius: 26px; background: var(--accent); color: #FFFFFF; font-size: 28px; font-weight: 900; display: flex; align-items: center; justify-content: center; }
.fstep h3 { font-size: 30px; text-align: center; }
.fstep .part { font-size: 24px; font-weight: 700; border-radius: 999px; padding: 4px 18px; }
.part.p1 { background: var(--accent-soft); color: var(--accent-dark); }
.part.p2 { background: var(--go-soft); color: var(--go); }
.part.p3 { background: var(--hold-soft); color: var(--hold); }
.iconbox { width: 200px; height: 384px; border-radius: 30px; background: var(--card); border: 2px solid var(--line); display: flex; align-items: center; justify-content: center; }
.iconbox img { width: 150px; height: 150px; border-radius: 34px; }
.flow x-shape { width: 44px; height: 36px; background: var(--accent); margin-top: 174px; flex-shrink: 0; }

/* 区切り */
.chapters { position: absolute; left: 128px; top: 96px; width: 1664px; display: flex; flex-direction: row; gap: 16px; }
.chap { font-size: 26px; font-weight: 700; color: var(--ink); border: 2px solid var(--ink); border-radius: 999px; padding: 8px 28px; }
.chap.on { background: var(--ink); color: var(--light); }
.divider .num { font-size: 240px; font-weight: 900; line-height: 1; color: var(--ink); animation: rise 600ms ease-out both; }
.divider h2 { font-size: 112px; font-weight: 900; line-height: 1.2; color: var(--ink); margin-top: 16px; animation: rise 600ms ease-out 120ms both; }
.divider .sub { font-size: 38px; font-weight: 500; line-height: 1.6; color: var(--ink); margin-top: 32px; animation: rise 600ms ease-out 240ms both; }

/* カード */
.card { background: var(--card); border: 2px solid var(--line); border-radius: 28px; padding: 36px 40px; display: flex; flex-direction: column; gap: 20px; }
.card h3 { font-size: 36px; }
.chips { display: flex; flex-direction: row; flex-wrap: wrap; gap: 14px; }
.chip { font-size: 30px; font-weight: 700; background: #FFFFFF; border: 2px solid var(--line); border-radius: 14px; padding: 8px 20px; color: var(--ink); }
.chip.must { border-color: #FDBA74; background: var(--accent-soft); color: var(--accent-dark); }
.down { width: 40px; height: 34px; background: var(--accent); align-self: center; }
.right { width: 40px; height: 34px; background: var(--accent); flex-shrink: 0; }
.done { background: var(--accent); border-radius: 24px; padding: 26px 36px; }
.done p { font-size: 32px; font-weight: 700; color: #FFFFFF; }

/* 回答の3つ */
.legend { display: flex; flex-direction: column; gap: 22px; flex: 1; }
.lg { display: flex; flex-direction: row; align-items: center; gap: 28px; background: var(--card); border-radius: 22px; padding: 22px 28px; }
.lg .b { width: 170px; text-align: center; font-size: 32px; font-weight: 900; border-radius: 14px; padding: 10px 0; flex-shrink: 0; }
.lg .b.go { background: var(--go); color: #FFFFFF; }
.lg .b.hold { background: var(--hold); color: #FFFFFF; }
.lg .b.no { background: var(--no-soft); color: var(--ink); }
.lg p { font-size: 36px; font-weight: 700; color: var(--ink); }
.shot { background: #FFFFFF; border-radius: 24px; box-shadow: 0 18px 44px rgba(28, 25, 23, 0.16); display: block; }
.crop { position: relative; flex-shrink: 0; }

/* 表 */
table.t { font-size: 34px; color: var(--ink); width: 100%; border-collapse: collapse; }
table.t th { background: var(--ink); color: #FFFFFF; font-weight: 700; text-align: left; padding: 16px 24px; }
table.t td { padding: 18px 24px; background: var(--card); }
table.t tr.z td { background: var(--light2); }

/* 入れ子の図（見られる人） */
.nest { flex: 1; border-radius: 32px; background: var(--hold-soft); padding: 32px 36px; display: flex; flex-direction: column; gap: 18px; }
.nest .lv { display: flex; flex-direction: row; align-items: baseline; gap: 18px; }
.nest .who { font-size: 34px; font-weight: 900; color: var(--ink); }
.nest .what { font-size: 30px; color: var(--muted); }
.nest.l2 { background: var(--accent-soft); }
.nest.l3 { background: #FFFFFF; border: 3px solid var(--accent); }

/* よくある質問 */
.qa { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; flex: 1; }
.qa .card { padding: 30px 34px; gap: 12px; }
.qa .card h3 { font-size: 34px; }
.qa .card p { font-size: 30px; line-height: 1.6; color: var(--muted); }

/* 表紙・最後 */
.cover { display: flex; flex-direction: row; align-items: center; gap: 80px; flex: 1; }
.cover .tx { flex: 1; display: flex; flex-direction: column; }
.cover h1 { color: var(--on-dark); }
.pill { font-size: 28px; font-weight: 700; color: var(--ink); background: #FB923C; border-radius: 999px; padding: 10px 28px; align-self: flex-start; margin-bottom: 40px; }
.lead { font-size: 36px; color: var(--on-dark-muted); margin-top: 32px; }
.meta { font-size: 26px; color: var(--on-dark-muted); margin-top: 48px; }
.logo { width: 260px; height: 260px; border-radius: 130px; flex-shrink: 0; }
.dark h2 { color: var(--on-dark); }
.qr { background: #FFFFFF; border-radius: 28px; padding: 24px; display: flex; flex-direction: column; align-items: center; gap: 12px; flex-shrink: 0; }
.qr img { width: 340px; height: 340px; }
.qr p { font-size: 24px; font-weight: 700; color: var(--ink); }
.endsteps { display: flex; flex-direction: column; gap: 28px; flex: 1; }
.es { display: flex; flex-direction: row; align-items: center; gap: 24px; }
.es .no { width: 56px; height: 56px; border-radius: 28px; background: #FB923C; color: var(--ink); font-size: 30px; font-weight: 900; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.es p { font-size: 34px; font-weight: 700; color: var(--on-dark); }
.contact { font-size: 28px; color: var(--on-dark-muted); margin-top: 16px; }

@keyframes rise { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
.rise { animation: rise 600ms ease-out both; animation-delay: calc(var(--i, 0) * 120ms); }
"""

# スマホ画面の大きさ（.phone の中の画像）
SIZES = {"": (310, 620, 10), "sm": (244, 488, 8), "xs": (184, 368, 8)}


def phone(key, alt, size="", marks=None, extra_cls=""):
    """スマホ画面。marks = [(番号, 位置のキー)] で、その場所を囲んで番号を付ける"""
    w, h, pad = SIZES[size]
    cls = ("phone " + size + " " + extra_cls).strip()
    out = [f'<div class="{cls}"><img src="{BL[key]}" alt="{alt}">']
    for m in marks or []:
        n, bk = m[0], m[1]
        side = m[2] if len(m) > 2 else "r"
        x, y, bw, bh = BX[key][bk]
        L, T, W, H = pad + x * w, pad + y * h, bw * w, bh * h
        out.append(f'<div class="hl" style="left:{L - 4:.0f}px;top:{T - 4:.0f}px;width:{W + 8:.0f}px;height:{H + 8:.0f}px"></div>')
        mx = L + W - 34 if side == "r" else L - 22
        out.append(f'<p class="mk" style="left:{mx:.0f}px;top:{T + H / 2 - 28:.0f}px">{n}</p>')
    out.append("</div>")
    return "".join(out)


def ui(t):
    return f'<span class="ui">{t}</span>'


def step(no, title, text, on=True):
    return (f'<div class="st"><p class="no{"" if on else " off"}">{no}</p><div class="tx"><h3>{title}</h3>'
            f'<p>{text}</p></div></div>')


CH = ["1 はじめる", "2 予定に答える", "3 見る・知る", "4 困ったとき"]


def divider(sid, n, title, sub):
    chips = "".join(f'<p class="chap{" on" if i == n - 1 else ""}">{c}</p>' for i, c in enumerate(CH))
    return (f'<section id="{sid}" class="divider" data-layout="divider"><div class="chapters">{chips}</div>'
            f'<p class="num">{n}</p><h2>{title}</h2><p class="sub">{sub}</p></section>')


S = {}

S["s-cover"] = f'''<section id="s-cover" class="dark" data-layout="cover">
<div class="cover"><div class="tx">
<p class="pill">メンバー向けの使い方</p>
<h1>ホームで答えて、<br>予定で見渡す</h1>
<p class="lead">ソフトバンクよさこい部アプリ</p>
<p class="meta">2026年12月</p>
</div>
<img class="logo rise" style="--i:1" src="{BL["app_icon"]}" alt="ソフトバンクよさこい部のロゴ">
{phone("home", "アプリのホーム画面", "sm", extra_cls="rise")}
</div>
<aside>メンバー向けの使い方です。画面はすべてテスト用のデータです。</aside>
</section>'''

flow_items = [
    (phone("login", "ログイン画面", "xs"), "URLを開いて<br>ログイン", "p1", "はじめる"),
    (phone("welcome", "はじめての登録画面", "xs"), "名前などを<br>登録", "p1", "はじめる"),
    (f'<div class="iconbox"><img src="{BL["app_icon"]}" alt="ホーム画面に並ぶアプリのアイコン"></div>', "ホーム画面に<br>追加", "p1", "はじめる"),
    (phone("home", "ホーム画面", "xs"), "予定に<br>答える", "p2", "予定に答える"),
    (phone("notices", "お知らせ画面", "xs"), "お知らせを<br>見る", "p3", "見る・知る"),
]
fl = []
for i, (fig, t, pc, pt) in enumerate(flow_items):
    if i:
        fl.append('<x-shape kind="arrow-right"></x-shape>')
    fl.append(f'<div class="fstep rise" style="--i:{i}">{fig}<p class="n">{i + 1}</p><h3>{t}</h3><p class="part {pc}">{pt}</p></div>')
S["s-flow"] = f'''<section id="s-flow" data-layout="flow">
<h2>最初に1回登録したら、あとは予定に答えるだけです</h2>
<div class="flow">{"".join(fl)}</div>
<p class="pageno"></p>
<aside>1から3は最初の1回だけ。ふだんは4と5だけです。</aside>
</section>'''

S["s-d1"] = divider("s-d1", 1, "はじめる", "ログイン ・ 名前などの登録 ・ ホーム画面に追加")

S["s-login"] = f'''<section id="s-login" class="alt" data-layout="annotated">
<h2>LINEのURLを開いて、Googleでログインします</h2>
<div class="body">
<div class="steps">
{step(1, "部のLINEのURLを開く", "グループに貼られています", False)}
{step(2, "Googleでログインを押す", "部で使うアカウントを選びます")}
{step(3, "次からはそのまま開けます", "ログインは30日間続きます", False)}
</div>
{phone("login", "ログイン画面。Googleでログインのボタン", marks=[(2, "google")])}
</div>
<p class="pageno"></p>
</section>'''

S["s-register"] = f'''<section id="s-register" data-layout="phone-chips">
<h2>最初の1回だけ、名前などを登録します</h2>
<div class="body">
{phone("welcome", "はじめての登録画面。お名前、生年月日、性別、区分の入力欄")}
<div class="col" style="gap:22px">
<div class="card" style="padding:26px 36px;gap:16px"><h3>必ず入れる</h3><div class="chips"><p class="chip must">本名</p><p class="chip must">生年月日</p><p class="chip must">性別</p><p class="chip must">区分</p></div></div>
<div class="card" style="padding:26px 36px;gap:16px"><h3>入れなくてもよい</h3><div class="chips"><p class="chip">住民票の住所</p><p class="chip">勤務地</p></div></div>
<x-shape kind="arrow-down" class="down"></x-shape>
<div class="done"><p>部の規約に同意して完了</p></div>
<p class="note">部の保険と、練習場所の登録に使います。</p>
</div>
</div>
<p class="pageno"></p>
</section>'''

S["s-a2hs"] = f'''<section id="s-a2hs" class="alt" data-layout="icon-cards">
<h2>ホーム画面に追加すると、次から1タップで開けます</h2>
<div class="body">
<div class="col" style="flex:0 0 360px;align-items:center">
<img src="{BL["app_icon"]}" alt="ホーム画面に並ぶアプリのアイコン" style="width:300px;height:300px;border-radius:66px">
<p class="note">このアイコンが並びます</p>
</div>
<div class="col">
<div class="card"><h3>iPhone（Safari）</h3><div class="chips" style="align-items:center"><p class="chip">共有ボタン</p><x-shape kind="arrow-right" class="right"></x-shape><p class="chip must">ホーム画面に追加</p></div></div>
<div class="card"><h3>Android（Chrome）</h3><div class="chips" style="align-items:center"><p class="chip">右上の︙</p><x-shape kind="arrow-right" class="right"></x-shape><p class="chip must">ホーム画面に追加</p></div></div>
<p class="note">アプリのインストールはいりません。</p>
</div>
</div>
<p class="pageno"></p>
</section>'''

S["s-d2"] = divider("s-d2", 2, "予定に答える", "ホーム ・ まとめて回答 ・ メモ ・ お祭り ・ お子さん")

S["s-home"] = f'''<section id="s-home" data-layout="annotated">
<h2>ホームには、まだ答えていない予定が並びます</h2>
<div class="body">
<div class="steps">
{step(1, "回答してください", "未回答の予定だけが出ます")}
{step(2, "ボタンを押すと、答えて消える", "押した時点で保存されます")}
{step(3, "たくさんあるときは", "まとめて回答が便利です")}
</div>
{phone("home", "ホーム画面。未回答の予定カードと参加・調整中・不参加のボタン", marks=[(1, "card", "l"), (2, "buttons"), (3, "bulk")])}
</div>
<p class="pageno"></p>
</section>'''

S["s-status"] = f'''<section id="s-status" class="alt" data-layout="crop-legend">
<h2>迷ったら調整中、決まったら参加か不参加に変えます</h2>
<div class="body">
<div class="col" style="flex:0 0 760px">
<img class="shot" src="{BL["home_card"]}" alt="予定カード。参加・調整中・不参加のボタン" style="width:760px;height:331px">
<p class="note">締切までは何度でも変えられます。</p>
</div>
<div class="legend">
<div class="lg"><p class="b go">参加</p><p>行けると決まった</p></div>
<div class="lg"><p class="b hold">調整中</p><p>まだ分からない</p></div>
<div class="lg"><p class="b no">不参加</p><p>行けない</p></div>
</div>
</div>
<p class="pageno"></p>
</section>'''

S["s-bulk"] = f'''<section id="s-bulk" data-layout="phone-vflow">
<h2>予定がたくさんあるときは、まとめて回答で一度に保存します</h2>
<div class="body">
{phone("bulk", "まとめて回答の画面。種類の絞り込みと、すべて参加にのボタン")}
<div class="col" style="gap:18px">
<div class="card"><h3>1　絞り込む</h3><p class="note">種類や、未回答のみで絞れます</p></div>
<x-shape kind="arrow-down" class="down"></x-shape>
<div class="card"><h3>2　選ぶ</h3><p class="note">1件ずつでも、{ui("すべて参加に")}でも</p></div>
<x-shape kind="arrow-down" class="down"></x-shape>
<div class="card"><h3>3　保存する</h3><p class="note">最後に画面下のボタンを押します</p></div>
</div>
</div>
<p class="pageno"></p>
</section>'''

mx, my, mw, mh = BX["detail_answer"]["memo"]
ZW, ZH = 760, 507
S["s-memo"] = f'''<section id="s-memo" class="alt" data-layout="zoom">
<h2>遅刻や早退は、メモを書いてから回答します</h2>
<div class="body" style="gap:40px">
{phone("detail", "練習の詳細画面", "sm")}
<x-shape kind="arrow-right" class="right"></x-shape>
<div class="crop" style="width:{ZW}px;height:{ZH}px">
<img class="shot" src="{BL["detail_answer"]}" alt="あなたの回答の欄。ボタンとメモの入力欄" style="width:{ZW}px;height:{ZH}px">
<div class="hl" style="left:{mx * ZW - 6:.0f}px;top:{my * ZH - 6:.0f}px;width:{mw * ZW + 12:.0f}px;height:{mh * ZH + 12:.0f}px"></div>
<p class="mk" style="left:{mx * ZW - 44:.0f}px;top:{my * ZH + mh * ZH / 2 - 28:.0f}px">1</p>
<p class="mk" style="left:{0.059 * ZW - 28:.0f}px;top:{0.238 * ZH - 28:.0f}px">2</p>
</div>
</div>
<div class="chips" style="margin-top:28px;gap:40px">
<div class="st"><p class="no">1</p><div class="tx"><h3>メモに書く</h3><p>30分遅れます、など</p></div></div>
<div class="st"><p class="no">2</p><div class="tx"><h3>回答のボタンを押す</h3><p>メモも一緒に保存されます</p></div></div>
</div>
<p class="pageno"></p>
</section>'''

S["s-festival"] = f'''<section id="s-festival" data-layout="table-phone">
<h2>お祭りは、役割を選んでから参加を押します</h2>
<div class="body">
<div class="col">
<table class="t">
<tr><th>回答</th><th>役割</th></tr>
<tr><td>参加</td><td>必ず選ぶ</td></tr>
<tr class="z"><td>調整中</td><td>決まっていれば選ぶ</td></tr>
<tr><td>不参加</td><td>いらない</td></tr>
</table>
<p class="note">2日間のお祭りは、両日参加が基本です。</p>
</div>
{phone("festival", "お祭りの詳細画面。役割の選択と全日参加のボタン", marks=[(1, "role"), (2, "attend")])}
</div>
<p class="pageno"></p>
</section>'''

S["s-partial"] = f'''<section id="s-partial" class="alt" data-layout="two-phones">
<h2>どうしても片日だけのときは、許可をもらってから選びます</h2>
<div class="body" style="justify-content:center;gap:48px">
<div class="col" style="flex:0 0 auto;align-items:center;gap:20px">{phone("festival", "お祭りの詳細。ふだんは全日参加のボタン", "sm")}<h3>1 ふつうは全日参加</h3></div>
<x-shape kind="arrow-right" class="right"></x-shape>
<div class="col" style="flex:0 0 auto;align-items:center;gap:20px">{phone("partial", "片日参加。許可のチェックと、日ごとのボタン", "sm")}<h3>2 許可をもらってチェック</h3></div>
<p class="note" style="flex:0 0 420px">りかさん・のりこさん・くすみんのだれかの許可が必要です。チェックを入れると、参加できる日のボタンが押せます。</p>
</div>
<p class="pageno"></p>
</section>'''

S["s-kids"] = f'''<section id="s-kids" class="alt" data-layout="two-phones">
<h2>お子さんを登録すると、予定ごとに一緒に回答できます</h2>
<div class="body" style="justify-content:center;gap:48px">
<div class="col" style="flex:0 0 auto;align-items:center;gap:20px">{phone("me_kids", "プロフィールの家族の欄", "sm")}<h3>1 プロフィールで登録</h3></div>
<x-shape kind="arrow-right" class="right"></x-shape>
<div class="col" style="flex:0 0 auto;align-items:center;gap:20px">{phone("festival_kids", "予定の詳細の、一緒に参加するお子さんの欄", "sm")}<h3>2 予定でチェック</h3></div>
<p class="note" style="flex:0 0 420px">あなたが参加か調整中のときに選べます。お子さんの回答はあなたと同じになります。</p>
</div>
<p class="pageno"></p>
</section>'''

S["s-tabs"] = f'''<section id="s-tabs" class="alt" data-layout="two-phones">
<h2>ホームは今やること、予定はぜんぶの予定です</h2>
<div class="body" style="justify-content:center;gap:72px;margin-top:0">
<div class="col" style="flex:0 0 auto;align-items:center;gap:18px">{phone("home", "ホーム。答えていない予定だけが並ぶ", "sm")}<h3>ホーム　今やること</h3><p class="note" style="max-width:520px;text-align:center">未回答の予定・アンケート・未読のお知らせだけ。答えると消えます。</p></div>
<div class="col" style="flex:0 0 auto;align-items:center;gap:18px">{phone("events", "予定。カレンダーで全部の予定が見える", "sm")}<h3>予定　ぜんぶの予定</h3><p class="note" style="max-width:520px;text-align:center">答えた予定も含めて、これからの予定ぜんぶ。</p></div>
</div>
<p class="pageno"></p>
</section>'''

S["s-events"] = f'''<section id="s-events" data-layout="annotated">
<h2>予定タブでは、答えた予定も含めて全部を調べられます</h2>
<div class="body">
<div class="steps">
{step(1, "カレンダーとリスト", "見やすいほうに切り替えます")}
{step(2, "種類で絞り込む", "練習・お祭り・飲み会")}
{step(3, "日付の点は、自分の回答", "緑は参加、黄色は未回答です")}
</div>
{phone("events", "予定タブ。カレンダーと、回答の色の凡例", marks=[(1, "tabs"), (2, "chips", "l"), (3, "legend", "l")])}
</div>
<p class="pageno"></p>
</section>'''

S["s-d3"] = divider("s-d3", 3, "見る・知る", "カレンダー ・ お知らせとアンケート ・ メンバー紹介")

S["s-calendar"] = f'''<section id="s-calendar" data-layout="annotated">
<h2>予定タブのカレンダーで、いつ何があるか分かります</h2>
<div class="body">
<div class="steps">
{step(1, "カレンダーとリスト", "見やすいほうに切り替えます")}
{step(2, "種類で絞り込む", "練習やお祭りだけを表示")}
{step(3, "日付の下の点", "その日に予定があるしるし")}
</div>
{phone("events", "予定タブのカレンダー。切り替え、種類の絞り込み、月のカレンダー", marks=[(1, "tabs"), (2, "chips", "l"), (3, "today")])}
</div>
<p class="pageno"></p>
</section>'''

nav_w, nav_h = 780, 116
S["s-notices"] = f'''<section id="s-notices" class="alt" data-layout="compare">
<h2>部からの連絡とアンケートは、お知らせタブに届きます</h2>
<div class="body" style="gap:48px">
<div class="col" style="flex:0 0 auto;align-items:center;gap:16px"><h3>お知らせ</h3>{phone("notices", "お知らせの一覧", "sm")}</div>
<div class="col" style="flex:0 0 auto;align-items:center;gap:16px"><h3>アンケート</h3>{phone("surveys", "アンケートの一覧", "sm")}</div>
<div class="col">
<div class="crop" style="width:{nav_w}px;height:{nav_h}px"><img class="shot" src="{BL["nav"]}" alt="画面下のタブ。お知らせに赤い数字" style="width:{nav_w}px;height:{nav_h}px"><div class="hl" style="left:{0.5 * nav_w:.0f}px;top:2px;width:{0.25 * nav_w:.0f}px;height:{nav_h - 4}px"></div></div>
<p class="txt">赤い数字は、まだ読んでいない連絡や答えていないアンケートの数です。</p>
</div>
</div>
<p class="pageno"></p>
</section>'''

S["s-members"] = f'''<section id="s-members" data-layout="collage">
<h2>メンバータブで、仲間の顔と名前を覚えられます</h2>
<div class="body" style="gap:40px">
{phone("members", "メンバー紹介の一覧", marks=[(1, "years"), (2, "write")])}
<x-shape kind="arrow-right" class="right"></x-shape>
{phone("card", "自己紹介のカード", "sm")}
<div class="steps" style="gap:28px">
{step(1, "入部した年で探す", "写真とニックネームが並びます")}
{step(2, "自分も書こう", "写真とひとことで紹介できます")}
</div>
</div>
<p class="pageno"></p>
</section>'''

S["s-d4"] = divider("s-d4", 4, "困ったとき", "プロフィール ・ 個人情報 ・ よくある質問")

S["s-profile"] = f'''<section id="s-profile" class="alt" data-layout="annotated">
<h2>登録した内容は、プロフィールでいつでも直せます</h2>
<div class="body">
<div class="steps">
{step(1, "右上の自分の名前を押す", "プロフィールが開きます")}
{step(2, "直して保存する", "名前・区分・住所・お子さんなど")}
{step(3, "下には規約と使い方", "使い方を見るで説明が出ます", False)}
</div>
{phone("me", "プロフィール画面。フルネームの変更欄", marks=[(1, "header"), (2, "name")])}
</div>
<p class="pageno"></p>
</section>'''

S["s-privacy"] = f'''<section id="s-privacy" data-layout="nest">
<h2>登録した情報は、見られる人が決まっています</h2>
<div class="body">
<div class="nest fig" style="flex:0 0 1100px">
<div class="lv"><p class="who">メンバー全員</p><p class="what">名前、出欠とメモ、自己紹介</p></div>
<div class="nest l2">
<div class="lv"><p class="who">管理者</p><p class="what">メール、住所、勤務地、区分、性別</p></div>
<div class="nest l3"><div class="lv"><p class="who">許可された管理者だけ</p><p class="what">生年月日</p></div></div>
</div>
</div>
<p class="txt">退部するときは管理者に伝えてください。個人情報を消して、ログインできなくなります。</p>
</div>
<p class="pageno"></p>
</section>'''

S["s-faq"] = f'''<section id="s-faq" class="alt" data-layout="qa">
<h2>困ったときは、まずここを確認します</h2>
<div class="body" style="align-items:stretch">
<div class="qa">
<div class="card"><h3>回答を変えたい</h3><p>締切までなら、押し直すだけです。</p></div>
<div class="card"><h3>締切を過ぎた</h3><p>管理者に伝えると、代わりに入力できます。</p></div>
<div class="card"><h3>参加が押せない</h3><p>お祭りは、先に役割を選びます。</p></div>
<div class="card"><h3>使い方を忘れた</h3><p>プロフィールの{ui("使い方を見る")}へ。</p></div>
</div>
<div class="col" style="flex:0 0 420px;justify-content:center">
<img class="shot" src="{BL["home_card"]}" alt="予定カードの回答ボタン" style="width:420px;height:183px">
<p class="note">ボタンは何度でも押し直せます。</p>
</div>
</div>
<p class="pageno"></p>
</section>'''

S["s-end"] = f'''<section id="s-end" class="dark" data-layout="end">
<h2>さっそくLINEのURLから始めましょう</h2>
<div class="body" style="gap:80px">
<div class="qr"><img src="{BL["app_qr"]}" alt="アプリのURLのQRコード"><p>スマホのカメラで読み取れます</p></div>
<div class="endsteps">
<div class="es"><p class="no">1</p><p>Googleでログインして登録</p></div>
<div class="es"><p class="no">2</p><p>ホーム画面に追加</p></div>
<div class="es"><p class="no">3</p><p>予定に答える</p></div>
<p class="contact">yosakoi-app-source.vercel.app<br>わからないときは、部のLINEで聞いてください</p>
</div>
<img class="logo" src="{BL["app_icon"]}" alt="ソフトバンクよさこい部のロゴ">
</div>
</section>'''

ORDER = ["s-cover", "s-a2hs", "s-tabs", "s-home", "s-events", "s-status", "s-bulk", "s-memo", "s-festival", "s-partial", "s-kids", "s-notices", "s-privacy", "s-faq", "s-end"]

if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "project/slides"), exist_ok=True)
    open(os.path.join(ROOT, "project/deck.css"), "w").write(CSS.strip() + "\n")
    for sid in ORDER:
        open(os.path.join(ROOT, f"project/slides/{sid}.html"), "w").write(S[sid].strip() + "\n")
    json.dump(ORDER, open(os.path.join(HERE, "order.json"), "w"))
    print("wrote", len(ORDER))
