import {
  DEFAULT_CALL_CONFIGS,
  DEFAULT_SITE_SETTINGS,
  SEED_ARCHIVES,
  SEED_EVENTS,
  SEED_GOODIES,
  SEED_SPEAKERS,
  SEED_SPONSORS,
  SEED_VOLUNTEERS,
} from "./seed-data";
import type {
  ArchiveEdition,
  CallApplicationPayload,
  CallConfig,
  EventItem,
  EventRegistrationPayload,
  GoodieItem,
  SiteSettings,
  SpeakerItem,
  SponsorCategoryTier,
  SponsorItem,
  VolunteerItem,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

async function fetchPublic<T>(path: string, fallback: T): Promise<T> {
  if (!API_BASE) return fallback;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return fallback;
    const json = await res.json();
    const data = json?.data ?? json;
    if (Array.isArray(data) && data.length > 0) return data as T;
    if (data && typeof data === "object" && !Array.isArray(data)) return data as T;
    return fallback;
  } catch {
    return fallback;
  }
}

function normalizeCallConfig(raw: Record<string, unknown>, fallback?: CallConfig): CallConfig {
  return {
    type: (raw.type as CallConfig["type"]) ?? fallback?.type ?? "partenariat",
    title: String(raw.title ?? fallback?.title ?? ""),
    subtitle: String(raw.subtitle ?? fallback?.subtitle ?? ""),
    description: String(raw.description ?? fallback?.description ?? ""),
    active:
      typeof raw.active === "boolean"
        ? raw.active
        : typeof raw.active === "number"
        ? raw.active !== 0
        : typeof raw.enabled === "boolean"
        ? raw.enabled
        : fallback?.active ?? true,
    startsAt: String(raw.startsAt ?? raw.starts_at ?? fallback?.startsAt ?? ""),
    endsAt: String(raw.endsAt ?? raw.ends_at ?? fallback?.endsAt ?? ""),
    closedNotice: String(raw.closedNotice ?? raw.closed_notice ?? fallback?.closedNotice ?? ""),
    accentColor: String(raw.accentColor ?? raw.accent_color ?? fallback?.accentColor ?? "#4285F4"),
  };
}

function normalizeSettings(raw: Partial<SiteSettings>): SiteSettings {
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...raw,
    registrationActive:
      typeof raw.registrationActive === "boolean"
        ? raw.registrationActive
        : DEFAULT_SITE_SETTINGS.registrationActive,
    sponsorDeckEnabled:
      typeof raw.sponsorDeckEnabled === "boolean"
        ? raw.sponsorDeckEnabled
        : DEFAULT_SITE_SETTINGS.sponsorDeckEnabled,
    homeCtas:
      Array.isArray(raw.homeCtas) && raw.homeCtas.length > 0
        ? raw.homeCtas
        : DEFAULT_SITE_SETTINGS.homeCtas,
    sponsorTiers:
      Array.isArray(raw.sponsorTiers) && raw.sponsorTiers.length > 0
        ? raw.sponsorTiers
        : DEFAULT_SITE_SETTINGS.sponsorTiers,
  };
}


function normalizeSponsor(raw: Record<string, unknown>, idx: number): SponsorItem {
  const eventIdsRaw = raw.eventIds ?? raw.event_ids ?? [];
  const eventIds = Array.isArray(eventIdsRaw)
    ? eventIdsRaw.map((x) => String(x)).filter(Boolean)
    : [];
  return {
    id: String(raw.id ?? `sp-${idx + 1}`),
    name: String(raw.name ?? ""),
    logoUrl: String(raw.logoUrl ?? raw.logo_url ?? raw.logo ?? ""),
    websiteUrl: raw.websiteUrl ? String(raw.websiteUrl) : raw.website_url ? String(raw.website_url) : undefined,
    tier: (String(raw.tier ?? "Partenaire Communautaire") as SponsorCategoryTier),
    eventIds,
    isGlobal:
      typeof raw.isGlobal === "boolean"
        ? raw.isGlobal
        : typeof raw.is_global === "boolean"
        ? raw.is_global
        : Boolean(raw.is_global),
    active:
      typeof raw.active === "boolean"
        ? raw.active
        : typeof raw.active === "number"
        ? raw.active !== 0
        : true,
    displayOrder: Number(raw.displayOrder ?? raw.display_order ?? idx + 1) || idx + 1,
  };
}

