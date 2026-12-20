import {
  DEFAULT_CALL_CONFIGS,
  DEFAULT_SITE_SETTINGS,
  SEED_ARCHIVES,
  SEED_EVENTS,
  SEED_GOODIES,
  SEED_SPEAKERS,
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

export async function loadPublicSiteData(): Promise<{
  settings: SiteSettings;
  events: EventItem[];
  archives: ArchiveEdition[];
  goodies: GoodieItem[];
  volunteers: VolunteerItem[];
  speakers: SpeakerItem[];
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
      calls: DEFAULT_CALL_CONFIGS,
      source: "seed",
    };
  }
  const [settings, events, archives, goodies, volunteers, speakers, calls] = await Promise.all([
    fetchPublic<SiteSettings>("/settings", DEFAULT_SITE_SETTINGS),
    fetchPublic<EventItem[]>("/events", SEED_EVENTS),
    fetchPublic<ArchiveEdition[]>("/archives", SEED_ARCHIVES),
    fetchPublic<GoodieItem[]>("/goodies", SEED_GOODIES),
    fetchPublic<VolunteerItem[]>("/volunteers", SEED_VOLUNTEERS),
    fetchPublic<SpeakerItem[]>("/speakers", SEED_SPEAKERS),
    fetchPublic<CallConfig[]>("/calls", DEFAULT_CALL_CONFIGS),
  ]);
  return { settings, events, archives, goodies, volunteers, speakers, calls, source: "api" };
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
): Promise<{ ok: boolean; reference: string; via: "api" | "local" }> {
  const reference = `APP-${Date.now().toString(36).toUpperCase()}`;
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/applications`, {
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
