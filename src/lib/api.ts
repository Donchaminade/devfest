import { isLostFoundReturned } from "./lost-found-privacy";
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
  EventCategory,
  EventItem,
  EventRegistrationPayload,
  EventWaitlistPayload,
  GoodieItem,
  LostFoundItem,
  PromoCodeValidationData,
  SiteSettings,
  SpeakerItem,
  SponsorCategoryTier,
  SponsorItem,
  VolunteerCertificateEntry,
  VolunteerEventEntry,
  VolunteerItem,
  VolunteerProfileData,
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

type LooseRecord = Record<string, unknown>;

function asString(value: unknown, fallback = ""): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["1", "true", "yes", "on"].includes(v)) return true;
    if (["0", "false", "no", "off", ""].includes(v)) return false;
  }
  return fallback;
}

function asStringList(value: unknown): string[] {
  let list: unknown = value;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  return Array.isArray(list) ? list.map((x) => asString(x)).filter(Boolean) : [];
}

function asObjectList<T>(value: unknown): T[] {
  let list: unknown = value;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  return Array.isArray(list) ? (list.filter((x) => x && typeof x === "object") as T[]) : [];
}

/**
 * Normalise un événement venant de l'API PHP (camelCase ou snake_case)
 * pour garantir que chaque champ attendu par EventItem est défini.
 */
export function normalizeEvent(input: unknown, idx = 0): EventItem {
  const raw: LooseRecord = input && typeof input === "object" ? (input as LooseRecord) : {};
  const id = asString(raw.id, `evt-${idx + 1}`);
  const date = asString(raw.date ?? raw.event_date ?? raw.eventDate).slice(0, 10);
  const endDateRaw = raw.endDate ?? raw.end_date;
  const capacityRaw = raw.capacity;
  const capacity =
    capacityRaw === null || capacityRaw === undefined || capacityRaw === ""
      ? undefined
      : Number(capacityRaw);
  const registered = Number(raw.registered ?? raw.registeredCount ?? raw.registered_count ?? 0);
  const maxCapRaw = raw.maxCapacity ?? raw.max_capacity;
  const maxCapacity =
    maxCapRaw === null || maxCapRaw === undefined || maxCapRaw === "" || Number(maxCapRaw) <= 0
      ? null
      : Number(maxCapRaw);
  const daysRaw = Number(raw.daysCount ?? raw.days_count ?? 1);
  const daysCount = Number.isFinite(daysRaw) && daysRaw >= 1 ? Math.min(14, Math.floor(daysRaw)) : 1;
  const remRaw = raw.remainingSpots ?? raw.remaining_spots;
  const remainingSpots =
    remRaw !== undefined && remRaw !== null && remRaw !== ""
      ? Math.max(0, Number(remRaw))
      : maxCapacity !== null
      ? Math.max(0, maxCapacity - (Number.isFinite(registered) ? registered : 0))
      : null;
  const isFull =
    raw.isFull !== undefined
      ? Boolean(raw.isFull)
      : maxCapacity !== null && (remainingSpots ?? 0) <= 0;
  const waitlistCount = Number(raw.waitlistCount ?? raw.waitlist_count ?? 0) || 0;
  const mode = asString(raw.registrationMode ?? raw.registration_mode);
  const image = asString(raw.image ?? raw.coverImage ?? raw.cover_image);
  const themes = asStringList(raw.themes ?? raw.themes_json ?? raw.highlights);
  const program = asObjectList<NonNullable<EventItem["program"]>[number]>(
    raw.program ?? raw.program_json ?? raw.agenda
  );
  const speakers = asObjectList<LooseRecord>(raw.speakers).map((sp) => ({
    id: sp.id !== undefined ? asString(sp.id) : undefined,
    eventId: asString(sp.eventId ?? sp.event_id, id),
    name: asString(sp.name),
    role: asString(sp.role),
    company: asString(sp.company),
    topic: asString(sp.topic),
    timeSlot: asString(sp.timeSlot ?? sp.time_slot),
    bio: asString(sp.bio),
    photo: asString(sp.photo),
  }));
  const status = asString(raw.status, "upcoming") === "past" ? "past" : "upcoming";

  const evt: EventItem = {
    id,
    slug: asString(raw.slug, id),
    title: asString(raw.title, "Événement GDG Lomé"),
    subtitle: asString(raw.subtitle) || undefined,
    category: asString(raw.category, "Meetup") as EventCategory,
    date,
    startTime: asString(raw.startTime ?? raw.start_time, "09:00").slice(0, 5),
    endTime: asString(raw.endTime ?? raw.end_time, "16:00").slice(0, 5),
    venue: asString(raw.venue, "Lomé, Togo"),
    address: asString(raw.address) || undefined,
    format: asString(raw.format, "Présentiel"),
    description: asString(raw.description),
    themes,
    capacity: capacity !== undefined && Number.isFinite(capacity) ? capacity : undefined,
    maxCapacity,
    daysCount,
    remainingSpots,
    isFull,
    waitlistCount,
    registered: Number.isFinite(registered) ? registered : 0,
    image,
    featured: asBool(raw.featured, false),
    status,
    registrationMode: mode === "internal" ? "internal" : mode === "external" ? "external" : undefined,
    registrationUrl: asString(raw.registrationUrl ?? raw.registration_url) || undefined,
    registrationLabel: asString(raw.registrationLabel ?? raw.registration_label) || undefined,
    registrationActive: asBool(raw.registrationActive ?? raw.registration_active, status === "upcoming"),
    whatsappMessage: asString(raw.whatsappMessage ?? raw.whatsapp_message) || undefined,
    priceLabel: asString(raw.priceLabel ?? raw.price_label) || undefined,
    recapTags: Array.isArray(raw.recapTags) ? asStringList(raw.recapTags) : undefined,
    program,
    speakers,
  };
  if (endDateRaw) evt.endDate = asString(endDateRaw).slice(0, 10);
  return evt;
}

