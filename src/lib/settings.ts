import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { db, must } from "./supabase/server";

export type TeamSettings = {
  /** Short name used in email subjects and the header, e.g. "AGOS". */
  shortName: string;
  projectTitle: string;
  teamName: string;
  /** Optional budget cap in centavos (0 = none). */
  budget: number;
};

const DEFAULTS: TeamSettings = {
  shortName: "Thesis",
  projectTitle: "Our thesis project",
  teamName: "Our team",
  budget: 0,
};

export const getSettings = cache(async (): Promise<TeamSettings> => {
  await connection();
  const rows = must(await db().from("settings").select("key, value"), "loading settings") as {
    key: string;
    value: string;
  }[];
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    shortName: map.get("shortName") || DEFAULTS.shortName,
    projectTitle: map.get("projectTitle") || DEFAULTS.projectTitle,
    teamName: map.get("teamName") || DEFAULTS.teamName,
    budget: Number(map.get("budget") || 0) || 0,
  };
});

export async function saveSettings(values: Partial<TeamSettings>) {
  const rows = Object.entries(values)
    .filter(([, v]) => v !== undefined)
    .map(([key, value]) => ({ key, value: String(value) }));
  if (rows.length) must(await db().from("settings").upsert(rows, { onConflict: "key" }), "saving settings");
}

export function brandName(s: TeamSettings): string {
  return s.shortName.toLowerCase() === "thesis" ? "Thesis Tracker" : `${s.shortName} Thesis Tracker`;
}
