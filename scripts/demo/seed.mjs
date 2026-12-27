// デモ用のダミーデータを、「空の」データベースに入れる（画面写真・動画を撮るためのもの）。
//
// 使い方（デモ用のデータベースの接続情報を、このターミナルの中だけで設定する。チャットや文書には書かない）:
//   export DATABASE_URL='postgresql://…デモ用…'
//   DEMO_SEED=yes node scripts/demo/seed.mjs
//
// 守るための決まり:
// - すでにメンバーが入っているデータベースには、何もしない（消したり、上書きしたりしない）。
//   本番のデータベースには必ずメンバーがいるので、まちがえてつないでも、何も起きない。
// - DEMO_SEED=yes と書かないと動かない。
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
if (process.env.DEMO_SEED !== "yes") stop("まちがい防止のため、DEMO_SEED=yes を付けて実行してください。");

let host = "";
try {
  host = new URL(url).hostname;
} catch {
  stop("DATABASE_URL の形が正しくありません。postgresql:// で始まる文字列を入れてください。");
}
console.log("つなぐ先:", host);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const { rows } = await client.query("select count(*)::int as n from members");
  if (rows[0].n > 0) {
    stop(`このデータベースには、すでにメンバーが ${rows[0].n} 人います。何もせずに終わります。\nダミーデータは、空のデータベース（Neon の「Schema-only」で作ったブランチ）にだけ入れられます。`);
  }
  const sql = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "data.sql"), "utf8");
  await client.query("begin");
  await client.query(sql);
  // data.sql を作ったあとに増えた列の分（update.sql）も入れる
  await client.query(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "update.sql"), "utf8"));
  await client.query("commit");
  const { rows: after } = await client.query("select count(*)::int as n from members");
  console.log(`入れました。メンバー ${after[0].n} 人（お子さん含む）。`);
} catch (e) {
  await client.query("rollback").catch(() => {});
  stop("失敗しました（途中までは入っていません）: " + (e instanceof Error ? e.message : String(e)));
} finally {
  await client.end();
}
