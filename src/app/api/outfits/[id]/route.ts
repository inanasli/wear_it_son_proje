import { getProfileIdFromRequest, jsonError } from "@/lib/api";
import { readDb, updateDb } from "@/lib/storage/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const { id } = await params;
  const profileId = getProfileIdFromRequest(request);
  const db = await readDb();
  const outfit = db.outfits.find((row) => row.id === id && row.profileId === profileId);
  if (!outfit) return jsonError("Outfit not found", 404);
  const items = db.outfitItems
    .filter((row) => row.outfitId === id)
    .map((row) => ({ ...row, clothing: db.clothingItems.find((item) => item.id === row.clothingItemId && item.profileId === profileId) }));
  return Response.json({ ...outfit, items });
}

export async function DELETE(request: Request, { params }: Params) {
  const { id } = await params;
  const profileId = getProfileIdFromRequest(request);
  await updateDb((db) => {
    db.outfits = db.outfits.filter((outfit) => outfit.id !== id || outfit.profileId !== profileId);
    db.outfitItems = db.outfitItems.filter((item) => item.outfitId !== id);
    db.recommendations = db.recommendations.filter((rec) => rec.outfitId !== id);
  });
  return Response.json({ ok: true });
}
