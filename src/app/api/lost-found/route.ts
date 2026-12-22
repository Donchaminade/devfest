import { NextResponse } from "next/server";
import { fetchServerLostFoundItems } from "@/lib/server-api";
import { sanitizeReturnedLostFoundItem } from "@/lib/lost-found-privacy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Liste publique des objets perdus & trouvés, relayée depuis l'API GDG Lomé.
 * Les objets restitués sont expurgés côté serveur : aucune URL de photo d'origine,
 * ni description, ni note de contact, ni nom de personne ne quitte le serveur.
 */
export async function GET() {
  const items = await fetchServerLostFoundItems();
  return NextResponse.json(
    { ok: true, data: items.map(sanitizeReturnedLostFoundItem) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
