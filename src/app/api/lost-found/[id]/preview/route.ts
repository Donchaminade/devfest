import { NextResponse } from "next/server";
import sharp from "sharp";
import { fetchServerLostFoundById, getServerApiBase } from "@/lib/server-api";
import { isLostFoundReturned } from "@/lib/lost-found-privacy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function absoluteSourceUrl(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/uploads/")) return getServerApiBase() + trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const apiHost = new URL(getServerApiBase()).host;
      // On ne relaie que les photos hébergées par l'API GDG Lomé.
      return u.host === apiHost ? trimmed : null;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Aperçu fortement flouté de la photo principale d'un objet RESTITUÉ.
 * Le floutage est appliqué côté serveur (pixelisation + flou gaussien) : la photo
 * d'origine n'est jamais transmise au navigateur. Réservé aux objets restitués.
 */
export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId) || numericId <= 0) {
    return new NextResponse(null, { status: 404 });
  }
  const item = await fetchServerLostFoundById(numericId);
  if (!item || !isLostFoundReturned(item.status) || item.images.length === 0) {
    return new NextResponse(null, { status: 404 });
  }
  const source = absoluteSourceUrl(item.images[0]);
  if (!source) return new NextResponse(null, { status: 404 });

  try {
    const res = await fetch(source, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!res.ok) return new NextResponse(null, { status: 404 });
    const input = Buffer.from(await res.arrayBuffer());

    const base = sharp(input, { failOn: "none" }).rotate().resize(640, 480, { fit: "cover" });
    // Pixelisation très forte (réduction à 14 px de large puis agrandissement),
    // puis flou gaussien : visages, noms et numéros deviennent illisibles.
    const pixelated = await base.clone().resize(14, 11, { fit: "fill" }).blur(1.2).png().toBuffer();
    const output = await sharp(pixelated)
      .resize(640, 480, { fit: "fill", kernel: "cubic" })
      .blur(14)
      .modulate({ saturation: 0.85 })
      .jpeg({ quality: 70 })
      .toBuffer();

    return new NextResponse(new Uint8Array(output), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=300, s-maxage=300",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
