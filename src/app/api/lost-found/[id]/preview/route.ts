import { NextResponse } from "next/server";
import sharp from "sharp";
import { fetchServerLostFoundById, getServerApiBase } from "@/lib/server-api";
import { isLostFoundReturned } from "@/lib/lost-found-privacy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function imageResponse(body: Uint8Array, type = "image/jpeg") {
  return new NextResponse(body as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/** Aperçu neutre (dégradé gris uni) si aucune source floutée n'est disponible. */
async function neutralPreview(): Promise<Uint8Array> {
  const buf = await sharp({
    create: { width: 640, height: 480, channels: 3, background: { r: 203, g: 209, b: 217 } },
  })
    .jpeg({ quality: 70 })
    .toBuffer();
  return new Uint8Array(buf);
}

function absoluteSourceUrl(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/uploads/")) return getServerApiBase() + trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const apiHost = new URL(getServerApiBase()).host;
      return u.host === apiHost ? trimmed : null;
    } catch {
      return null;
    }
  }
  return null;
}

async function blurLocally(input: Buffer): Promise<Uint8Array> {
  const base = sharp(input, { failOn: "none" }).rotate().resize(640, 480, { fit: "cover" });
  const pixelated = await base.clone().resize(14, 11, { fit: "fill" }).blur(1.2).png().toBuffer();
  const output = await sharp(pixelated)
    .resize(640, 480, { fit: "fill", kernel: "cubic" })
    .blur(14)
    .modulate({ saturation: 0.85 })
    .jpeg({ quality: 70 })
    .toBuffer();
  return new Uint8Array(output);
}

/**
 * Aperçu fortement flouté de la photo principale d'un objet RESTITUÉ.
 * Source privilégiée : l'aperçu déjà flouté généré par l'API GDG Lomé
 * (/lost-found/{id}/preview). Repli : floutage local avec sharp si la photo
 * d'origine est encore lisible côté serveur. La photo d'origine n'est jamais
 * transmise au navigateur.
 */
export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId) || numericId <= 0) {
    return new NextResponse(null, { status: 404 });
  }
  const item = await fetchServerLostFoundById(numericId);
  if (!item || !isLostFoundReturned(item.status)) {
    return new NextResponse(null, { status: 404 });
  }

  // 1) Aperçu flouté fourni par l'API
  try {
    const res = await fetch(getServerApiBase() + "/lost-found/" + numericId + "/preview", {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const type = res.headers.get("content-type") || "";
    if (res.ok && type.startsWith("image/")) {
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength > 0) return imageResponse(buf, type.split(";")[0]);
    }
  } catch {
    // repli ci-dessous
  }

  // 2) Repli : photo d'origine encore accessible côté serveur -> floutage local
  const first = item.images[0] || "";
  if (first && !first.includes("/preview")) {
    const source = absoluteSourceUrl(first);
    if (source) {
      try {
        const res = await fetch(source, { cache: "no-store", signal: AbortSignal.timeout(15000) });
        if (res.ok) {
          const input = Buffer.from(await res.arrayBuffer());
          return imageResponse(await blurLocally(input));
        }
      } catch {
        // repli neutre
      }
    }
  }

  return imageResponse(await neutralPreview());
}
