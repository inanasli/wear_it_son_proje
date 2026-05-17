import { jsonError } from "@/lib/api";
import { normalizeProfileName } from "@/lib/profiles";
import { createId, readDb, updateDb } from "@/lib/storage/db";
import type { Profile } from "@/lib/types";

const avatarFallbacks = ["T", "A", "D", "M", "S", "E", "N"];

export async function GET() {
  const db = await readDb();
  return Response.json(db.profiles);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const name = normalizeProfileName(body.name);
  if (!name) return jsonError("Profile name is required");

  const created = await updateDb((db) => {
    const now = new Date().toISOString();
    const avatar = normalizeProfileName(body.avatar) || name[0]?.toLocaleUpperCase("tr-TR") || avatarFallbacks[0];
    const profile: Profile = {
      id: createId("profile"),
      name,
      avatar: avatar.slice(0, 2),
      createdAt: now,
    };
    db.profiles.push(profile);
    return profile;
  });

  return Response.json(created, { status: 201 });
}
