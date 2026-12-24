@AGENTS.md

# ソフトバンクよさこい部 出欠アプリ

よさこい部の練習・祭り・飲み会の出欠を管理するWebアプリ。メンバーはスマホのブラウザから使う。
本番: https://yosakoi-app-source.vercel.app （main にマージすると Vercel が自動デプロイ）

機能の一覧・環境変数・データモデルは README.md、公開手順は SETUP_GUIDE.md、これまでの経緯と決まりごとは docs/HANDOFF.md を参照。

## 技術
- Next.js 16（App Router）+ TypeScript + Tailwind CSS v4
- Drizzle ORM + PostgreSQL（Neon）。スキーマは `src/db/schema.ts`
- ログインは Google のみ（`src/lib/google.ts`、セッションは JWT クッキー `yosakoi_session`）。最初にログインした人が ADMIN
- Googleカレンダー連携（サービスアカウント、`src/lib/googleCalendar.ts`）、写真は Cloudflare R2（いずれも任意）

## 作業のルール
- 画面の文言・コメント・コミットメッセージは日本語。利用者はITに詳しくない部員なので、やさしい言葉で書く
- スマホ（幅 375px）で崩れないことを優先する
- 団体ごとに違う値（名前・ロゴ・規約・区分・役割・片日参加の許可者・機能のオン・オフなど）は、`src/orgs/` の設定ファイルに集約している（下の「団体ごとの設定」を参照）。アプリ名は `src/lib/brand.ts` 経由（APP_NAME / APP_SHORT_NAME）で、設定から読む
- 日時はすべて JST で扱う（`src/lib/labels.ts` の parseJstDatetimeLocal / formatEventDate などを使う）
- サーバーコンポーネントから "use client" のファイルの定数を import しない（チュートリアルのデータは `src/lib/tutorial.ts`）
- 変更後は `npx tsc --noEmit`、`npm run lint`、`npm run build` が通ることを確認する（ビルドに環境変数は不要）
- `LayoutProps` に関する tsc のエラーは Next.js の型生成によるもので、ビルドでは問題にならない

## データベースの変更
- テーブル・列の追加はしてよいが、既存の列の削除・名前変更は避ける（`drizzle-kit push` で確認の質問が出て、データが消えるおそれがある）
- `npx drizzle-kit push` は本番DBの接続情報が必要なため、オーナーが手元で実行する。DBの変更が入るときは、PRの説明に「マージ前に `npx drizzle-kit push` が必要」と書く

## 個人情報と利用規約
- 生年月日は `member_private_info` に分けて保存している。表示・CSV出力は `canViewPersonalInfo()`（`src/lib/personalInfo.ts`）が true の管理者だけ。members の一覧クエリに生年月日を混ぜない
- 性別は、演舞の構成づくりのため、予定の出欠CSVで管理者全員が見られる（オーナーと合意済み。初回登録・お子さんの登録の説明文もそう書いている）
- 規約の本文は `src/orgs/yosakoi/terms.ts`、版（`terms.version`）は `src/orgs/yosakoi/index.ts`、原本PDFは `content/club-terms.pdf`（`/api/terms/pdf` でログイン中のメンバーだけに配信）。改定時は PDF・本文・版の3つをそろえて更新する（版が変わると全員に再同意を求める）