function normalizeGoodie(input: unknown, idx: number): GoodieItem {
  const raw: LooseRecord = input && typeof input === "object" ? (input as LooseRecord) : {};
  const price = raw.price;
  return {
    ...(raw as unknown as GoodieItem),
    id: asString(raw.id, `gd-${idx + 1}`),
    name: asString(raw.name),
    category: asString(raw.category, "Textile") as GoodieItem["category"],
    description: asString(raw.description),
    price: price === null || price === undefined || price === "" ? null : Number(price),
    priceLabel: asString(raw.priceLabel ?? raw.price_label, "Sur demande"),
    status: asString(raw.status, "Disponible") as GoodieItem["status"],
    sizes: asStringList(raw.sizes ?? raw.sizes_json),
    image: asString(raw.image),
    edition: asString(raw.edition) || undefined,
  };
}

function normalizeArchive(input: unknown): ArchiveEdition {
  const raw: LooseRecord = input && typeof input === "object" ? (input as LooseRecord) : {};
  return {
    ...(raw as unknown as ArchiveEdition),
    year: Number(raw.year ?? 0),
    title: asString(raw.title),
    theme: asString(raw.theme),
    dates: asString(raw.dates),
    venues: asStringList(raw.venues ?? raw.venues_json),
    summary: asString(raw.summary),
    attendees: asString(raw.attendees),
    sessionsCount: Number(raw.sessionsCount ?? raw.sessions_count ?? 0) || 0,
    speakersCount: Number(raw.speakersCount ?? raw.speakers_count ?? 0) || 0,
    coverImage: asString(raw.coverImage ?? raw.cover_image),
    highlights: asStringList(raw.highlights ?? raw.highlights_json),
    days: asObjectList<ArchiveEdition["days"][number]>(raw.days ?? raw.days_json),
    speakers: asObjectList<SpeakerItem>(raw.speakers ?? raw.speakers_json),
    gallery: asObjectList<ArchiveEdition["gallery"][number]>(raw.gallery ?? raw.gallery_json),
    sponsors: asObjectList<ArchiveEdition["sponsors"][number]>(raw.sponsors ?? raw.sponsors_json),
  };
}


