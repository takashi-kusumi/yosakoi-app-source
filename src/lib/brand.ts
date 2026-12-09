// アプリに表示するチーム名。値は団体ごとの設定（src/orgs/）にある。
// （ホーム画面に追加したときのアイコン名は src/app/manifest.ts が同じ設定から作る）
import { org } from "@/orgs";

export const APP_NAME = org.name;
export const APP_SHORT_NAME = org.shortName;