## 機能ごとの決まりごと（オーナーと合意済み）
- よさこい祭りの役割: 「参加」は必須、「調整中」は任意（保存して残す）、「不参加」は不要（消す）。親もお子さんも同じ。役割の一覧は `src/orgs/yosakoi/index.ts` の `festivalRoles`
- お子さん: `members` に `is_guest`=true・`parent_id`=親 で保存（未回答の一覧や名簿に混ざらないように）。お子さんの回答は親と同じ（親が参加→参加、調整中→調整中、不参加・取り消し→お子さんも取り消し。参加日も親と同じ）。同期は `src/lib/responses.ts` の `syncChildrenWithParent`。練習・イベントではメール登録済みのお子さんだけ選べる（入館証のため）。お祭りには体験者を追加できない
- お知らせの未読: 一覧を開いた日時（`last_seen_notices_at`）＋個別に開いた記録（`notice_reads`）で判定。作った管理者には自分のお知らせは既読
- 自己紹介: 本人だけが書ける。写真はブラウザで 720×960・JPEG 85% に縮めて送る（`PhotoCropper`）。一覧は写真タイル3列、詳細は選手名鑑ふうのカード（`IntroCard`）。ニックネームの丸文字は `@fontsource/m-plus-rounded-1c`
- 区分（`member_category`）: 初回登録で必須。登録済みメンバーの分はオーナーが設定済み（管理画面での設定機能は廃止）。基準時点は `src/orgs/yosakoi/index.ts` の `categories.asOf`（と `schoolYear`）。お子さんは生年月日から自動判定（`childCategoryFromBirthDate`）
- 登録で聞く項目を増やすときは、次をまとめてそろえる: 初回登録（`WelcomeFlow`）、登録済みの人への質問（`/welcome/required`）、本人の変更（`/me`）、管理者の確認（メンバー管理・登録状況を確認）、使い方（`/help`・`src/lib/tutorial.ts`）
- 年度の主な役割（`members.planned_role`）: 初回登録で必須・1つだけ選ぶ（`features.roles` がオンのとき）。年度と選択肢は `src/orgs/yosakoi/index.ts` の `plannedRoles`（`src/lib/plannedRole.ts`）。お祭りごとの役割（`festivalRoles`）とは別に保存し、出欠の回答には入れない。本人はプロフィール（`/me`）でいつでも変更できる。ほかの人の分を見られるのは管理者のメンバー管理だけ。この項目を足す前に登録した人（null）には、次にアプリを開いたときに `/welcome/required` で1回だけ聞く（答えるまで先に進めない。役割だけが未回答のときは、任意の住所・勤務地は出さない）。まだの人は「登録状況を確認」に出る
- 名前: `members.display_name` に「姓 名」（半角スペース区切り）で保存する。入力は姓・名の2つの欄（初回登録・プロフィール・お子さん・体験者）。分けるときは `splitFullName`、2つの欄からは `fullNameFromParts`（`src/lib/profile.ts`）。スペースの無い古い名前は、全体を姓として扱う。これからの予定まとめ・入館証用リスト（CSV・画面・コピー）、保険用の名簿・練習場所用の名簿（CSV）は「姓」「名」の2列
- 回答の表示は「参加／調整中／不参加」。「未定」は使わない（「日時未定」「時間未定」は予定の日時のことなのでそのまま）
- 片日参加（2日間以上のお祭り）: 「りかorのりこorくすみんの許可済み（必須）」のチェックが必要（`partialApprovers`、`src/orgs/yosakoi/index.ts`。文言は `PARTIAL_APPROVAL_LABEL`、`src/lib/labels.ts`）。サーバーでも確認する。チェックの有無は記録しない
- アンケートは予定に紐づけられる（`surveys.event_id`）。対象はその予定に参加・調整中のメンバー（その場で判定するので、あとから参加にした人にも出る）。回答は予定の出欠CSVとこれからの予定まとめCSVに列で出す
- アンケートのお子さんの分: 親の回答画面に「○○さんの分も回答する」のチェックが出る（任意。全部のアンケートで使え、作る側の設定は無い）。予定に紐づくアンケートは、その予定に一緒に参加（参加・調整中）するお子さんだけ。`survey_responses` にお子さん自身の `member_id` で保存し、チェックを外して送ると取り消す。集計は名前に（子ども）を付けて同じ集計に入れるが、「回答 ○/○人」と未回答はメンバーだけで数える
- アンケートの条件つきの質問: 「前にある『1つ選ぶ』質問で、この選択肢を選んだ人だけに出す」の1種類だけ（`survey_questions.show_if_option_id`、判定は `src/lib/surveyCondition.ts`）。複数の条件の組み合わせは作らない（オーナーの「複雑になるなら不要」の方針）。出なかった質問は、必須でも空の回答として保存する（集計・CSV・会費の宿泊の判定がそのまま使えるように）
- お祭り当日のしおり（当日スケジュール）: 部の資料の表（開始・終了・イベント項目・場所・備考）を、管理者が日ごとに貼り付けて取り込む（`/admin/events/[id]/schedule`、表は `event_schedule_rows`、読み取りは `src/lib/scheduleParse.ts`）。項目が「演舞」で始まる行が演舞。決まっていない時刻（「17:48or17:54」）は文字のまま持つ。開始や場所を直すと「変更あり（元→新）」が出る（お知らせの自動作成はしない。変更ありの表示で足りるとオーナーと合意済み）。項目に「集合」と入った行は集合（📍）で、行ごとにGoogleマップのリンク（`map_url`、Googleのhttpsリンクだけ。空なら場所の名前で検索。備考にURLは入れない）を持つ。お祭りの当日は、回答に関わらず全員のホームの一番上に「次は何か（集合も演舞も移動も）」「このあと」「終わった予定（たたむ）」を出し、前日の17時からは明日の集合を出す（`getHomeSchedules`、`ScheduleNextUp`、`ScheduleGather`）。管理画面の「当日の変更」（`QuickEditCard`）で、時刻の±5分・場所・地図リンクの直しとLINE用の文章のコピーができる。機能のオン・オフは `features.daySchedule`。公式の演舞順のPDF（縦が時刻・横が会場の表）は、管理者が日ごとにPDFを選んで取り込む（`src/lib/venueGridPdf.ts` が文字の位置から表を組み直す。PDFは保存せず、読み取った表だけを `event_venue_slots` に保存。画像だけのPDFは読み取れない）。自チームは、チーム名に `org.ownTeamKeyword` が入っているセル。自チームの演舞ごとに、同じ会場の前3・後ろ3チームを出す（`src/lib/venueFlow.ts`）。しおりの行とは開始時刻で結びつけ、時刻を直した行は直す前の時刻で探す
- メンバー管理は1人1行（氏名と権限のラベルだけ、詳細は名前を押して開く）。お子さんは親の下に常に表示。未登録の確認は「登録状況を確認」（`src/lib/registrationStatus.ts`）
- 画面下のタブ: ホーム／予定／お知らせ（アンケートと切り替え）／メンバー（＋管理者は「管理」）
- 承認制: はじめてログインした人は `members.is_approved`=false（承認待ち）。`getCurrentMember()` は承認済みの人だけを返すので、ふつうの画面・APIは承認待ちの人には使えない。承認待ちの人が使えるのは `/pending`（承認待ちの画面＋自己紹介の入力）・`/api/me/intro`・自分の写真だけで、ここは `getLoggedInMember()` を使う。承認待ちの人の自己紹介は承認まで本人と管理者だけ。承認・お断りは管理者全員ができる（`/admin/members` の上。お断り＝利用停止で、「承認待ちに戻す」で戻せる）。最初の管理者は承認なしで入る。メンバーの一覧・名簿・CSV・会費の対象を作るクエリには `eq(members.isApproved, true)` を入れる。数は `src/lib/approval.ts`
- プッシュ通知: 鍵は環境変数 `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`（未設定なら「未設定」と出して送らない）。送るのは `src/lib/push.ts`（`sendPushToAdmins` / `sendPushToMembers`。404・410 の端末は自動で消す）、受け取るのは `public/sw.js`、端末の登録は `push_subscriptions`・`/api/push`、画面は「管理」の `PushSettingsCard`。今は管理者だけが受け取り、送るのは「はじめてログインした人がいるとき」（ログインの表示を待たせないよう `after()` で送る）。通知の文に出すのは名前までで、メールアドレスは入れない
- マスター管理者（`src/lib/master.ts`）だけが、メンバーの退部処理・完全削除をできる。画面にもマスター管理者にだけ出す

