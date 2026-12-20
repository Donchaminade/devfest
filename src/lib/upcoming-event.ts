import type { EventItem } from "./types";

/**
 * Sélection dynamique du prochain événement GDG Lomé.
 *
 * Toutes les dates/heures d'événements sont interprétées en heure de Lomé
 * (Africa/Lome = UTC+0, sans heure d'été) : un visiteur dans un autre fuseau
 * voit donc exactement le même « prochain événement » qu'un visiteur à Lomé.
 */

/** Champs optionnels tolérés (API brute, snake_case, statuts étendus). */
export type UpcomingEventLike = Partial<EventItem> & {
  id?: string | number;
  status?: string;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  event_date?: string | null;
  cancelled?: boolean;
  archived?: boolean;
  published?: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const END_OF_DAY = { h: 23, m: 59, s: 59, ms: 999 };

const MONTHS_FR: Record<string, number> = {
  janvier: 1, janv: 1, jan: 1,
  fevrier: 2, fevr: 2, fev: 2,
  mars: 3, mar: 3,
  avril: 4, avr: 4,
  mai: 5,
  juin: 6, jun: 6,
  juillet: 7, juil: 7, jul: 7,
  aout: 8, aou: 8,
  septembre: 9, sept: 9, sep: 9,
  octobre: 10, oct: 10,
  novembre: 11, nov: 11,
  decembre: 12, dec: 12,
};

const HIDDEN_STATUSES = new Set([
  "past",
  "cancelled",
  "canceled",
  "annule",
  "annulee",
  "draft",
  "brouillon",
  "archived",
  "archive",
  "archivee",
  "deleted",
  "hidden",
  "inactive",
]);

interface DateParts {
  y: number;
  mo: number;
  d: number;
  /** Heure incluse dans la chaîne de date (ISO datetime), si présente. */
  time?: { h: number; m: number; s: number };
  /** Décalage explicite en minutes (Z / +01:00), si présent. */
  offsetMin?: number;
}

function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function validYmd(y: number, mo: number, d: number): boolean {
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return false;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

function parseTimePart(raw: unknown): { h: number; m: number; s: number } | undefined {
  if (raw === null || raw === undefined) return undefined;
  const s = String(raw).trim().toLowerCase();
  if (!s) return undefined;
  // "09:00", "9h30", "09h", "9:00:00", "2:30 pm"
  const m = s.match(/^(\d{1,2})\s*(?:[:h.]\s*(\d{1,2}))?(?:\s*[:m.]\s*(\d{1,2}))?\s*(am|pm)?/);
  if (!m) return undefined;
  let h = Number(m[1]);
  const mi = m[2] ? Number(m[2]) : 0;
  const se = m[3] ? Number(m[3]) : 0;
  if (m[4] === "pm" && h < 12) h += 12;
  if (m[4] === "am" && h === 12) h = 0;
  if (h > 24 || mi > 59 || se > 59) return undefined;
  return { h, m: mi, s: se };
}

/** Analyse une date ISO, un datetime ISO ou une date française (« 23 janvier 2027 », « 23/01/2027 »). */
export function parseEventDate(raw: unknown): DateParts | null {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return { y: raw.getUTCFullYear(), mo: raw.getUTCMonth() + 1, d: raw.getUTCDate() };
  }
  const s = String(raw).trim();
  if (!s) return null;

  // ISO : 2027-01-23, 2027-01-23T09:00, 2027-01-23 09:00:00, avec Z ou +01:00
  let m = s.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?/i
  );
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (!validYmd(y, mo, d)) return null;
    const parts: DateParts = { y, mo, d };
    if (m[4] !== undefined) {
      parts.time = { h: Number(m[4]), m: Number(m[5]), s: m[6] ? Number(m[6]) : 0 };
      if (m[7]) {
        const tz = m[7].toUpperCase();
        if (tz === "Z") parts.offsetMin = 0;
        else {
          const sign = tz.startsWith("-") ? -1 : 1;
          const digits = tz.slice(1).replace(":", "");
          parts.offsetMin = sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2)));
        }
      }
    }
    return parts;
  }

  // JJ/MM/AAAA ou JJ-MM-AAAA ou JJ.MM.AAAA (+ heure éventuelle)
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T,]+(.+))?$/);
  if (m) {
    const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
    if (!validYmd(y, mo, d)) return null;
    const t = m[4] ? parseTimePart(m[4]) : undefined;
    return t ? { y, mo, d, time: t } : { y, mo, d };
  }

  // Français : « samedi 23 janvier 2027 », « 1er février 2027 à 9h30 »
  const norm = stripAccents(s.toLowerCase());
  m = norm.match(/(\d{1,2})(?:er)?\s+([a-z]+)\.?\s+(\d{4})(?:\s*(?:a|,|at)?\s*(\d{1,2}\s*(?:[:h.]\s*\d{0,2})?))?/);
  if (m) {
    const d = Number(m[1]), mo = MONTHS_FR[m[2]], y = Number(m[3]);
    if (mo && validYmd(y, mo, d)) {
      const t = m[4] ? parseTimePart(m[4]) : undefined;
      return t ? { y, mo, d, time: t } : { y, mo, d };
    }
  }
  return null;
}

