// Cycle de vie des éditions GDG Lomé / DevFest.
// Lit GET /editions (API Hostinger) et retombe proprement sur les données
// statiques si l'API n'est pas encore à jour ou indisponible.

import { SEED_ARCHIVES } from "./seed-data";
import type { ArchiveEdition, EventItem, SiteSettings, SpeakerItem } from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

export type EditionStatus = "draft" | "upcoming" | "active" | "archived";

export interface EditionProgramSlot {
  time: string;
  title: string;
  speaker?: string;
  track?: string;
}

export interface EditionProgramDay {
  label: string;
  date: string;
  venue: string;
  hours: string;
  note?: string;
  slots: EditionProgramSlot[];
}

export interface EditionFeedback {
  author: string;
  role?: string;
  quote: string;
}

export interface EditionStats {
  attendees?: string;
  speakersCount?: number;
  sessionsCount?: number;
  partnersCount?: number;
  datesLabel?: string;
  venues?: string[];
  highlights?: string[];
  speakers?: SpeakerItem[];
  sponsors?: { name: string; logo: string; tier?: string }[];
  [key: string]: unknown;
}

export interface Edition {
  id: number;
  year: number;
  slug: string;
  name: string;
  theme: string;
  tagline: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  location: string;
  coverImage: string;
  registrationUrl: string;
  status: EditionStatus;
  effectiveStatus: EditionStatus;
  isEnded: boolean;
  program: { days: EditionProgramDay[]; sessions: EditionProgramSlot[] };
  gallery: { src: string; caption: string }[];
  stats: EditionStats;
  feedback: EditionFeedback[];
  isComingSoon: boolean;
  missingFields: string[];
}

export interface EditionsPayload {
  editions: Edition[];
  currentEdition: Edition | null;
  latestEdition: Edition | null;
  archivedEditions: Edition[];
  source: "api" | "fallback";
}

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, d = "") => (v === null || v === undefined ? d : String(v));

function normalizeGallery(v: unknown): { src: string; caption: string }[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((g) => (typeof g === "string" ? { src: g, caption: "" } : isRec(g) ? { src: str(g.src ?? g.url ?? g.image), caption: str(g.caption ?? g.title) } : { src: "", caption: "" }))
    .filter((g) => g.src !== "");
}

function normalizeProgram(v: unknown): Edition["program"] {
  if (Array.isArray(v)) return { days: [], sessions: v.filter(isRec) as unknown as EditionProgramSlot[] };
  if (isRec(v)) {
    return {
      days: Array.isArray(v.days) ? (v.days.filter(isRec) as unknown as EditionProgramDay[]) : [],
      sessions: Array.isArray(v.sessions) ? (v.sessions.filter(isRec) as unknown as EditionProgramSlot[]) : [],
    };
  }
  return { days: [], sessions: [] };
}

export function normalizeEdition(input: unknown): Edition | null {
  if (!isRec(input)) return null;
  const year = Number(input.year ?? 0);
  if (!year) return null;
  const status = (["draft", "upcoming", "active", "archived"].includes(str(input.status)) ? str(input.status) : "draft") as EditionStatus;
  const effective = (["draft", "upcoming", "active", "archived"].includes(str(input.effectiveStatus)) ? str(input.effectiveStatus) : status) as EditionStatus;
  const feedback = Array.isArray(input.feedback)
    ? input.feedback
        .filter(isRec)
        .map((f) => ({ author: str(f.author ?? f.name), role: str(f.role) || undefined, quote: str(f.quote ?? f.text ?? f.message) }))
        .filter((f) => f.quote !== "")
    : [];
  return {
    id: Number(input.id ?? 0),
    year,
    slug: str(input.slug) || "devfest-lome-" + year,
    name: str(input.name) || "DevFest Lomé " + year,
    theme: str(input.theme),
    tagline: str(input.tagline),
    description: str(input.description),
    startDate: input.startDate ? str(input.startDate) : null,
    endDate: input.endDate ? str(input.endDate) : null,
    location: str(input.location),
    coverImage: str(input.coverImage),
    registrationUrl: str(input.registrationUrl),
    status,
    effectiveStatus: effective,
    isEnded: computeEditionEnded(status, input.endDate ? str(input.endDate) : null, typeof input.isEnded === "boolean" ? input.isEnded : undefined),
    program: normalizeProgram(input.program),
    gallery: normalizeGallery(input.gallery),
    stats: isRec(input.stats) ? (input.stats as EditionStats) : {},
    feedback,
    isComingSoon: Boolean(input.isComingSoon),
    missingFields: Array.isArray(input.missingFields) ? input.missingFields.map(String) : [],
  };
}

