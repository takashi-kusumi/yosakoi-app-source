@AGENTS.md

# ソフトバンクよさこい部 出欠アプリ

よさこい部の練習・祭り・飲み会の出欠を管理するWebアプリ。メンバーはスマホのブラウザから使う。
本番: https://yosakoi-app-source.vercel.app （main にマージすると Vercel が自動デプロイ）

機能の一覧・環境変数・データモデルは README.md、公開手順は SETUP_GUIDE.md を参照。

## 技術
- Next.js 16（App Router）+ TypeScript + Tailwind CSS v4
- Drizzle ORM + PostgreSQL（Neon）。スキーマは `src/db/schema.ts`
- ログインは Google のみ（`src/lib/google.ts`、セッションは JWT クッキー `yosakoi_session`）。最初にログインした人が ADMIN
- Googleカレンダー連携（サービスアカウント、`src/lib/googleCalendar.ts`）、写真は Cloudflare R2（いずれも任意）

## 作業のルール
- 画面の文言・コメント・コミットメッセージは日本語。利用者はITに詳しくない部員なので、やさしい言葉で書く
- スマホ（幅 375px）で崩れないことを優先する
- アプリ名は `src/lib/brand.ts` に集約（APP_NAME / APP_SHORT_NAME）
- 日時はすべて JST で扱う（`src/lib/labels.ts` の parseJstDatetimeLocal / formatEventDate などを使う）
- サーバーコンポーネントから "use client" のファイルの定数を import しない（チュートリアルのデータは `src/lib/tutorial.ts`）
- 変更後は `npx tsc --noEmit`、`npm run lint`、`npm run build` が通ることを確認する（ビルドに環境変数は不要）
- `LayoutProps` に関する tsc のエラーは Next.js の型生成によるもので、ビルドでは問題にならない

## データベースの変更
- テーブル・列の追加はしてよいが、既存の列の削除・名前変更は避ける（`drizzle-kit push` で確認の質問が出て、データが消えるおそれがある）
- `npx drizzle-kit push` は本番DBの接続情報が必要なため、オーナーが手元で実行する。DBの変更が入るときは、PRの説明に「マージ前に `npx drizzle-kit push` が必要」と書く

## 個人情報と利用規約
- 生年月日は `member_private_info` に分けて保存している。表示・CSV出力は `canViewPersonalInfo()`（`src/lib/personalInfo.ts`）が true の管理者だけ。members の一覧クエリに生年月日を混ぜない
- 規約の本文は `src/lib/terms.ts`、原本PDFは `content/club-terms.pdf`（`/api/terms/pdf` でログイン中のメンバーだけに配信）。改定時は PDF・本文・`TERMS_VERSION` の3つをそろえて更新する（版が変わると全員に再同意を求める）

## やってはいけないこと
- 本番の環境変数（DATABASE_URL、SESSION_SECRET、Google のクライアントシークレット、サービスアカウントの鍵など）を、コード・ログ・PR に書かない
- 全メンバーのデータを消すような処理や移行スクリプトを追加しない
- メンバーのメールアドレスは管理者向けの画面と CSV 以外に表示しない
