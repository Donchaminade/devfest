import { NextResponse } from "next/server";
import { getServerApiBase } from "@/lib/server-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function safeDecode(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Relais anonyme des pages vues du site public vers l'API GDG Lomé.
 * La géolocalisation provient des en-têtes gratuits ajoutés par Vercel ;
 * aucune adresse IP n'est stockée côté API (condensat quotidien uniquement).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { path?: unknown; referrer?: unknown };
    const h = request.headers;
    const userAgent = h.get("user-agent") || "";
    const forwardedFor = h.get("x-forwarded-for") || h.get("x-real-ip") || "";
    const relaySecret = (process.env.ANALYTICS_RELAY_SECRET || "").trim();

    const payload = {
      path: typeof body.path === "string" ? body.path : "/",
      referrer: typeof body.referrer === "string" ? body.referrer : "",
      country: h.get("x-vercel-ip-country"),
      region: safeDecode(h.get("x-vercel-ip-country-region")),
      city: safeDecode(h.get("x-vercel-ip-city")),
      userAgent,
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      await fetch(getServerApiBase() + "/analytics/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(userAgent ? { "User-Agent": userAgent } : {}),
          ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
          ...(relaySecret ? { "X-Analytics-Relay-Secret": relaySecret } : {}),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
        cache: "no-store",
      });
    } catch {
      // Silencieux : la mesure d'audience ne doit jamais gêner la navigation.
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Silencieux.
  }
  return new NextResponse(null, { status: 204 });
}
