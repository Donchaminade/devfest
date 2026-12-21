import { NextResponse } from "next/server";
import { getServerApiBase } from "@/lib/server-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Relais du formulaire public /contact vers l'API GDG Lomé (POST /contact).
 * L'adresse IP du visiteur est transmise pour que la limitation anti-spam s'applique par visiteur.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }
  const h = request.headers;
  const forwardedFor = h.get("x-forwarded-for") || h.get("x-real-ip") || "";
  const userAgent = h.get("user-agent") || "";
  try {
    const res = await fetch(getServerApiBase() + "/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(userAgent ? { "User-Agent": userAgent } : {}),
        ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
      },
      body: JSON.stringify({ ...(body as Record<string, unknown>), website: undefined, company_website: undefined }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const json = await res.json().catch(() => null);
    if (!json) {
      return NextResponse.json(
        { ok: false, error: "Le service de contact est momentanément indisponible. Réessayez dans un instant." },
        { status: 502 }
      );
    }
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Le service de contact est momentanément indisponible. Réessayez dans un instant." },
      { status: 502 }
    );
  }
}
