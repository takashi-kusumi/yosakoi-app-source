-- デモ用のデータベースを、アプリの最新の内容に合わせる（列・表を足すだけ。消すものはない。何度流しても同じ結果になる）。
-- scripts/demo/update.mjs（すでにあるデモ用のデータベース）と、scripts/demo/seed.mjs（空のデータベース）が使う。
-- 列・表の形は src/db/schema.ts と同じにする。
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS planned_role text;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS is_approved boolean DEFAULT true NOT NULL;
ALTER TABLE public.survey_questions ADD COLUMN IF NOT EXISTS show_if_option_id text;
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id text PRIMARY KEY NOT NULL,
  member_id text NOT NULL CONSTRAINT push_subscriptions_member_id_members_id_fk REFERENCES public.members(id) ON DELETE CASCADE,
  endpoint text NOT NULL CONSTRAINT push_subscriptions_endpoint_unique UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS push_subscriptions_member_idx ON public.push_subscriptions USING btree (member_id);

-- 架空のメンバーの「年度の主な役割」（まだ入っていない人だけ）。これが無いと、ログインしたときに役割の質問が出る
UPDATE public.members SET planned_role = CASE id
  WHEN 'a2' THEN 'SUPPORT' WHEN 'm4' THEN 'FLAG' WHEN 'm6' THEN 'FLAG' WHEN 'm9' THEN 'PHOTO'
  WHEN 'm12' THEN 'SINGER_MC' WHEN 'm14' THEN 'FLAG' WHEN 'm18' THEN 'SUPPORT' WHEN 'm21' THEN 'PHOTO'
  ELSE 'DANCER' END
WHERE planned_role IS NULL AND NOT is_guest AND google_email = id || '@example.com';