export async function loadPublicSiteData(): Promise<{
  settings: SiteSettings;
  events: EventItem[];
  archives: ArchiveEdition[];
  goodies: GoodieItem[];
  volunteers: VolunteerItem[];
  speakers: SpeakerItem[];
  sponsors: SponsorItem[];
  calls: CallConfig[];
  source: "api" | "seed";
}> {
  if (!API_BASE) {
    return {
      settings: DEFAULT_SITE_SETTINGS,
      events: SEED_EVENTS,
      archives: SEED_ARCHIVES,
      goodies: SEED_GOODIES,
      volunteers: SEED_VOLUNTEERS,
      speakers: SEED_SPEAKERS,
      sponsors: SEED_SPONSORS,
      calls: DEFAULT_CALL_CONFIGS,
      source: "seed",
    };
  }
  const [rawSettings, events, archives, goodies, volunteers, speakers, rawSponsors, rawCalls] = await Promise.all([
    fetchPublic<Partial<SiteSettings>>("/settings", DEFAULT_SITE_SETTINGS),
    fetchPublic<EventItem[]>("/events", SEED_EVENTS),
    fetchPublic<ArchiveEdition[]>("/archives", SEED_ARCHIVES),
    fetchPublic<GoodieItem[]>("/goodies", SEED_GOODIES),
    fetchPublic<VolunteerItem[]>("/volunteers", SEED_VOLUNTEERS),
    fetchPublic<SpeakerItem[]>("/speakers", SEED_SPEAKERS),
    fetchPublic<Record<string, unknown>[]>("/sponsors", SEED_SPONSORS as unknown as Record<string, unknown>[]),
    fetchPublic<Record<string, unknown>[]>("/calls", DEFAULT_CALL_CONFIGS as unknown as Record<string, unknown>[]),
  ]);

  const sponsors: SponsorItem[] = Array.isArray(rawSponsors) && rawSponsors.length > 0
    ? rawSponsors.map((s, idx) => normalizeSponsor(s, idx))
    : SEED_SPONSORS;

  const byType = new Map<string, Record<string, unknown>>();
  for (const item of rawCalls) {
    if (item && typeof item.type === "string") {
      byType.set(item.type, item);
    }
  }
  const calls: CallConfig[] = DEFAULT_CALL_CONFIGS.map((def) => {
    const match = byType.get(def.type);
    return match ? normalizeCallConfig(match, def) : def;
  });

  return {
    settings: normalizeSettings(rawSettings),
    events,
    archives,
    goodies,
    volunteers,
    speakers,
    sponsors,
    calls,
    source: "api",
  };
}

export async function submitEventRegistration(
  eventId: string,
  payload: EventRegistrationPayload
): Promise<{ ok: boolean; reference: string; via: "api" | "local" }> {
  const reference = `GDG-${Date.now().toString(36).toUpperCase()}`;
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/events/${encodeURIComponent(eventId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        return { ok: true, reference: json?.data?.reference || reference, via: "api" };
      }
    } catch {
      // Fallback to local storage below
    }
  }
  if (typeof window !== "undefined") {
    try {
      const key = "gdg-lome-event-registrations";
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.unshift({
        id: reference,
        eventId,
        ...payload,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(key, JSON.stringify(prev));
    } catch {
      // ignore quota errors
    }
  }
  return { ok: true, reference, via: "local" };
}

export async function submitCallApplication(
  payload: CallApplicationPayload
): Promise<{ ok: boolean; reference: string; via: "api" | "local"; error?: string }> {
  const reference = `APP-${Date.now().toString(36).toUpperCase()}`;
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        return { ok: true, reference: json?.data?.reference || reference, via: "api" };
      }
      if (res.status >= 400 && res.status < 500) {
        return {
          ok: false,
          reference: "",
          via: "api",
          error:
            json?.error ||
            "Les candidatures pour cet appel sont fermées ou le délai est atteint.",
        };
      }
    } catch {
      // Network error: fall back to local storage below
    }
  }
  if (typeof window !== "undefined") {
    try {
      const key = "gdg-lome-call-applications";
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.unshift({
        id: reference,
        ...payload,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(key, JSON.stringify(prev));
    } catch {
      // ignore quota errors
    }
  }
  return { ok: true, reference, via: "local" };
}