export function normalizeSocialUrlClient(
  platform: "linkedin" | "x" | "instagram" | "github",
  raw?: string
): string {
  const val = (raw || "").trim();
  if (!val) return "";
  if (/^(javascript|data|vbscript):/i.test(val)) return "";
  if (/^https?:\/\//i.test(val)) return val;
  if (/^(www\.|linkedin\.com|x\.com|twitter\.com|instagram\.com|github\.com)\//i.test(val)) {
    return "https://" + val.replace(/^\/+/, "");
  }
  const handle = val.replace(/^[@/\s]+/, "");
  if (!handle) return "";
  if (platform === "linkedin") {
    return handle.startsWith("in/") || handle.startsWith("company/")
      ? "https://www.linkedin.com/" + handle
      : "https://www.linkedin.com/in/" + handle;
  }
  if (platform === "x") return "https://x.com/" + handle;
  if (platform === "instagram") return "https://www.instagram.com/" + handle;
  return "https://github.com/" + handle;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
}

function normalizeVolunteer(raw: unknown): VolunteerItem {
  const r: LooseRecord = raw && typeof raw === "object" ? (raw as LooseRecord) : {};
  const socialsObj: LooseRecord =
    r.socials && typeof r.socials === "object" ? (r.socials as LooseRecord) : {};
  const linkedin = normalizeSocialUrlClient(
    "linkedin",
    asString(r.linkedinUrl ?? r.linkedin_url ?? socialsObj.linkedin)
  );
  const x = normalizeSocialUrlClient(
    "x",
    asString(r.xUrl ?? r.x_url ?? socialsObj.x ?? socialsObj.twitter)
  );
  const instagram = normalizeSocialUrlClient(
    "instagram",
    asString(r.instagramUrl ?? r.instagram_url ?? socialsObj.instagram)
  );
  const github = normalizeSocialUrlClient(
    "github",
    asString(r.githubUrl ?? r.github_url ?? socialsObj.github)
  );
  const badge = asString(r.badge, "Bénévole");
  const role = asString(r.role, "Bénévole");
  const roles = asStringArray(r.roles);
  const cellules = asStringArray(r.cellules);
  const isCoreExplicit = r.isCoreTeam ?? r.is_core_team;
  const isCoreTeam =
    isCoreExplicit !== undefined && isCoreExplicit !== null
      ? Boolean(isCoreExplicit)
      : r.memberType === "core_team" ||
        /^(responsable|co-lead|organisateur|lead)$/i.test(badge.trim());

  return {
    id: asString(r.id),
    slug: asString(r.slug),
    name: asString(r.name),
    role,
    roles: roles.length ? roles : role ? [role] : [],
    badge,
    isCoreTeam,
    memberType: isCoreTeam ? "core_team" : "volunteer",
    isExample: Boolean(r.isExample ?? r.is_example),
    photo: asString(r.photo),
    cellule: asString(r.cellule, "Organisation"),
    cellules: cellules.length ? cellules : [asString(r.cellule, "Organisation")],
    eventIds: asStringArray(r.eventIds ?? r.event_ids),
    editions: asStringArray(r.editions),
    bio: asString(r.bio),
    contribution: asString(r.contribution),
    missions: asStringArray(r.missions),
    socials: {
      ...(linkedin ? { linkedin } : {}),
      ...(x ? { x } : {}),
      ...(instagram ? { instagram } : {}),
      ...(github ? { github } : {}),
    },
    linkedinUrl: linkedin || undefined,
    xUrl: x || undefined,
    instagramUrl: instagram || undefined,
    githubUrl: github || undefined,
  };
}

export function buildLocalVolunteerProfile(
  vol: VolunteerItem,
  allEvents: EventItem[] = []
): VolunteerProfileData {
  const norm = normalizeVolunteer(vol);
  const eventsList: VolunteerEventEntry[] = [];
  const seen = new Set<string>();

  for (const eid of norm.eventIds || []) {
    const match = allEvents.find((e) => e.id === eid);
    if (match && !seen.has("ev:" + match.id)) {
      seen.add("ev:" + match.id);
      seen.add("t:" + match.title.toLowerCase());
      eventsList.push({
        id: match.id,
        slug: match.slug,
        title: match.title,
        date: match.date,
        year: (match.date || "").slice(0, 4),
        venue: match.venue,
        role: norm.role,
        cellule: norm.cellule,
        source: "event",
      });
    }
  }

  for (const ed of norm.editions || []) {
    const clean = ed.trim();
    if (!clean) continue;
    const low = clean.toLowerCase();
    if (seen.has("t:" + low)) continue;
    const yearMatch = clean.match(/(20\d{2})/);
    const year = yearMatch ? yearMatch[1] : "";
    const dup = eventsList.some(
      (ev) =>
        ev.title.toLowerCase() === low ||
        (year && ev.year === year && ev.title.toLowerCase().includes("devfest") && low.includes("devfest"))
    );
    if (dup) continue;
    seen.add("t:" + low);
    eventsList.push({
      id: "ed-" + low.replace(/[^a-z0-9]+/g, "-"),
      slug: year ? "/archives/" + year : "",
      title: clean,
      date: year ? year + "-01-01" : "",
      year,
      venue: "Lomé, Togo",
      role: norm.role,
      cellule: norm.cellule,
      source: "edition",
    });
  }

  eventsList.sort((a, b) => (b.date || b.year || "").localeCompare(a.date || a.year || ""));

  return {
    ...norm,
    totalEvents: eventsList.length,
    events: eventsList,
    certificates: [],
    totalCertificates: 0,
  };
}

export async function fetchVolunteerProfile(
  idOrSlug: string,
  fallback?: { volunteer?: VolunteerItem; events?: EventItem[] }
): Promise<VolunteerProfileData | null> {
  if (API_BASE && idOrSlug) {
    try {
      const res = await fetch(
        `${API_BASE}/volunteers/${encodeURIComponent(idOrSlug)}/profile`,
        { cache: "no-store", headers: { Accept: "application/json" } }
      );
      if (res.ok) {
        const json = await res.json();
        const raw = json?.data ?? json;
        if (raw && typeof raw === "object") {
          const base = normalizeVolunteer(raw);
          const events: VolunteerEventEntry[] = Array.isArray(raw.events) ? raw.events : [];
          const certificates: VolunteerCertificateEntry[] = Array.isArray(raw.certificates)
            ? raw.certificates
            : [];
          return {
            ...base,
            totalEvents: typeof raw.totalEvents === "number" ? raw.totalEvents : events.length,
            events,
            certificates,
            totalCertificates:
              typeof raw.totalCertificates === "number" ? raw.totalCertificates : certificates.length,
          };
        }
      }
    } catch {
      // fallback below
    }
  }
  if (fallback?.volunteer) {
    return buildLocalVolunteerProfile(fallback.volunteer, fallback.events || []);
  }
  return null;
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
    boutiqueEnabled:
      raw.boutiqueEnabled === false ||
      (raw.boutiqueEnabled as unknown) === 0 ||
      (raw.boutiqueEnabled as unknown) === "0"
        ? false
        : true,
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
  const [rawSettings, rawEvents, rawArchives, rawGoodies, volunteers, rawSpeakers, rawSponsors, rawCalls] = await Promise.all([
    fetchPublic<Partial<SiteSettings>>("/settings", DEFAULT_SITE_SETTINGS),
    fetchPublic<unknown[]>("/events", SEED_EVENTS),
    fetchPublic<unknown[]>("/archives", SEED_ARCHIVES),
    fetchPublic<unknown[]>("/goodies", SEED_GOODIES),
    fetchPublic<unknown[]>("/volunteers", SEED_VOLUNTEERS),
    fetchPublic<unknown[]>("/speakers", SEED_SPEAKERS),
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

  const events: EventItem[] = Array.isArray(rawEvents) && rawEvents.length > 0
    ? rawEvents.map((e, idx) => normalizeEvent(e, idx))
    : SEED_EVENTS;
  const archives: ArchiveEdition[] = Array.isArray(rawArchives) && rawArchives.length > 0
    ? rawArchives.map((a) => normalizeArchive(a))
    : SEED_ARCHIVES;
  const goodies: GoodieItem[] = Array.isArray(rawGoodies) && rawGoodies.length > 0
    ? rawGoodies.map((g, idx) => normalizeGoodie(g, idx))
    : SEED_GOODIES;
  const speakers: SpeakerItem[] = Array.isArray(rawSpeakers) && rawSpeakers.length > 0
    ? rawSpeakers
        .map((sp) => {
          const r: LooseRecord = sp && typeof sp === "object" ? (sp as LooseRecord) : {};
          return {
            id: r.id !== undefined ? asString(r.id) : undefined,
            eventId: asString(r.eventId ?? r.event_id),
            name: asString(r.name),
            role: asString(r.role),
            company: asString(r.company),
            topic: asString(r.topic),
            timeSlot: asString(r.timeSlot ?? r.time_slot),
            bio: asString(r.bio),
            photo: asString(r.photo),
          };
        })
        .filter((sp) => sp.name !== "")
    : SEED_SPEAKERS;

  return {
    settings: normalizeSettings(rawSettings),
    events,
    archives,
    goodies,
    volunteers: Array.isArray(volunteers) && volunteers.length > 0 ? volunteers.map((v) => normalizeVolunteer(v)) : SEED_VOLUNTEERS,
    speakers,
    sponsors,
    calls,
    source: "api",
  };
}

export interface EventRegistrationResult {
  ok: boolean;
  full?: boolean;
  reference: string;
  ticketCode?: string;
  ticketPdfUrl?: string;
  remaining?: number | null;
  message?: string;
  via: "api" | "local";
}

export async function submitEventRegistration(
  eventId: string,
  payload: EventRegistrationPayload
): Promise<EventRegistrationResult> {
  const reference = `GDG-${Date.now().toString(36).toUpperCase()}`;
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/events/${encodeURIComponent(eventId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409 && json?.full) {
        return {
          ok: false,
          full: true,
          reference: "",
          remaining: 0,
          message: json?.message || "Complet — Places terminées",
          via: "api",
        };
      }
      if (res.ok) {
        const d = json?.data || {};
        const ticketCode = d.ticketCode || d.reference || reference;
        const ticketPdfUrl =
          d.ticketPdfUrl ||
          (ticketCode ? `${API_BASE}/tickets/${encodeURIComponent(ticketCode)}/pdf` : undefined);
        return {
          ok: true,
          reference: d.reference || ticketCode,
          ticketCode,
          ticketPdfUrl,
          remaining: d.remaining ?? null,
          via: "api",
        };
      }
      if (res.status >= 400 && res.status < 500) {
        return {
          ok: false,
          reference: "",
          message: json?.error || json?.message || "Impossible de valider l'inscription.",
          via: "api",
        };
      }
    } catch {
      // Fallback to local storage below when API is unreachable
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
  return { ok: true, reference, ticketCode: reference, via: "local" };
}

export async function submitEventWaitlist(
  eventId: string,
  payload: EventWaitlistPayload
): Promise<{ ok: boolean; message?: string }> {
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/events/${encodeURIComponent(eventId)}/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        return {
          ok: true,
          message:
            json?.data?.message ||
            "Vous êtes inscrit(e) sur la liste d'attente. Nous vous préviendrons dès qu'une place se libère.",
        };
      }
      return {
        ok: false,
        message: json?.error || json?.message || "Impossible d'enregistrer votre demande.",
      };
    } catch {
      return { ok: false, message: "Connexion au serveur indisponible. Réessayez dans un instant." };
    }
  }
  return {
    ok: true,
    message: "Vous êtes inscrit(e) sur la liste d'attente.",
  };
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

export async function subscribeToNewsletter(payload: {
  email: string;
  name?: string;
}): Promise<{
  ok: boolean;
  alreadySubscribed?: boolean;
  message: string;
}> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanName = (payload.name || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      message: "Veuillez saisir une adresse email valide.",
    };
  }
  if (!API_BASE) {
    return {
      ok: true,
      alreadySubscribed: false,
      message: "Merci ! Vous êtes inscrit(e) à la newsletter GDG Lomé.",
    };
  }
  try {
    const res = await fetch(API_BASE + "/newsletter/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: cleanEmail,
        name: cleanName || undefined,
        source: "website",
      }),
    });
    const json = await res.json().catch(() => null);
    const data = json?.data ?? json;
    if (res.ok && data?.subscribed) {
      return {
        ok: true,
        alreadySubscribed: Boolean(data.alreadySubscribed),
        message:
          data.message ||
          (data.alreadySubscribed
            ? "Vous êtes déjà inscrit(e) à notre newsletter."
            : "Merci ! Vous êtes inscrit(e) à la newsletter GDG Lomé."),
      };
    }
    return {
      ok: false,
      message:
        json?.error ||
        "Impossible de finaliser l'inscription pour le moment. Réessayez dans un instant.",
    };
  } catch {
    return {
      ok: false,
      message: "Connexion interrompue. Vérifiez votre réseau et réessayez.",
    };
  }
}

