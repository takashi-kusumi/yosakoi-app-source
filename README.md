# よさこいチーム管理アプリ

よさこいチームの練習・イベントの出欠をまとめるWebアプリです。スマートフォンのブラウザから使います（ホーム画面に追加するとアプリのように使えます）。

ログインはGoogleアカウント（Gmail）のみです。ログインするとそのまま使い始められ、初回だけ本名のフルネーム・生年月日・性別・区分の入力（住所・勤務地は任意）、利用規約への同意、使い方の説明（Welcome）が表示されます。**はじめてログインした人が自動的に管理者になります。**

## 主な機能

**メンバー**

- ホーム: 次に参加する予定・自己紹介の案内・未読のお知らせ・回答が必要な予定・未回答のアンケート・カレンダー
- 予定（練習・よさこい祭り・飲み会/イベント）への出欠回答（参加/調整中/不参加＋メモ）。ホームのカードから直接回答、「まとめて回答」で複数を一度に回答（種類・未回答のみで絞り込み可）
- よさこい祭り: 役割（参加は必須・調整中は任意・不参加は不要）、2日間のお祭りの片日参加（りかorのりこorくすみんの許可済みのチェックが必須）
- 予定の詳細: 参加状況（メモ・役割付き）、体験者の追加（お祭り以外）、写真の閲覧
- お子さん: 親がプロフィールで登録（本名・生年月日・性別・メール）し、予定ごとに「一緒に参加するお子さん」を選ぶ（親が参加/調整中のとき。練習・イベントはメール必須）
- 予定タブ: カレンダー/リスト表示、種類での絞り込み、過去の予定の表示切り替え
- お知らせタブ: お知らせ（個別に既読）とアンケートを切り替え
- メンバータブ: 自己紹介（選手名鑑ふうのカード。写真・ニックネーム・入部年・役割・一言）の一覧と詳細
- プロフィール（名前・生年月日・性別・区分・住所・勤務地・お子さん・自己紹介）、使い方（画像付きチュートリアル）

**管理者**

- 予定の作成・編集・複製・削除、CSVでの予定の一括登録、回答締切、参加費の支払い管理
- 予定ごとの出欠CSV（区分・性別・役割・参加費の支払い・紐づくアンケートの回答。お祭りは上部に日ごとの参加人数のサマリー）、これからの予定まとめCSV（お祭りは参加(踊り子)のように役割つき、紐づくアンケートの回答も列で出す）
- 代理回答（口頭で聞いた出欠の入力）、直前の変更（前日以降・締切後の回答変更）の表示
- お知らせ（PDF・画像の添付）、アンケートの作成と集計（予定に紐づけると、その予定に参加・調整中の人だけが対象）
- メンバー管理（1人1行の一覧、管理者の設定・利用停止・生年月日の閲覧権限、登録状況の確認、団体登録用/保険用の名簿CSV、マスター管理者だけの退部処理・完全削除）
- 自己紹介の非表示（不適切なもの）
- LINEに貼る告知文の作成（告知・リマインド・参加者への案内・予定一覧）
- Googleカレンダー連携（予定の作成・変更・削除を指定のカレンダーへ自動反映）
- 写真のアップロード（Cloudflare R2）

## 使っている技術

