import "server-only";
import { getTableColumns, sql } from "drizzle-orm";
import { members } from "@/db/schema";

/**
 * アプリの中で出す名前。自己紹介を書いた人は「ニックネーム（姓 名）」、まだの人・お子さん・体験者は「姓 名」だけ。
 * 管理者が非表示にした自己紹介のニックネームは使わない。
 *
 * members から読むときに select へ入れて使う（members に別名を付けた問い合わせでは使えない）。
 * CSVの姓・名のように、本名だけが要るところでは members.displayName を使う。
 */
export const nicknameSql = sql<string | null>`(select mi.nickname from member_intros mi where mi.member_id = "members"."id" and not mi.is_hidden)`;

export const shownNameSql = sql<string>`coalesce((select mi.nickname || '（' || "members"."display_name" || '）' from member_intros mi where mi.member_id = "members"."id" and not mi.is_hidden), "members"."display_name")`;

/** members の全部の列に、ニックネーム（nickname）とアプリの中で出す名前（shownName）を足したもの */
export const memberColumns = { ...getTableColumns(members), nickname: nicknameSql, shownName: shownNameSql };