export function resolvePublicMediaUrl(url: string): string {
  const trimmed = String(url || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("data:")) return trimmed;
  if (trimmed.startsWith("/uploads/") && API_BASE) {
    return `${API_BASE}${trimmed}`;
  }
  return trimmed;
}

export async function fetchLostFoundItems(): Promise<LostFoundItem[]> {
  try {
    // Relais même origine : les objets restitués y sont expurgés côté serveur
    // (photos d'origine, description, contact et nom remplacés ou retirés).
    const res = await fetch(`/api/lost-found`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = await res.json();
    const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    return rows.map((raw: LooseRecord, idx: number): LostFoundItem => {
      const imgs = asStringList(raw.images ?? raw.images_json).map(resolvePublicMediaUrl).filter(Boolean);
      return {
        id: Number(raw.id ?? idx + 1),
        type: asString(raw.type) === "found" ? "found" : "lost",
        eventSlug: raw.eventSlug ?? raw.event_slug ? asString(raw.eventSlug ?? raw.event_slug) : null,
        eventTitle: asString(raw.eventTitle ?? raw.event_title, "Événement GDG Lomé"),
        personName: raw.personName ?? raw.person_name ? asString(raw.personName ?? raw.person_name) : null,
        itemTitle: asString(raw.itemTitle ?? raw.item_title, "Objet"),
        description: raw.description ? asString(raw.description) : null,
        locationHint: raw.locationHint ?? raw.location_hint ? asString(raw.locationHint ?? raw.location_hint) : null,
        images: imgs,
        status: isLostFoundReturned(raw.status) ? "resolved" : "open",
        contactNote: raw.contactNote ?? raw.contact_note ? asString(raw.contactNote ?? raw.contact_note) : null,
        notifiedCount: Number(raw.notifiedCount ?? raw.notified_count ?? 0),
        createdAt: asString(raw.createdAt ?? raw.created_at),
        updatedAt: asString(raw.updatedAt ?? raw.updated_at),
        returnedAt: raw.returnedAt ?? raw.returned_at ? asString(raw.returnedAt ?? raw.returned_at) : null,
      };
    });
  } catch {
    return [];
  }
}

export interface PublicLostFoundPayload {
  type: "lost" | "found";
  eventSlug?: string;
  eventTitle: string;
  itemTitle: string;
  description?: string;
  locationHint?: string;
  images?: string[];
  reporterName: string;
  reporterEmail: string;
  reporterPhone?: string;
}

export async function uploadPublicLostFoundImage(
  file: File
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!API_BASE) {
    return { ok: false, error: "Service d'envoi d'image indisponible." };
  }
  try {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${API_BASE}/lost-found/upload`, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: fd,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.data?.url) {
      return { ok: false, error: json?.error || "Impossible d'envoyer cette image." };
    }
    return { ok: true, url: String(json.data.url) };
  } catch {
    return { ok: false, error: "Erreur réseau lors de l'envoi de l'image." };
  }
}

export async function submitPublicLostFound(
  payload: PublicLostFoundPayload
): Promise<{ ok: true; id: number; message: string } | { ok: false; error: string }> {
  if (!API_BASE) {
    return { ok: false, error: "Service de déclaration indisponible." };
  }
  try {
    const res = await fetch(`${API_BASE}/lost-found`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: json?.error || "Impossible d'enregistrer votre déclaration." };
    }
    return {
      ok: true,
      id: Number(json?.data?.id ?? 0),
      message:
        json?.data?.message ||
        "Votre déclaration a bien été envoyée pour vérification par l'équipe GDG Lomé.",
    };
  } catch {
    return { ok: false, error: "Erreur réseau lors de l'envoi de la déclaration." };
  }
}

export async function validatePromoCode(
  code: string,
  subtotalFcfa: number
): Promise<{ ok: true; data: PromoCodeValidationData } | { ok: false; error: string }> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: "Veuillez saisir un code promo." };
  }
  if (!API_BASE) {
    return { ok: false, error: "Code promo introuvable." };
  }
  try {
    const res = await fetch(`${API_BASE}/promo-codes/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ code: cleanCode, subtotalFcfa }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.data) {
      return { ok: false, error: json?.error || "Code promo invalide." };
    }
    return { ok: true, data: json.data as PromoCodeValidationData };
  } catch {
    return { ok: false, error: "Impossible de vérifier le code promo pour le moment." };
  }
}

