import type { Profile } from "@/lib/types";

export const activeProfileStorageKey = "wearit.activeProfileId";
export const defaultProfileId = "profile-tugba";

export const defaultProfiles: Profile[] = [
  {
    id: defaultProfileId,
    name: "Tuğba",
    avatar: "T",
    createdAt: "2026-05-16T00:00:00.000Z",
  },
  {
    id: "profile-asli",
    name: "Aslı",
    avatar: "A",
    createdAt: "2026-05-16T00:00:00.000Z",
  },
  {
    id: "profile-demo",
    name: "Demo User",
    avatar: "D",
    createdAt: "2026-05-16T00:00:00.000Z",
  },
];

export function normalizeProfileName(value: unknown) {
  return String(value || "").trim().slice(0, 48);
}