export function computeEditionEnded(status: EditionStatus, endDate: string | null, apiFlag?: boolean): boolean {
  if (typeof apiFlag === "boolean") return apiFlag;
  if (status === "archived") return true;
  if (!endDate) return false;
  const raw = endDate.trim().replace(" ", "T");
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw + "T23:59:59Z"
    : /^\d{4}-\d{2}-\d{2}T00:00(:00)?$/.test(raw)
      ? raw.slice(0, 10) + "T23:59:59Z"
      : /Z|[+-]\d{2}:?\d{2}$/.test(raw)
        ? raw
        : raw + "Z";
  const ts = Date.parse(normalized);
  return !Number.isNaN(ts) && ts < Date.now();
}

export interface ReactiveRegistrationState {
  enabled: boolean;
  isEnded: boolean;
  linkPending: boolean;
  url: string;
  label: string;
  disabledTitle: string;
}

export function resolveRegistrationState(
  settings: SiteSettings,
  currentEdition: Edition | null,
  latestEdition: Edition | null = null
): ReactiveRegistrationState {
  const heroPrimaryCta = settings.homeCtas?.find((c) => c.id === "hero_primary");
  const heroPrimaryEnabled = !heroPrimaryCta || heroPrimaryCta.enabled !== false;
  const defaultLabel = settings.registrationLabel || "S'inscrire";

  const activeOrLatest = currentEdition ?? latestEdition;
  if (activeOrLatest && activeOrLatest.isEnded) {
    return {
      enabled: false,
      isEnded: true,
      linkPending: false,
      url: "",
      label: "Édition terminée",
      disabledTitle: "Cette édition est terminée — inscriptions closes",
    };
  }

  if (currentEdition && !currentEdition.isEnded) {
    const edUrl = (currentEdition.registrationUrl || "").trim();
    const validEdUrl = edUrl !== "" && edUrl !== "#";
    if (!validEdUrl) {
      return {
        enabled: false,
        isEnded: false,
        linkPending: true,
        url: "",
        label: defaultLabel,
        disabledTitle: "Lien d'inscription bientôt disponible",
      };
    }
    const on = Boolean(settings.registrationActive && heroPrimaryEnabled);
    return {
      enabled: on,
      isEnded: false,
      linkPending: false,
      url: edUrl,
      label: defaultLabel,
      disabledTitle: !settings.registrationActive
        ? settings.registrationClosedLabel || "Inscriptions fermées"
        : "Actuellement indisponible",
    };
  }

  const fallbackUrl = (settings.registrationUrl || "").trim();
  const validFallbackUrl = fallbackUrl !== "" && fallbackUrl !== "#";
  if (!validFallbackUrl) {
    return {
      enabled: false,
      isEnded: false,
      linkPending: true,
      url: "",
      label: defaultLabel,
      disabledTitle: "Lien d'inscription bientôt disponible",
    };
  }
  const on = Boolean(settings.registrationActive && heroPrimaryEnabled);
  return {
    enabled: on,
    isEnded: false,
    linkPending: false,
    url: fallbackUrl,
    label: defaultLabel,
    disabledTitle: !settings.registrationActive
      ? settings.registrationClosedLabel || "Inscriptions fermées"
      : "Actuellement indisponible",
  };
}

