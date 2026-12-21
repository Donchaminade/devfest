import { getServerApiBase } from "./server-api";

export interface ImpactEdition {
  id: number;
  year: number;
  label: string;
  membersCount: number;
  eventsCount: number;
  attendeesCount: number;
  speakersCount: number;
  volunteersCount: number;
  highlight: string;
  isPublished: boolean;
  attendeesGrowthPct: number | null;
  eventsGrowthPct: number | null;
  membersGrowthPct: number | null;
}

export interface ImpactSummary {
  editionsCount: number;
  firstYear: number | null;
  latestYear: number | null;
  previousYear: number | null;
  members: number;
  events: number;
  attendees: number;
  speakers: number;
  volunteers: number;
  attendeesGrowthPct: number | null;
  eventsGrowthPct: number | null;
  membersGrowthPct: number | null;
  speakersGrowthPct: number | null;
  volunteersGrowthPct: number | null;
}

export interface ImpactPayload {
  editions: ImpactEdition[];
  summary: ImpactSummary;
  source: "api" | "fallback";
}

type Raw = Record<string, unknown>;

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function pct(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = num(v, NaN);
  return Number.isFinite(n) ? n : null;
}

export function growthPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Ajoute l'évolution d'une année sur l'autre à chaque édition (liste triée par année croissante). */
export function withImpactDeltas(list: Omit<ImpactEdition, "attendeesGrowthPct" | "eventsGrowthPct" | "membersGrowthPct">[]): ImpactEdition[] {
  const sorted = [...list].sort((a, b) => a.year - b.year);
  return sorted.map((e, i) => {
    const prev = i > 0 ? sorted[i - 1] : null;
    return {
      ...e,
      attendeesGrowthPct: prev ? growthPct(e.attendeesCount, prev.attendeesCount) : null,
      eventsGrowthPct: prev ? growthPct(e.eventsCount, prev.eventsCount) : null,
      membersGrowthPct: prev ? growthPct(e.membersCount, prev.membersCount) : null,
    };
  });
}

export function computeImpactSummary(published: ImpactEdition[]): ImpactSummary {
  const n = published.length;
  const latest = n > 0 ? published[n - 1] : null;
  const previous = n > 1 ? published[n - 2] : null;
  const sum = (k: "eventsCount" | "attendeesCount" | "speakersCount" | "volunteersCount") =>
    published.reduce((acc, e) => acc + e[k], 0);
  const g = (k: "attendeesCount" | "eventsCount" | "membersCount" | "speakersCount" | "volunteersCount") =>
    latest && previous ? growthPct(latest[k], previous[k]) : null;
  return {
    editionsCount: n,
    firstYear: n > 0 ? published[0].year : null,
    latestYear: latest ? latest.year : null,
    previousYear: previous ? previous.year : null,
    members: latest ? latest.membersCount : 0,
    events: sum("eventsCount"),
    attendees: sum("attendeesCount"),
    speakers: sum("speakersCount"),
    volunteers: sum("volunteersCount"),
    attendeesGrowthPct: g("attendeesCount"),
    eventsGrowthPct: g("eventsCount"),
    membersGrowthPct: g("membersCount"),
    speakersGrowthPct: g("speakersCount"),
    volunteersGrowthPct: g("volunteersCount"),
  };
}

/** Valeurs GDG Lomé par défaut (identiques à celles insérées par l'API) : repli si l'API est injoignable. */
const DEFAULT_ROWS: [number, string, number, number, number, number, number, string][] = [
  [2022, "Saison 2022", 1100, 9, 850, 16, 22, "Retour des rencontres mensuelles en présentiel et des Study Jams Android."],
  [2023, "DevFest Lomé 2023", 1500, 12, 1200, 21, 30, "DevFest Lomé 2023 : 400+ participants sur une journée de conférences et d'ateliers."],
  [2024, "Saison 2024", 1900, 15, 1700, 26, 36, "Lancement des sessions Build with AI et des ateliers pratiques Gemini."],
  [2025, "Saison 2025", 2200, 18, 2300, 32, 42, "Programme Women Techmakers renforcé et partenariats avec les universités de Lomé."],
  [2026, "Saison 2026", 2500, 21, 2900, 38, 50, "DevFest Lomé 2026 et sessions I/O Extended réunissant la communauté tech togolaise."],
];

export function defaultImpactPayload(): ImpactPayload {
  const editions = withImpactDeltas(
    DEFAULT_ROWS.map(([year, label, membersCount, eventsCount, attendeesCount, speakersCount, volunteersCount, highlight], i) => ({
      id: -(i + 1),
      year,
      label,
      membersCount,
      eventsCount,
      attendeesCount,
      speakersCount,
      volunteersCount,
      highlight,
      isPublished: true,
    }))
  );
  return { editions, summary: computeImpactSummary(editions), source: "fallback" };
}

function normalizeEdition(r: Raw): Omit<ImpactEdition, "attendeesGrowthPct" | "eventsGrowthPct" | "membersGrowthPct"> | null {
  const year = num(r.year, 0);
  if (!year) return null;
  return {
    id: num(r.id, 0),
    year,
    label: typeof r.label === "string" && r.label.trim() ? r.label.trim() : "Saison " + year,
    membersCount: Math.max(0, num(r.membersCount)),
    eventsCount: Math.max(0, num(r.eventsCount)),
    attendeesCount: Math.max(0, num(r.attendeesCount)),
    speakersCount: Math.max(0, num(r.speakersCount)),
    volunteersCount: Math.max(0, num(r.volunteersCount)),
    highlight: typeof r.highlight === "string" ? r.highlight.trim() : "",
    isPublished: r.isPublished === undefined ? true : Boolean(r.isPublished),
  };
}

/** Charge le tableau d'impact public (éditions publiées) depuis l'API GDG Lomé. */
export async function fetchImpact(): Promise<ImpactPayload> {
  try {
    const res = await fetch(getServerApiBase() + "/impact", {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return defaultImpactPayload();
    const json = (await res.json()) as { ok?: boolean; data?: { editions?: unknown } } | null;
    const rawList = json?.data?.editions;
    if (!json?.ok || !Array.isArray(rawList)) return defaultImpactPayload();
    const editions = withImpactDeltas(
      rawList
        .map((r) => (r && typeof r === "object" ? normalizeEdition(r as Raw) : null))
        .filter((e): e is NonNullable<typeof e> => e !== null && e.isPublished)
    );
    return { editions, summary: computeImpactSummary(editions), source: "api" };
  } catch {
    return defaultImpactPayload();
  }
}

export function formatImpactNumber(n: number): string {
  return new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/[\u202F\u00A0]/g, "\u00A0");
}

export function formatImpactPct(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  const abs = Math.abs(v);
  const txt = Number.isInteger(abs) ? String(abs) : abs.toFixed(1).replace(".", ",");
  return sign + txt + "\u00A0%";
}
