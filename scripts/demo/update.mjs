// すでにあるデモ用のデータベースを、アプリの最新の内容に合わせる（update.sql を流す。列・表を足すだけで、消さない）。
//
// 使い方（接続情報は、このターミナルの中だけで設定する。チャットや文書には書かない）:
//   export DATABASE_URL='postgresql://…デモ用…'
//   node scripts/demo/update.mjs
//
// 守るための決まり: デモ用の架空のメンバー（山本 あかり・佐藤 ひなた）がいるデータベースでなければ、何もせずに終わる。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const stop = (msg) => {
  console.error("\n" + msg + "\n");
  process.exit(1);
};

const url = process.env.DATABASE_URL;
if (!url) stop("DATABASE_URL が設定されていません。デモ用のデータベースの接続情報を、export DATABASE_URL='…' で設定してください。");

const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  const { rows } = await client.query(
    "select count(*)::int as n from members where (id, google_email, display_name) in (('a1', 'a1@example.com', '山本 あかり'), ('m1', 'm1@example.com', '佐藤 ひなた'))"
  );
  if (rows[0].n !== 2) stop("デモ用のデータベースではないようです。何もせずに終わります。");
  await client.query("begin");
  await client.query(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "update.sql"), "utf8"));
  await client.query("commit");
  console.log("デモ用のデータベースを、最新の内容に合わせました。");
} catch (e) {
  await client.query("rollback").catch(() => {});
  stop("失敗しました（途中までは入っていません）: " + (e instanceof Error ? e.message : String(e)));
} finally {
  await client.end().catch(() => {});
}