export const FALLBACK_EDITIONS: EditionsPayload = {
  editions: [],
  currentEdition: null,
  latestEdition: null,
  archivedEditions: [],
  source: "fallback",
};

export async function fetchEditions(): Promise<EditionsPayload> {
  if (!API_BASE) return FALLBACK_EDITIONS;
  try {
    const res = await fetch(API_BASE + "/editions", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!res.ok) return FALLBACK_EDITIONS;
    const json = await res.json();
    const data = json?.data ?? json;
    if (!isRec(data) || !Array.isArray(data.editions)) return FALLBACK_EDITIONS;
    const editions = data.editions.map(normalizeEdition).filter((e): e is Edition => !!e && e.status !== "draft");
    const current = normalizeEdition(data.currentEdition);
    const latest = normalizeEdition(data.latestEdition) ?? editions[0] ?? null;
    return {
      editions,
      currentEdition: current && current.status !== "draft" && current.status !== "archived" && !current.isEnded ? current : null,
      latestEdition: latest && latest.status !== "draft" ? latest : null,
      archivedEditions: editions.filter((e) => e.status === "archived" || e.isEnded),
      source: "api",
    };
  } catch {
    return FALLBACK_EDITIONS;
  }
}

const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function formatEditionDates(ed: Edition): string {
  if (ed.stats.datesLabel) return String(ed.stats.datesLabel);
  if (!ed.startDate) return "Édition " + ed.year;
  const s = new Date(ed.startDate);
  if (Number.isNaN(s.getTime())) return "Édition " + ed.year;
  const e = ed.endDate ? new Date(ed.endDate) : null;
  const fmt = (d: Date) => d.getDate() + " " + MONTHS_FR[d.getMonth()] + " " + d.getFullYear();
  if (!e || Number.isNaN(e.getTime()) || e.toDateString() === s.toDateString()) return fmt(s);
  if (e.getMonth() === s.getMonth() && e.getFullYear() === s.getFullYear()) {
    return s.getDate() + " & " + e.getDate() + " " + MONTHS_FR[s.getMonth()] + " " + s.getFullYear();
  }
  return fmt(s) + " – " + fmt(e);
}

/** Convertit une édition archivée (API) au format ArchiveEdition des pages /archives. */
export function editionToArchive(ed: Edition, base?: ArchiveEdition): ArchiveEdition {
  const stats = ed.stats || {};
  const days = ed.program.days.length > 0
    ? ed.program.days
    : ed.program.sessions.length > 0
      ? [{ label: "Programme", date: formatEditionDates(ed), venue: ed.location, hours: "", slots: ed.program.sessions }]
      : base?.days ?? [];
  const venues = Array.isArray(stats.venues) && stats.venues.length > 0
    ? stats.venues.map(String)
    : ed.location
      ? ed.location.split(" · ").filter(Boolean)
      : base?.venues ?? [];
  const sessionsFromDays = days.reduce((n, d) => n + (Array.isArray(d.slots) ? d.slots.length : 0), 0);
  const pick = <T,>(value: T | undefined, fallback: T | undefined, empty: T): T =>
    value !== undefined && value !== null && !(Array.isArray(value) && value.length === 0) && value !== ("" as unknown) && value !== (0 as unknown)
      ? value
      : fallback !== undefined
        ? fallback
        : empty;
  return {
    ...(base ?? ({} as ArchiveEdition)),
    year: ed.year,
    title: ed.name || base?.title || "DevFest Lomé " + ed.year,
    theme: ed.theme || base?.theme || "",
    dates: formatEditionDates(ed) !== "Édition " + ed.year ? formatEditionDates(ed) : base?.dates ?? "",
    venues,
    summary: ed.description || base?.summary || "",
    attendees: pick(stats.attendees ? String(stats.attendees) : undefined, base?.attendees, ""),
    sessionsCount: pick(Number(stats.sessionsCount) || undefined, base?.sessionsCount ?? (sessionsFromDays || undefined), 0),
    speakersCount: pick(Number(stats.speakersCount) || undefined, base?.speakersCount, 0),
    coverImage: ed.coverImage || base?.coverImage || ed.gallery[0]?.src || "",
    highlights: pick(Array.isArray(stats.highlights) ? stats.highlights.map(String) : undefined, base?.highlights, []),
    days: days as ArchiveEdition["days"],
    speakers: pick(Array.isArray(stats.speakers) ? (stats.speakers as SpeakerItem[]) : undefined, base?.speakers, []),
    gallery: ed.gallery.length > 0 ? ed.gallery : base?.gallery ?? [],
    sponsors: pick(Array.isArray(stats.sponsors) ? stats.sponsors : undefined, base?.sponsors, []),
    feedback: ed.feedback.length > 0 ? ed.feedback : base?.feedback,
  };
}

