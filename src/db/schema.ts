import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  date,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["ADMIN", "MEMBER"]);
export const eventTypeEnum = pgEnum("event_type", [
  "PRACTICE", // 練習
  "FESTIVAL", // よさこい祭り
  "PARTY", // 飲み会などイベント
]);
export const responseStatusEnum = pgEnum("response_status", [
  "ATTENDING",
  "NOT_ATTENDING",
  "UNDECIDED",
]);
export const genderEnum = pgEnum("gender", ["MALE", "FEMALE"]);
export const surveyQuestionTypeEnum = pgEnum("survey_question_type", [
  "TEXT", // 自由記述
  "SINGLE", // 単一選択
  "MULTI", // 複数選択
]);

export const members = pgTable(
  "members",
  {
    id: text("id").primaryKey(),
    // Googleアカウント固有のID（sub）。ログインはGoogleのみ。体験参加者（ゲスト）はnull。
    googleSub: text("google_sub").unique(),
    // Googleアカウントのメールアドレス（管理画面での表示用）
    googleEmail: text("google_email"),
    displayName: text("display_name").notNull(),
    pictureUrl: text("picture_url"),
    role: roleEnum("role").notNull().default("MEMBER"),
    isActive: boolean("is_active").notNull().default(true),
    // 体験参加者（ログインなし。メンバーがイベント画面から名前だけで追加する）
    isGuest: boolean("is_guest").notNull().default(false),
    // 体験参加者を追加したメンバー（追加した本人と管理者だけが、名前の訂正・削除をできる）
    // 体験参加者・お子さんのメールアドレス（任意。入館証の発行用）。見られるのは追加した本人（親）と管理者、管理者向けのCSVだけ
    guestEmail: text("guest_email"),
    // メンバーのお子さん（ログインしない）の場合、親のメンバー。お子さんは isGuest=true で、親のプロフィールから登録・編集する。
    // 生年月日・性別は member_private_info に保存する（保険用の名簿に載せるため）。親を完全に削除すると、お子さんも消える
    parentId: text("parent_id").references((): AnyPgColumn => members.id, { onDelete: "cascade" }),
    guestAddedBy: text("guest_added_by").references((): AnyPgColumn => members.id, {
      onDelete: "set null",
    }),
    // 初回のWelcome（フルネーム入力とチュートリアル）を終えた日時。nullなら初回ログイン時にWelcomeへ案内する
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    // お知らせ一覧を最後に開いた日時（未読バッジの件数の算出に使う）
    lastSeenNoticesAt: timestamp("last_seen_notices_at", { withTimezone: true }),
    // メンバー区分（一般（SB社）・一般（SB社以外）・大学生・小中高生・未就学生）。初回登録で選ぶ。この項目を追加する前に登録した人は null
    memberCategory: text("member_category"),
    // 年度の主な役割の希望（src/orgs/ の plannedRoles の value）。初回登録で選ぶ。お祭りごとの役割は responses に別に持つ。この項目を追加する前に登録した人は null
    plannedRole: text("planned_role"),
    // 生年月日などの個人情報（member_private_info）を閲覧できる管理者かどうか。管理者でなくなると外れる
    canViewPersonalInfo: boolean("can_view_personal_info").notNull().default(false),
    // 入館証発行担当（出欠CSVでメールアドレスを見られる管理者）かどうか。マスター管理者が付け外しする。管理者でなくなると外れる
    canIssuePass: boolean("can_issue_pass").notNull().default(false),
    // 会計担当（会費の請求・入金チェックの画面を使える人）かどうか。マスター管理者が付け外しする。管理者でなくてもなれる
    isTreasurer: boolean("is_treasurer").notNull().default(false),
    // 管理者が承認したメンバーかどうか。はじめてGoogleでログインした人は false で入り、初回登録を済ませると承認待ちになる。
    // 管理者が承認するまでは、初回登録・「承認待ち」の画面・自己紹介の入力しか使えない。
    // この列を足す前からいた人・お子さん・体験者は true（初期値）。最初の管理者も true で入る
    isApproved: boolean("is_approved").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("members_role_idx").on(table.role),
    index("members_is_guest_idx").on(table.isGuest),
    index("members_parent_id_idx").on(table.parentId),
  ]
);