function partsToUtc(
  p: DateParts,
  fallback: { h: number; m: number; s: number; ms: number }
): number {
  const t = p.time ?? fallback;
  const ms = p.time ? 0 : fallback.ms;
  let ts = Date.UTC(p.y, p.mo - 1, p.d, t.h, t.m, t.s, ms);
  // Un décalage explicite est converti vers UTC (= heure de Lomé).
  if (p.time && p.offsetMin) ts -= p.offsetMin * 60 * 1000;
  return ts;
}

function pick(ev: UpcomingEventLike, ...keys: string[]): unknown {
  const rec = ev as Record<string, unknown>;
  for (const k of keys) {
    const v = rec[k];
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return undefined;
}

/** Début de l'événement (ms epoch). Sans heure de début : 00:00:00 heure de Lomé. */
export function getEventStartTimestamp(event: UpcomingEventLike): number {
  const p = parseEventDate(pick(event, "date", "event_date", "eventDate", "startDate", "start_date"));
  if (!p) return Number.NaN;
  if (p.time) return partsToUtc(p, { h: 0, m: 0, s: 0, ms: 0 });
  const t = parseTimePart(pick(event, "startTime", "start_time"));
  return partsToUtc({ ...p, time: t }, { h: 0, m: 0, s: 0, ms: 0 });
}

/**
 * Fin de l'événement (ms epoch).
 * - endDate (multi-jours) sinon date de début ;
 * - sans heure de fin : 23:59:59.999 heure de Lomé du dernier jour,
 *   pour qu'un événement du jour reste actif jusqu'à la fin de la journée.
 */
export function getEventEndTimestamp(event: UpcomingEventLike): number {
  const startParts = parseEventDate(pick(event, "date", "event_date", "eventDate", "startDate", "start_date"));
  const endParts = parseEventDate(pick(event, "endDate", "end_date")) ?? startParts;
  if (!endParts) return Number.NaN;

  let end: number;
  if (endParts.time) {
    end = partsToUtc(endParts, END_OF_DAY);
  } else {
    const t = parseTimePart(pick(event, "endTime", "end_time"));
    end = t
      ? Date.UTC(endParts.y, endParts.mo - 1, endParts.d, t.h, t.m, t.s, 0)
      : partsToUtc(endParts, END_OF_DAY);
  }

  // Garde-fou : fin avant début (données incohérentes) → fin de journée du dernier jour.
  const start = getEventStartTimestamp(event);
  if (Number.isFinite(start) && end < start) {
    end = partsToUtc({ y: endParts.y, mo: endParts.mo, d: endParts.d }, END_OF_DAY);
    if (end < start) end = start;
  }
  return end;
}

function isHidden(event: UpcomingEventLike): boolean {
  const status = stripAccents(String(event.status ?? "").trim().toLowerCase());
  if (status && HIDDEN_STATUSES.has(status)) return true;
  if (event.cancelled === true || event.archived === true || event.published === false) return true;
  return false;
}

function nowMs(now: Date | number): number {
  return typeof now === "number" ? now : now.getTime();
}

/** Événements à venir ou en cours, du plus proche au plus lointain. */
export function getUpcomingEvents<T extends UpcomingEventLike>(
  events: readonly T[] | null | undefined,
  now: Date | number = new Date()
): T[] {
  if (!Array.isArray(events)) return [];
  const t = nowMs(now);
  return events
    .filter((e) => e && typeof e === "object")
    .filter((e) => !isHidden(e))
    .filter((e) => {
      const end = getEventEndTimestamp(e);
      return Number.isFinite(end) && end >= t;
    })
    .map((e, i) => ({ e, i, start: getEventStartTimestamp(e) }))
    .sort((a, b) => {
      const sa = Number.isFinite(a.start) ? a.start : Number.POSITIVE_INFINITY;
      const sb = Number.isFinite(b.start) ? b.start : Number.POSITIVE_INFINITY;
      return sa - sb || a.i - b.i;
    })
    .map((x) => x.e);
}

/** Le prochain événement (le plus proche, ou celui en cours), ou null. */
export function getNextUpcomingEvent<T extends UpcomingEventLike>(
  events: readonly T[] | null | undefined,
  now: Date | number = new Date()
): T | null {
  return getUpcomingEvents(events, now)[0] ?? null;
}

function lomeDayIndex(ts: number): number {
  return Math.floor(ts / DAY_MS);
}

/** Libellé court : « En cours », « Aujourd'hui », « Demain », « Dans 4 jours »… */
export function formatRelativeCountdownBadge(
  event: UpcomingEventLike,
  now: Date | number = new Date()
): string {
  const t = nowMs(now);
  const start = getEventStartTimestamp(event);
  const end = getEventEndTimestamp(event);
  if (!Number.isFinite(start)) return "";
  if (t >= start && (!Number.isFinite(end) || t <= end)) return "En cours";
  if (Number.isFinite(end) && t > end) return "Terminé";
  const diffDays = lomeDayIndex(start) - lomeDayIndex(t);
  if (diffDays <= 0) return "Aujourd'hui";
  if (diffDays === 1) return "Demain";
  return `Dans ${diffDays} jours`;
}

/** Vrai si l'événement est en cours à l'instant `now`. */
export function isEventOngoing(event: UpcomingEventLike, now: Date | number = new Date()): boolean {
  const t = nowMs(now);
  const start = getEventStartTimestamp(event);
  const end = getEventEndTimestamp(event);
  return Number.isFinite(start) && Number.isFinite(end) && t >= start && t <= end;
}
