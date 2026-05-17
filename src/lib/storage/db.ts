import { promises as fs } from "fs";
import path from "path";
import { defaultProfileId, defaultProfiles } from "@/lib/profiles";
import type { Database, Profile } from "@/lib/types";

const dbPath = path.join(process.cwd(), "data", "wearit-db.json");

const emptyDb = (): Database => ({
  profiles: defaultProfiles,
  clothingItems: [],
  outfits: [],
  outfitItems: [],
  recommendations: [],
  feedback: [],
  preferences: [],
  colorPreferences: [],
  classificationCorrections: [],
});

export function createId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function readDb(): Promise<Database> {
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    return migrateDb(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const db = emptyDb();
    await writeDb(db);
    return db;
  }
}

export async function writeDb(db: Database) {
  await fs.mkdir(path.dirname(dbPath), { recursive: true });
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf8");
}

export async function updateDb<T>(mutate: (db: Database) => T | Promise<T>): Promise<T> {
  const db = await readDb();
  const result = await mutate(db);
  await writeDb(db);
  return result;
}

function migrateDb(raw: Partial<Database> & { wardrobeItems?: Database["clothingItems"] }): Database {
  const db = { ...emptyDb(), ...raw };
  const profiles = mergeProfiles(Array.isArray(raw.profiles) ? raw.profiles : []);
  const knownProfileIds = new Set(profiles.map((profile) => profile.id));
  const resolveProfileId = (value: unknown) => {
    const profileId = typeof value === "string" && knownProfileIds.has(value) ? value : defaultProfileId;
    return profileId || defaultProfileId;
  };

  db.profiles = profiles;
  db.clothingItems = (Array.isArray(raw.clothingItems) ? raw.clothingItems : raw.wardrobeItems || []).map((item) => ({
    ...item,
    profileId: resolveProfileId(item.profileId),
  }));
  db.outfits = (raw.outfits || []).map((outfit) => ({ ...outfit, profileId: resolveProfileId(outfit.profileId) }));
  db.recommendations = (raw.recommendations || []).map((recommendation) => ({
    ...recommendation,
    profileId: resolveProfileId(recommendation.profileId),
  }));
  db.feedback = (raw.feedback || []).map((feedback) => ({ ...feedback, profileId: resolveProfileId(feedback.profileId) }));
  db.preferences = (raw.preferences || []).map((preference) => ({ ...preference, profileId: resolveProfileId(preference.profileId) }));
  db.colorPreferences = (raw.colorPreferences || []).map((preference) => ({ ...preference, profileId: resolveProfileId(preference.profileId) }));
  db.classificationCorrections = (raw.classificationCorrections || []).map((log) => ({
    ...log,
    profileId: resolveProfileId(log.profileId),
  }));

  return db;
}

function mergeProfiles(profiles: Profile[]) {
  const rows = [...defaultProfiles, ...profiles];
  const seen = new Set<string>();
  return rows.filter((profile) => {
    if (!profile.id || seen.has(profile.id)) return false;
    seen.add(profile.id);
    return true;
  });
}
