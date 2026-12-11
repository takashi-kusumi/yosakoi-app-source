import "server-only";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { furiVideos } from "@/db/schema";

export type FuriVideo = typeof furiVideos.$inferSelect;

/** 新しい順のフリ動画 */
export async function listFuriVideos(): Promise<FuriVideo[]> {
  return db.select().from(furiVideos).orderBy(desc(furiVideos.createdAt));
}

/** いちばん新しいフリ動画（ホームのカード用） */
export async function getLatestFuriVideo(): Promise<FuriVideo | null> {
  const [row] = await db.select().from(furiVideos).orderBy(desc(furiVideos.createdAt)).limit(1);
  return row ?? null;
}