- [Next.js](https://nextjs.org/)（App Router） + TypeScript + Tailwind CSS
- [Drizzle ORM](https://orm.drizzle.team/) + PostgreSQL（Neon / Supabase など）
- Googleログイン（OAuth 2.0 / OpenID Connect）
- Google Calendar API（サービスアカウント。任意）
- 写真の保存先: [Cloudflare R2](https://www.cloudflare.com/developer-platform/products/r2/)（任意）
- デプロイ先: [Vercel](https://vercel.com/)

## セットアップ

アカウント作成からデプロイ・動作確認までの手順は [`SETUP_GUIDE.md`](./SETUP_GUIDE.md) にまとめています。

## ローカル開発

```bash
npm install
cp .env.example .env   # 値を埋める
npx drizzle-kit push   # テーブルを作成・更新
npm run dev            # http://localhost:3000
```

ローカルでGoogleログインを試すには、Google CloudのOAuthクライアントの「承認済みのリダイレクトURI」に
`http://localhost:3000/api/auth/google/callback` を追加し、`.env` の `APP_URL` を `http://localhost:3000` にしてください。

## 環境変数

| 名前 | 必須 | 内容 |
|---|---|---|
| `DATABASE_URL` | ○ | PostgreSQLの接続文字列 |
| `APP_URL` | ○ | アプリの公開URL（末尾スラッシュなし） |
| `SESSION_SECRET` | ○ | ログインセッションの署名用（32文字以上のランダムな文字列） |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | ○ | GoogleログインのOAuthクライアント |
| `GOOGLE_CALENDAR_ID` / `GOOGLE_SERVICE_ACCOUNT_JSON` | | Googleカレンダー連携（未設定なら連携しない） |
| `R2_ENDPOINT` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` | | 写真の保存先（未設定なら写真のアップロード不可） |
| `NEXT_PUBLIC_ORG_ID` | | どの団体の設定で動かすか（`src/orgs/` にある設定の名前。未設定ならソフトバンクよさこい部 `yosakoi`）。ビルドのときに決まる |
| `MASTER_ADMIN_EMAIL` | | メンバーの退部処理・完全削除ができるマスター管理者のGoogleアカウント（未設定なら最初に登録した管理者。設定で最初の管理者をメールアドレスで決める団体では必須） |

## ディレクトリ構成（主要なもの）

```
src/
  app/
    login/              Googleログイン画面
    welcome/            初回のフルネーム入力・使い方
    (app)/              ログイン必須のページ
      dashboard/         ホーム
      events/            予定の一覧・詳細・まとめて回答（answer/）
      notices/           お知らせ（アンケートと同じタブ）
      surveys/           アンケート
      members/           メンバー紹介（自己紹介の一覧・詳細）
      me/ help/          プロフィール（me/intro は自己紹介の編集）・使い方
      admin/             管理（予定・CSV一括登録・お知らせ・アンケート・メンバー）
    api/                フォーム送信を受けるAPIルート
  components/           画面の部品
  db/schema.ts          データベーススキーマ（Drizzle）
  lib/                  認証・クエリ・Googleカレンダー連携・告知文の作成など
  orgs/                 団体ごとの設定（名前・規約・区分・役割・機能のオン・オフ）。yosakoi/ がよさこい部、sample.ts が新しい団体のひな形
  proxy.ts              ログイン必須ページの保護
public/tutorial/        使い方の画像
```

## データモデル

- `members`: メンバー（Googleアカウントと1対1）。役割は `ADMIN` / `MEMBER`。体験者（`is_guest`）もここに入る（体験者のメールアドレスは `guest_email`）。メンバーのお子さんは `is_guest`=true・`parent_id`=親で入る（ログインしない。親がプロフィールで登録し、生年月日・性別は `member_private_info`、メールアドレスは `guest_email`）。`can_view_personal_info` は生年月日を閲覧できる管理者。`member_category` は区分（一般（SB社）・一般（SB社以外）・大学生・小中高生・未就学生）
- `member_private_info`: 生年月日・性別（保険の加入手続き用）、住民票の住所と勤務地の都道府県・市区町村（練習場所の団体登録用・任意。管理者全員が閲覧可）。ふだんの画面で読み込まれないよう別テーブル。生年月日を閲覧できるのは本人と閲覧権限を持つ管理者だけ（性別は演舞の構成づくりのため、予定の出欠CSVで管理者全員が見られる）
- `terms_agreements`: 利用規約への同意の記録（誰が・どの版に・いつ）
- `events`: 予定（種類・日時・開始時刻の有無（`has_start_time`。false なら「時間未定」）・終了時刻・複数日の予定の最終日（`end_day`）・場所・参加費・回答締切・GoogleカレンダーのID）
- `responses`: 予定ごとの回答（参加/調整中/不参加（DBの値は ATTENDING / UNDECIDED / NOT_ATTENDING）・片日参加の日（`attend_days`。null は全日参加）・よさこい祭りでの役割（`role` / `role_other`）・メモ・参加費の支払い・代理入力者）
- `response_changes`: 回答の変更履歴（直前の変更の表示に使う）
- `event_comments`: 予定ごとの質問・コメント（機能は削除済み。テーブルだけ残している）
- `event_photos`: 予定ごとの写真（本体はR2、DBにはメタデータのみ）
- `furi_videos`: フリ動画（本体はR2の `furi/` 以下、DBにはタイトル等のみ。管理者が追加・削除、ログイン中のメンバーが見る）
- `event_venue_slots`: 公式の演舞順の表（日・会場・時刻・チーム名）。自チームの前後のチームを出すために使う
- `event_schedule_rows`: お祭り当日のしおり（当日スケジュール）。予定ごと・日ごとの行（開始・終了・項目・場所・備考・演舞かどうか・変更前の開始・変更前の場所・Googleマップのリンク）
- `notices` / `notice_attachments`: お知らせと添付ファイル（添付はDBに保存。1回の送信で合計4MBまで）
- `notice_reads`: お知らせを個別に開いた記録（未読 = 一覧を最後に開いた日時より新しく、ここに記録が無いもの）
- `member_intros`: 自己紹介（ニックネーム・入部年・理由・お仕事・役割・一言・写真（720×960のJPEGをBase64）・管理者による非表示）
- `surveys` / `survey_questions` / `survey_options` / `survey_responses` / `survey_answers` / `survey_answer_options`: アンケート（メンバー全員が対象。`surveys.event_id` で予定に紐づけると、その予定に参加・調整中のメンバーだけが対象になり、回答は予定の出欠CSVに列で出る）
