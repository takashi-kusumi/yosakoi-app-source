// いま動かしている団体の設定を返す。
// どの団体かは、環境変数 NEXT_PUBLIC_ORG_ID で決める（ビルドのときに決まる）。未設定のときは、ソフトバンクよさこい部。
// サーバー・クライアントどちらからも読み込める。
import type { OrgConfig } from "./types";
import { yosakoi } from "./yosakoi";
import { sample } from "./sample";
import { demo } from "./demo";

const ORGS: Record<string, OrgConfig> = { yosakoi, sample, demo };

function pick(): OrgConfig {
  const id = process.env.NEXT_PUBLIC_ORG_ID?.trim() || "yosakoi";
  const org = ORGS[id];
  if (!org) {
    throw new Error(`NEXT_PUBLIC_ORG_ID「${id}」の設定がありません（src/orgs/index.ts の一覧にあるのは: ${Object.keys(ORGS).join(", ")}）`);
  }
  // 設定のまちがいを、起動のときに見つける
  if (org.features.address && !org.features.birthDateGender) {
    throw new Error("設定のまちがい: 住まい・勤務地（address）は、生年月日・性別（birthDateGender）がオンのときだけオンにできます");
  }
  if (org.features.passIssuer && !org.features.csvEmail) {
    throw new Error("設定のまちがい: 入館証発行担当（passIssuer）は、メールアドレスの列（csvEmail）がオンのときだけオンにできます");
  }
  return org;
}

export const org: OrgConfig = pick();
export const features = org.features;
export type { OrgConfig, OrgFeatures } from "./types";