export async function redeemPromoCode(
  code: string,
  subtotalFcfa: number
): Promise<{ ok: true; data: PromoCodeValidationData } | { ok: false; error: string }> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: "Veuillez saisir un code promo." };
  }
  if (!API_BASE) {
    return { ok: false, error: "Code promo introuvable." };
  }
  try {
    const res = await fetch(`${API_BASE}/promo-codes/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ code: cleanCode, subtotalFcfa }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.data) {
      return { ok: false, error: json?.error || "Ce code promo n'est plus utilisable." };
    }
    return { ok: true, data: json.data as PromoCodeValidationData };
  } catch {
    return { ok: false, error: "Impossible de valider l'utilisation du code promo." };
  }
}

export interface CreateGoodieOrderPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNote?: string;
  promoCode?: string;
  items: {
    goodieId?: string;
    name: string;
    variant?: string;
    qty: number;
    unitPriceFcfa: number;
  }[];
}

export interface CreatedGoodieOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNote?: string | null;
  subtotalFcfa: number;
  promoCode?: string | null;
  discountFcfa: number;
  totalFcfa: number;
  paymentStatus: "pending" | "paid" | "cancelled";
  deliveryStatus: "pending" | "delivered";
  createdAt: string;
}

export async function createGoodieOrder(
  payload: CreateGoodieOrderPayload
): Promise<
  | { ok: true; data: { order: CreatedGoodieOrder; emailSent: boolean } }
  | { ok: false; error: string }
> {
  if (!API_BASE) {
    return { ok: false, error: "API de commande non configurée." };
  }
  try {
    const res = await fetch(API_BASE + "/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.data?.order) {
      return { ok: false, error: json?.error || "Impossible d'enregistrer la commande." };
    }
    return {
      ok: true,
      data: {
        order: json.data.order as CreatedGoodieOrder,
        emailSent: Boolean(json.data.emailSent),
      },
    };
  } catch {
    return { ok: false, error: "Connexion au serveur impossible pour le moment." };
  }
}