// 保険の加入手続きに使う個人情報。ふだんの画面で読み込まれないよう members とは別のテーブルに分ける。
// 閲覧できるのは本人と、canViewPersonalInfo の管理者だけ。
export const memberPrivateInfo = pgTable("member_private_info", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  birthDate: date("birth_date", { mode: "string" }).notNull(), // "YYYY-MM-DD"
  // 性別（保険の加入手続き用）。この項目を追加する前に登録した人は null
  gender: genderEnum("gender"),
  // 住まいの都道府県・市区町村（練習場所の団体登録用）。見られるのは本人と管理者だけ。この項目を追加する前に登録した人は null
  prefecture: text("prefecture"),
  city: text("city"),
  // 勤務地の都道府県・市区町村（練習場所の団体登録用・任意）。見られるのは本人と管理者だけ
  workPrefecture: text("work_prefecture"),
  workCity: text("work_city"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// メンバーの自己紹介（本人がプロフィールから書く。メンバー紹介のページでカードとして表示する）
export const memberIntros = pgTable("member_intros", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  nickname: text("nickname").notNull(), // カードに大きく出す呼び名（例: くすみん）
  joinedYear: integer("joined_year"), // 入部した年度（4月〜翌3月。2027年4月より前でも、次の年度を選べる）
  reason: text("reason"), // 入部した理由
  job: text("job"), // お仕事
  mainRole: text("main_role"), // メインの役割（自由記入）
  message: text("message"), // みんなへ一言
  // 写真（縦長 720×960 に切り抜いて縮めたJPEGをBase64で保存。1枚150KB前後）。一覧では読み込まず、専用のURLから配信する
  photoBase64: text("photo_base64"),
  // 管理者が非表示にしたもの（本人には見える）
  isHidden: boolean("is_hidden").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// 利用規約への同意の記録（誰が・どの版に・いつ同意したか）。規約を改定したら版（TERMS_VERSION）を上げる
export const termsAgreements = pgTable(
  "terms_agreements",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    version: text("version").notNull(),
    agreedAt: timestamp("agreed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("terms_agreement_member_version_unique").on(table.memberId, table.version)]
);

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    type: eventTypeEnum("type").notNull(),
    title: text("title").notNull(),
    eventDate: timestamp("event_date", { withTimezone: true }),
    // 開始時刻が決まっているか。false のときは日付だけ決まっている予定（eventDate はその日のJST 0:00）で、「時間未定」と表示する
    hasStartTime: boolean("has_start_time").notNull().default(true),
    // 複数日にまたがる予定（2日間のお祭りなど）の最終日 "YYYY-MM-DD"。1日だけの予定は null
    endDay: date("end_day", { mode: "string" }),
    // 終了日時（任意）。開始日時と同じ日の終了時刻として入力する（開始より前の時刻なら翌日扱い）
    endDate: timestamp("end_date", { withTimezone: true }),
    location: text("location"),
    description: text("description"),
    isOpen: boolean("is_open").notNull().default(true),
    // 参加費（円）。nullなら参加費なしのイベント
    feeAmount: integer("fee_amount"),
    // 回答締切（任意）。過ぎると自動的に回答を受け付けない（実際の受付判定は isEventOpen() を使う）
    responseDeadline: timestamp("response_deadline", { withTimezone: true }),
    // 連携先のGoogleカレンダー上の予定ID（カレンダー連携が有効な場合のみ）
    googleCalendarEventId: text("google_calendar_event_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("events_type_idx").on(table.type)]
);

export const responses = pgTable(
  "responses",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    status: responseStatusEnum("status").notNull(),
    // 複数日の予定で片日だけ参加する場合の参加日（"YYYY-MM-DD" のカンマ区切り）。null は全日参加
    attendDays: text("attend_days"),
    // よさこい祭りでの役割（src/lib/roles.ts の値）。その他を選んだ場合は role_other に記入内容。参加以外・未選択は null
    role: text("role"),
    roleOther: text("role_other"),
    // 回答に添えるひとことメモ（例: 「30分遅れます」「途中で抜けます」）
    note: text("note"),
    // 管理者が本人の代わりに入力した場合、その管理者のID（本人が回答し直すとnullに戻る）
    proxyBy: text("proxy_by").references(() => members.id, { onDelete: "set null" }),
    respondedAt: timestamp("responded_at", { withTimezone: true }).notNull().defaultNow(),
    // イベント参加費の支払い状況（events.feeAmountが設定されている場合のみ意味を持つ）
    feePaid: boolean("fee_paid").notNull().default(false),
    feePaidAt: timestamp("fee_paid_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("event_member_unique").on(table.eventId, table.memberId),
    index("responses_member_idx").on(table.memberId),
  ]
);

// 出欠の回答の変更履歴（「直前の変更」を管理者が見落とさないようにするため）
export const responseChanges = pgTable(
  "response_changes",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    // 変更前の回答（初めての回答ならnull）
    fromStatus: responseStatusEnum("from_status"),
    toStatus: responseStatusEnum("to_status").notNull(),
    // 変更した人（本人、または代理入力した管理者）
    changedBy: text("changed_by").references(() => members.id, { onDelete: "set null" }),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("response_changes_event_idx").on(table.eventId, table.changedAt)]
);

// 予定ごとのコメント（コメント機能は廃止。過去のデータを消さないためテーブルだけ残している）
export const eventComments = pgTable(
  "event_comments",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("event_comments_event_idx").on(table.eventId, table.createdAt)]
);

export const eventPhotos = pgTable(
  "event_photos",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    uploadedBy: text("uploaded_by").references(() => members.id, { onDelete: "set null" }),
    // オブジェクトストレージ（Cloudflare R2など、S3互換API）上のキー。ファイル本体はDBに保存しない
    objectKey: text("object_key").notNull().unique(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("event_photos_event_idx").on(table.eventId)]
);

// ==================== フリ動画（管理者がアップロードし、メンバーが見る） ====================

export const furiVideos = pgTable(
  "furi_videos",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    memo: text("memo"),
    uploadedBy: text("uploaded_by").references(() => members.id, { onDelete: "set null" }),
    // オブジェクトストレージ（Cloudflare R2など）上のキー。動画の本体はDBに保存しない
    objectKey: text("object_key").notNull().unique(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("furi_videos_created_idx").on(table.createdAt)]
);

// ==================== 会費（会計担当が請求を作り、入金をチェックする） ====================
// 金額のやりとり自体はアプリでは行わない。「誰がいくら払うか」と「払い済みか」を記録するだけ。

/** 金額のきまり。役割ごと（役割がない請求は "_"）・区分ごとの金額 { "PERFORMER": { "SB": 8000 }, "_": { ... } } */
export type FeePrices = Record<string, Record<string, number>>;
/** 内訳の1行 */
export type FeeBreakdownLine = { label: string; amount: number; warn?: string };

export const feeCharges = pgTable(
  "fee_charges",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    // ANNUAL（年会費）/ FESTIVAL（お祭り）/ PARTY（飲み会）/ COSTUME（衣装代）
    kind: text("kind").notNull(),
    // お祭り・飲み会の請求で、対象にする予定（参加の人が対象になる）
    eventId: text("event_id").references(() => events.id, { onDelete: "set null" }),
    dueDate: date("due_date", { mode: "string" }),
    // 振込先やPayPayの案内（メンバーにそのまま見える）
    paymentInfo: text("payment_info"),
    prices: jsonb("prices").$type<FeePrices>().notNull(),
    // 2日間以上のお祭りで、片日だけ参加の人に加える（引くときはマイナス）金額
    partialAdjust: integer("partial_adjust").notNull().default(0),
    // 宿泊ありの人に加える金額と、「宿泊する」にあたるアンケートの選択肢
    lodgingAmount: integer("lodging_amount").notNull().default(0),
    lodgingOptionId: text("lodging_option_id").references(() => surveyOptions.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => members.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("fee_charges_created_idx").on(table.createdAt)]
);

// 請求の1件（1人分。お子さんの分は親にまとめる）。退部した人の記録も残すため、メンバーを消すとこの記録も消える点に注意
export const feeItems = pgTable(
  "fee_items",
  {
    id: text("id").primaryKey(),
    chargeId: text("charge_id")
      .notNull()
      .references(() => feeCharges.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    // UNPAID（未払い）/ PAID（支払い済み）/ WAIVED（免除）/ EXCLUDED（対象外）
    status: text("status").notNull().default("UNPAID"),
    // 請求する金額。金額のきまりから計算した値で、会計担当が直したら manualAmount が true になる
    amount: integer("amount").notNull().default(0),
    manualAmount: boolean("manual_amount").notNull().default(false),
    breakdown: jsonb("breakdown").$type<FeeBreakdownLine[]>().notNull(),
    // 会計担当だけが見るメモ
    note: text("note"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    // BANK（銀行）/ PAYPAY / CASH（現金）
    paidMethod: text("paid_method"),
    // メンバーが「払いました」を押した日時（会計担当が確認するか、差し戻すまで入っている）
    reportedAt: timestamp("reported_at", { withTimezone: true }),
    // 会計担当が「確認できませんでした」と差し戻した日時（メンバーがまた押すと消える）
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_item_unique").on(table.chargeId, table.memberId),
    index("fee_items_member_idx").on(table.memberId),
  ]
);

// ==================== お知らせ（管理者から全員へ） ====================

export const notices = pgTable(
  "notices",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    body: text("body"),
    // 写真をまとめて共有したい場合などに、Googleドライブなどの外部共有リンクを貼れるようにする
    externalUrl: text("external_url"),
    // 外部リンクの名前（例: 「夏祭りの写真（Googleドライブ）」）。空ならURLから自動で名前を付ける
    externalUrlLabel: text("external_url_label"),
    eventId: text("event_id").references(() => events.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => members.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notices_created_at_idx").on(table.createdAt)]
);

// お知らせを個別に開いた記録（未読の判定に使う）。
// 未読 = members.last_seen_notices_at より後に作られ、かつここに記録が無いお知らせ（お知らせ一覧を開くとすべて既読になる）
export const noticeReads = pgTable(
  "notice_reads",
  {
    noticeId: text("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("notice_reads_unique").on(table.noticeId, table.memberId)]
);

export const noticeAttachments = pgTable(
  "notice_attachments",
  {
    id: text("id").primaryKey(),
    noticeId: text("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    // ファイル本体をBase64文字列として保存（別のストレージ契約を不要にするため）
    dataBase64: text("data_base64").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notice_attachments_notice_idx").on(table.noticeId)]
);

// ==================== アンケート（メンバー全員、または関連する予定の参加・調整中の人が対象） ====================

export const surveys = pgTable(
  "surveys",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    createdBy: text("created_by").references(() => members.id, { onDelete: "set null" }),
    isOpen: boolean("is_open").notNull().default(true),
    // 回答締切（任意）。実際に回答受付中かどうかは isSurveyOpen()（isOpen && 締切前）で判定する
    closesAt: timestamp("closes_at", { withTimezone: true }),
    // 関連する予定（任意）。選ぶと、その予定に「参加」「調整中」と回答したメンバーだけが対象になり、
    // 回答はその予定の出欠CSVにも列として入る（お祭りの参加費の集金などに使う）
    eventId: text("event_id").references(() => events.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("surveys_created_at_idx").on(table.createdAt), index("surveys_event_idx").on(table.eventId)]
);

export const surveyQuestions = pgTable(
  "survey_questions",
  {
    id: text("id").primaryKey(),
    surveyId: text("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    type: surveyQuestionTypeEnum("type").notNull(),
    questionText: text("question_text").notNull(),
    required: boolean("required").notNull().default(true),
    order: integer("order").notNull().default(0),
    // 条件つきの質問。前にある「1つ選ぶ」質問のこの選択肢（survey_options.id）を選んだ人だけに出す。null なら全員に出す。
    // 質問は必ず一式まるごと作り直すので、外部キーは付けない
    showIfOptionId: text("show_if_option_id"),
  },
  (table) => [index("survey_questions_survey_idx").on(table.surveyId)]
);

export const surveyOptions = pgTable(
  "survey_options",
  {
    id: text("id").primaryKey(),
    questionId: text("question_id")
      .notNull()
      .references(() => surveyQuestions.id, { onDelete: "cascade" }),
    order: integer("order").notNull().default(0),
    label: text("label").notNull(),
  },
  (table) => [index("survey_options_question_idx").on(table.questionId)]
);

export const surveyResponses = pgTable(
  "survey_responses",
  {
    id: text("id").primaryKey(),
    surveyId: text("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("survey_response_unique").on(table.surveyId, table.memberId),
    index("survey_responses_survey_idx").on(table.surveyId),
  ]
);

export const surveyAnswers = pgTable(
  "survey_answers",
  {
    id: text("id").primaryKey(),
    responseId: text("response_id")
      .notNull()
      .references(() => surveyResponses.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => surveyQuestions.id, { onDelete: "cascade" }),
    textAnswer: text("text_answer"),
  },
  (table) => [
    index("survey_answers_response_idx").on(table.responseId),
    index("survey_answers_question_idx").on(table.questionId),
  ]
);

export const surveyAnswerOptions = pgTable(
  "survey_answer_options",
  {
    id: text("id").primaryKey(),
    answerId: text("answer_id")
      .notNull()
      .references(() => surveyAnswers.id, { onDelete: "cascade" }),
    optionId: text("option_id")
      .notNull()
      .references(() => surveyOptions.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("survey_answer_options_answer_idx").on(table.answerId),
    index("survey_answer_options_option_idx").on(table.optionId),
  ]
);

// お祭り当日の「しおり」（当日スケジュール）。1行が1つの予定（点呼・移動・待機・演舞など）。日ごとに持つ。
export const eventScheduleRows = pgTable(
  "event_schedule_rows",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    // 何日目か（"YYYY-MM-DD"）
    dayKey: date("day_key", { mode: "string" }).notNull(),
    sortOrder: integer("sort_order").notNull(),
    // 開始・終了は、資料に書いてある文字のまま持つ（「17:48or17:54」のような未確定の書き方もあるため）
    startText: text("start_text"),
    endText: text("end_text"),
    // 項目（点呼・移動・待機・演舞・休憩など）
    item: text("item").notNull(),
    place: text("place"),
    note: text("note"),
    // 演舞の行か（項目が「演舞」で始まるとき true。次の演舞の計算と強調に使う）
    isPerformance: boolean("is_performance").notNull().default(false),
    // 開始時刻を直したときの、直す前の開始（「変更あり」の表示に使う）
    changedFrom: text("changed_from"),
    // 場所を直したときの、直す前の場所（集合場所の「変更あり」の表示に使う）
    placeChangedFrom: text("place_changed_from"),
    // Googleマップのリンク（空なら場所の名前でマップを検索する）
    mapUrl: text("map_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("event_schedule_rows_event_idx").on(table.eventId, table.dayKey, table.sortOrder)]
);

// 公式の演舞順の表（会場ごとの、時刻とチーム名）。自チームの演舞の前後のチームを出すために使う。日ごとに持つ。
export const eventVenueSlots = pgTable(
  "event_venue_slots",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    // 何日目か（"YYYY-MM-DD"）
    dayKey: date("day_key", { mode: "string" }).notNull(),
    venue: text("venue").notNull(),
    // 会場の並び順（表の左から）
    venueOrder: integer("venue_order").notNull(),
    // 演舞の開始時刻（"10:06"）
    timeText: text("time_text").notNull(),
    // 時刻の順（表の上から）。同じ会場の前後を求めるのに使う
    timeOrder: integer("time_order").notNull(),
    teamName: text("team_name").notNull(),
  },
  (table) => [index("event_venue_slots_event_idx").on(table.eventId, table.dayKey, table.venueOrder, table.timeOrder)]
);

// プッシュ通知を受け取る端末（ブラウザ）ごとの登録。管理者が「この端末で通知を受け取る」を押すと1行できる。
// 端末を替えたり通知をオフにしたりして届かなくなったものは、送るときに自動で消す。
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    // 通知の送り先（ブラウザの会社が用意するURL）と、暗号化の鍵
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    // どの端末か（一覧に「iPhone」などと出すため）
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("push_subscriptions_member_idx").on(table.memberId)]
);