## 団体ごとの設定（外部提供の土台）
- どの団体として動くかは、環境変数 `NEXT_PUBLIC_ORG_ID` で決める（ビルドのときに決まる。未設定ならよさこい部 `yosakoi`）。設定の本体は `src/orgs/`（型は `types.ts`、よさこい部は `yosakoi/`、新しい団体のひな形は `sample.ts`、一覧は `index.ts`）
- 団体ごとに違うことは、コードに直接書かず、設定の値か、機能のオン・オフ（`features`）にする。団体専用にコードをコピーして分けない。オン・オフは「他の団体にも出しそうな機能」だけにする
- 機能のオン・オフ（`passIssuer` / `csvEmail` / `birthDateGender` / `address` / `category` / `children` / `guests` / `roles` / `partialDays`）がオフのときは、画面・CSVの列・サーバーの受け付けのすべてを無くす。組み合わせの決まり: `address` は `birthDateGender` が、`passIssuer` は `csvEmail` がオンのときだけオンにできる（`src/orgs/index.ts` が起動時に確認する）
- 他の団体の初期値は、生年月日・性別、住まい・勤務地、入館証、役割、片日参加がオフ。区分・お子さん・体験者はオン。最初の管理者は `firstAdmin: "email"`（環境変数 `MASTER_ADMIN_EMAIL` のメールアドレスの人）
- 団体を足すとき: `src/orgs/sample.ts` をコピーして値を書き換え、`src/orgs/index.ts` の一覧に1行足す。規約PDFは `content/` に置く。DBの変更は要らない（団体ごとに別のDBを用意する）
- よさこい部の画面・CSVは、設定化の前後で変わらないこと（変えたいときは、その旨をPRに書く）
- フリ動画（`features.furiVideo`）: 管理者だけが `/admin/furi` から追加・削除（ブラウザからR2へ直接アップロード、500MBまで、mp4/mov/webm）。メンバーは `/furi` で見る（署名付きURLを3時間だけ発行。ログイン中のメンバーだけ）。ホームに最新の1本を出す。お祭りごとの写真アルバム・動画、経費申請、備品購入は作らないことにした（オーナー判断）
- 会費（`features.fees`）: アプリはお金を動かさず、「誰がいくらか」と「払い済みか」を記録するだけ。使えるのは**会計担当**（`members.is_treasurer`。マスター管理者だけが付け外し。管理者でなくてもよい。管理者でも会計担当でなければ使えない。ただしマスター管理者は設定しなくても常に使える）。画面は `/fees`（会計担当）と `/my-fees`（本人）。種類は年会費・お祭り・飲み会・衣装代。金額は「役割×区分」の表＋片日（加減）＋宿泊（加算）で自動計算（`src/lib/feeRules.ts`、`src/lib/fees.ts`）。宿泊は予定に紐づくアンケートの選択肢に答えた人だけ。お子さんは親の1件にまとめ、お子さんの宿泊は、アンケートでお子さんの分も答えていればその答え、なければ親と同じ答え。請求のあとに登録・参加した人は自動では入らず、会計担当が「追加」を押す。「対象外」は一覧から外す、「免除」は一覧に残して支払い不要にする。退部した人の記録は残す。予定ごとの「参加費」「支払い済み」の簡易機能と、予定ごとのお祭り写真は廃止した（画面・API・CSVから外した）。DBの列・表（`events.fee_amount`・`responses.fee_paid`・`event_photos`）は消さずに残している。年会費・衣装代も役割で金額を変えられる（「役割を見るお祭り」を選ぶと、そのお祭りで参加・調整中の人の役割を使う）。メンバーは `/my-fees` の「払いました」を押せる（`fee_items.reported_at`）→ホームの「お支払いがあります」から消え、会計担当の一覧に「確認待ち」で出る。会計担当が支払い方法を押せば支払い済み、振り込みが見つからなければ「差し戻す」（`returned_at`を記録して、ホームにまた出す。本人の画面に赤い案内）。支払い済みにするのは会計担当だけ。請求は、種類「その他」（内容は自由記入・人ごとに金額を入れる）と、作るときの「個別に請求する人」（金額を入れるとその金額、空欄なら自動）にも対応。振込先は `org.defaultPaymentInfo`（`src/orgs/*`）が新しい請求の初期入力になる
- 区分の値（`categories.list` の `value`）は、DBに保存される文字列。既存の値は変えない

## 説明スライド
- 素材は `docs/slide-assets/`（実際のスクリーンショット・ロゴ・QR・注釈の位置・スクリプト）。オーナー指定のルール（見出しだけの構成を先に、1スライド1メッセージ、実際の画面だけ使う、220字以内、自動チェックで指摘0件まで）は docs/HANDOFF.md の5章

## やってはいけないこと
- 本番の環境変数（DATABASE_URL、SESSION_SECRET、Google のクライアントシークレット、サービスアカウントの鍵など）を、コード・ログ・PR に書かない
- 全メンバーのデータを消すような処理や移行スクリプトを追加しない（昔の `scripts/migrate-v2.mjs` は全メンバーを消すので、残っていても絶対に実行しない）
- メンバーのメールアドレスは管理者向けの画面と CSV 以外に表示しない