/**
 * Fusionne les archives existantes (archive_editions / seed) avec les éditions
 * archivées automatiquement par le cycle de vie. Rien n'est retiré : une édition
 * qui atteint sa date de fin apparaît ici en plus, de façon permanente.
 */
export function mergeArchivedEditions(baseArchives: ArchiveEdition[], archived: Edition[]): ArchiveEdition[] {
  const base = baseArchives.length > 0 ? baseArchives : SEED_ARCHIVES;
  const map = new Map<number, ArchiveEdition>();
  for (const a of base) map.set(Number(a.year), a);
  for (const ed of archived) {
    if (ed.status !== "archived") continue;
    map.set(ed.year, editionToArchive(ed, map.get(ed.year)));
  }
  return [...map.values()].sort((a, b) => b.year - a.year);
}

export const MISSING_FIELD_LABELS: Record<string, string> = {
  theme: "thème",
  program: "programme",
  images: "images",
};

/**
 * Présente l'édition publiée (active ou prochaine) comme un événement candidat
 * pour le pop-up « Prochain événement » et la mise en avant, afin que le
 * visiteur voie toujours l'élément à venir le plus proche (événement OU édition).
 */
export function editionAsUpcomingEvent(ed: Edition | null): EventItem | null {
  if (!ed || ed.status === "draft" || ed.status === "archived") return null;
  const start = ed.startDate ? ed.startDate.replace(" ", "T") : ed.year + "-12-31T23:59:00";
  const end = ed.endDate ? ed.endDate.replace(" ", "T") : start.slice(0, 10) + "T23:59:00";
  const time = (v: string, fallback: string) => (v.length >= 16 ? v.slice(11, 16) : fallback);
  const description = ed.isComingSoon
    ? "Prochainement — Programme et détails en cours d'annonce" + (ed.theme ? " · « " + ed.theme + " »" : ".")
    : ed.tagline || ed.description || (ed.theme ? "« " + ed.theme + " »" : "");
  return {
    id: "edition-" + ed.year,
    slug: ed.slug,
    title: ed.name,
    subtitle: ed.theme || undefined,
    category: "DevFest",
    date: start.slice(0, 10),
    endDate: end.slice(0, 10),
    startTime: ed.startDate ? time(start, "08:30") : "À confirmer",
    endTime: ed.endDate ? time(end, "18:00") : "À confirmer",
    venue: ed.location || "Lomé, Togo",
    format: "Présentiel",
    description,
    themes: [],
    image: ed.isComingSoon ? "" : ed.coverImage,
    featured: true,
    status: "upcoming",
    registrationUrl: ed.registrationUrl || undefined,
    registrationActive: Boolean(ed.registrationUrl) && !ed.isComingSoon,
  };
}

/** Lien de la fiche : une édition n'a pas de page /agenda/[slug], on renvoie vers l'agenda. */
export function isEditionEventId(id: unknown): boolean {
  return String(id ?? "").startsWith("edition-");
}
