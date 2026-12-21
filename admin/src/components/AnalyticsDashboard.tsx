"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Eye,
  Globe,
  Link2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Users,
} from "lucide-react";

type RangeKey = 7 | 30 | 90 | 0;

interface DailyPoint {
  date: string;
  views: number;
  uniqueVisitors: number;
}
interface CountryRow {
  country: string;
  views: number;
  uniqueVisitors: number;
}
interface RegionRow {
  country: string | null;
  region: string;
  views: number;
  uniqueVisitors: number;
}
interface CityRow {
  country: string | null;
  region: string | null;
  city: string;
  views: number;
  uniqueVisitors: number;
}
interface PageRow {
  path: string;
  views: number;
  uniqueVisitors: number;
}
interface DeviceRow {
  device: string;
  views: number;
  sharePct: number;
}
interface ReferrerRow {
  source: string;
  views: number;
}
interface AnalyticsSummary {
  rangeDays: RangeKey;
  totals: {
    pageViews: number;
    uniqueVisitors: number;
    countriesCount: number;
    mobileSharePct: number;
    todayViews: number;
    todayVisitors: number;
  };
  daily: DailyPoint[];
  countries: CountryRow[];
  regions: RegionRow[];
  cities: CityRow[];
  topPages: PageRow[];
  devices: DeviceRow[];
  referrers: ReferrerRow[];
}

const RANGES: { key: RangeKey; label: string }[] = [
  { key: 7, label: "7 jours" },
  { key: 30, label: "30 jours" },
  { key: 90, label: "90 jours" },
  { key: 0, label: "Tout" },
];

const nf = new Intl.NumberFormat("fr-FR");
const fmt = (n: number) => nf.format(Math.round(n || 0));
const fmtPct = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n || 0) + " %";

function countryName(code: string | null | undefined): string {
  if (!code) return "Pays inconnu";
  const c = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return c;
  try {
    const dn = new Intl.DisplayNames(["fr"], { type: "region" });
    return dn.of(c) || c;
  } catch {
    return c;
  }
}

function countryFlag(code: string | null | undefined): string {
  if (!code) return "🏳️";
  const c = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "🏳️";
  return String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

function shortDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
function longDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

const REFERRER_LABELS: Record<string, string> = {
  Direct: "Direct",
  "google.com": "Google",
  "whatsapp.com": "WhatsApp",
  "linkedin.com": "LinkedIn",
  "x.com": "X (Twitter)",
  "facebook.com": "Facebook",
  "instagram.com": "Instagram",
  "youtube.com": "YouTube",
  "tiktok.com": "TikTok",
  "t.me": "Telegram",
  "bing.com": "Bing",
};
function referrerLabel(source: string): string {
  return REFERRER_LABELS[source] || source;
}

const DEVICE_META: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  mobile: { label: "Mobile", icon: Smartphone, color: "#4285F4" },
  desktop: { label: "Ordinateur", icon: Monitor, color: "#34A853" },
  tablet: { label: "Tablette", icon: Tablet, color: "#FBBC04" },
};

const CARD = "rounded-2xl border border-[#E5E7EB] bg-white";

function EvolutionChart({ data }: { data: DailyPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 760;
  const H = 260;
  const pad = { l: 40, r: 12, t: 16, b: 30 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.views, d.uniqueVisitors)));
  const niceMax = (() => {
    const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= maxVal) || 10;
    return step * pow;
  })();
  const n = Math.max(1, data.length);
  const slot = innerW / n;
  const barW = Math.max(2, Math.min(22, slot * 0.62));
  const y = (v: number) => pad.t + innerH - (v / niceMax) * innerH;
  const cx = (i: number) => pad.l + slot * i + slot / 2;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const labelEvery = Math.max(1, Math.ceil(n / (n > 60 ? 6 : 7)));

  const linePath = data
    .map((d, i) => (i === 0 ? "M" : "L") + cx(i).toFixed(1) + " " + y(d.uniqueVisitors).toFixed(1))
    .join(" ");

  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={"0 0 " + W + " " + H}
        className="block h-auto w-full"
        role="img"
        aria-label="Évolution des pages vues et des visiteurs uniques"
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#EEF0F3" strokeWidth={1} />
            <text x={pad.l - 8} y={y(t) + 3.5} textAnchor="end" fontSize={11} fill="#94A3B8">
              {fmt(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const top = y(d.views);
          const height = Math.max(0, pad.t + innerH - top);
          return (
            <g key={d.date}>
              {hover === i && (
                <rect x={pad.l + slot * i} y={pad.t} width={slot} height={innerH} fill="#F8FAFC" />
              )}
              <rect
                x={cx(i) - barW / 2}
                y={top}
                width={barW}
                height={height}
                rx={Math.min(3, barW / 2)}
                fill="#4285F4"
                opacity={hover === null || hover === i ? 1 : 0.55}
              />
            </g>
          );
        })}
        {data.length > 1 && (
          <path d={linePath} fill="none" stroke="#174EA6" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {data.length <= 31 &&
          data.map((d, i) => (
            <circle key={d.date} cx={cx(i)} cy={y(d.uniqueVisitors)} r={hover === i ? 3.5 : 2.25} fill="#FFFFFF" stroke="#174EA6" strokeWidth={1.5} />
          ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            i === data.length - 1 && (data.length - 1) % labelEvery !== 0 && (data.length - 1) % labelEvery < labelEvery / 2 ? null : (
              <text key={"l" + d.date} x={cx(i)} y={H - 10} textAnchor="middle" fontSize={11} fill="#64748B">
                {shortDate(d.date)}
              </text>
            )
          ) : null
        )}
        {data.map((d, i) => (
          <rect
            key={"h" + d.date}
            x={pad.l + slot * i}
            y={pad.t}
            width={slot}
            height={innerH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs shadow-sm"
          style={{
            left: Math.min(88, Math.max(12, (cx(hover) / W) * 100)) + "%",
            top: 0,
          }}
        >
          <p className="font-semibold text-slate-900 whitespace-nowrap">{longDate(h.date)}</p>
          <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-slate-600">
            <span className="inline-block h-2 w-2 rounded-sm bg-[#4285F4]" /> Pages vues
            <span className="ml-auto pl-3 font-semibold text-slate-900">{fmt(h.views)}</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-slate-600">
            <span className="inline-block h-2 w-2 rounded-full border-[1.5px] border-[#174EA6] bg-white" /> Visiteurs uniques
            <span className="ml-auto pl-3 font-semibold text-slate-900">{fmt(h.uniqueVisitors)}</span>
          </p>
        </div>
      )}
    </div>
  );
}

function ShareBar({ pct, color = "#4285F4" }: { pct: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
      <div className="h-full rounded-full" style={{ width: Math.max(0, Math.min(100, pct)) + "%", backgroundColor: color }} />
    </div>
  );
}

type LocTab = "countries" | "regions" | "cities";

export function AnalyticsDashboard({ apiUrl }: { apiUrl: string }) {
  const [range, setRange] = useState<RangeKey>(30);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locTab, setLocTab] = useState<LocTab>("countries");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    setLoading(true);
    setError("");
    setData((prev) => (prev && prev.rangeDays === range ? prev : null));

    if (!apiUrl) {
      setData(null);
      setError("L'API n'est pas configurée sur cette console.");
      setLoading(false);
      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    (async () => {
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
        const res = await fetch(apiUrl + "/analytics/summary?days=" + (range === 0 ? "all" : String(range)), {
          headers: { Accept: "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
          cache: "no-store",
          signal: controller.signal,
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.ok === false || !json.data) {
          throw new Error((json && json.error) || "Impossible de charger les statistiques.");
        }
        if (!cancelled) {
          setData(json.data as AnalyticsSummary);
        }
      } catch (e) {
        if (cancelled || controller.signal.aborted) return;
        setData(null);
        setError(e instanceof Error ? e.message : "Impossible de charger les statistiques.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [apiUrl, range, reloadKey]);

  const totals = data?.totals;
  const pageViews = totals?.pageViews ?? 0;

  const locRows = useMemo(() => {
    if (!data) return [] as { key: string; flag: string; title: string; sub: string; views: number; uniqueVisitors: number }[];
    if (locTab === "countries") {
      return data.countries.map((c) => ({
        key: c.country,
        flag: countryFlag(c.country),
        title: countryName(c.country),
        sub: "",
        views: c.views,
        uniqueVisitors: c.uniqueVisitors,
      }));
    }
    if (locTab === "regions") {
      return data.regions.map((r, i) => ({
        key: (r.country || "") + "-" + r.region + i,
        flag: countryFlag(r.country),
        title: r.region,
        sub: countryName(r.country),
        views: r.views,
        uniqueVisitors: r.uniqueVisitors,
      }));
    }
    return data.cities.map((c, i) => ({
      key: (c.country || "") + "-" + c.city + i,
      flag: countryFlag(c.country),
      title: c.city,
      sub: [c.region, countryName(c.country)].filter(Boolean).join(" · "),
      views: c.views,
      uniqueVisitors: c.uniqueVisitors,
    }));
  }, [data, locTab]);

  const locMax = Math.max(1, ...locRows.map((r) => r.views));
  const pagesMax = Math.max(1, ...(data?.topPages || []).map((p) => p.views));
  const refTotal = (data?.referrers || []).reduce((s, r) => s + r.views, 0);

  const kpis = [
    {
      label: "Pages vues",
      value: fmt(pageViews),
      sub: "Sur la période sélectionnée",
      icon: Eye,
      badge: totals ? "Aujourd'hui · " + fmt(totals.todayViews) : "",
    },
    {
      label: "Visiteurs uniques / jour",
      value: fmt(totals?.uniqueVisitors ?? 0),
      sub: "Cumul journalier, sans cookies",
      icon: Users,
      badge: totals ? "Aujourd'hui · " + fmt(totals.todayVisitors) : "",
    },
    {
      label: "Pays atteints",
      value: fmt(totals?.countriesCount ?? 0),
      sub: "Pays d'origine des visiteurs",
      icon: Globe,
      badge: "",
    },
    {
      label: "Part mobile",
      value: fmtPct(totals?.mobileSharePct ?? 0),
      sub: "Pages vues depuis un smartphone",
      icon: Smartphone,
      badge: "",
    },
  ];

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Statistiques &amp; Audience</h1>
          <p className="mt-1 text-sm text-slate-500">
            Visites du site public et répartition géographique (anonyme, sans cookies)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-1" role="tablist" aria-label="Période">
            {RANGES.map((r) => {
              const active = range === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(r.key)}
                  className={
                    "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer " +
                    (active ? "bg-white text-[#1A73E8] shadow-sm ring-1 ring-[#E5E7EB]" : "text-slate-600 hover:text-slate-900")
                  }
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
            Actualiser
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F4C7C3] bg-[#FCE8E6] px-4 py-3 text-xs font-semibold text-[#C5221F]">{error}</div>
      )}

      {/* KPI */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className={CARD + " p-4 sm:p-5"}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">{k.label}</p>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F3F4] text-slate-600">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{!data ? "–" : k.value}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {k.badge && (
                  <span className="rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10.5px] font-semibold text-[#1A73E8]">{k.badge}</span>
                )}
                <p className="text-[11px] text-slate-400">{k.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {error && !data && !loading ? null : data && pageViews === 0 && !loading ? (
        <div className={CARD + " flex flex-col items-center justify-center px-6 py-14 text-center"}>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F3F4] text-slate-500">
            <BarChart3 className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">Aucune visite enregistrée pour cette période</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Les pages vues du site public apparaîtront ici dès les premières visites, avec le pays, la région et la ville des visiteurs.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6">
            {/* Évolution */}
            <section className={CARD + " p-4 sm:p-5 lg:col-span-3"}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Évolution des visites</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Pages vues par jour</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#4285F4]" /> Pages vues
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-3.5 rounded bg-[#174EA6]" /> Visiteurs uniques
                  </span>
                </div>
              </div>
              <div className="mt-4">
                {data ? <EvolutionChart data={data.daily} /> : <div className="h-[220px] animate-pulse rounded-xl bg-[#F8F9FA]" />}
              </div>
            </section>

            {/* Localisation */}
            <section className={CARD + " p-4 sm:p-5 lg:col-span-2"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Localisation des visiteurs</h2>
                <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-0.5" role="tablist" aria-label="Niveau de localisation">
                  {(
                    [
                      ["countries", "Pays"],
                      ["regions", "Régions"],
                      ["cities", "Villes"],
                    ] as [LocTab, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={locTab === key}
                      onClick={() => setLocTab(key)}
                      className={
                        "rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer " +
                        (locTab === key ? "bg-white text-[#1A73E8] shadow-sm ring-1 ring-[#E5E7EB]" : "text-slate-600 hover:text-slate-900")
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <ul className="mt-4 space-y-3.5">
                {locRows.slice(0, 8).map((r) => (
                  <li key={r.key} className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg leading-none" aria-hidden="true">
                        {r.flag}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-slate-900">{r.title}</p>
                        {r.sub && <p className="truncate text-[11px] text-slate-400">{r.sub}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[13px] font-semibold text-slate-900">{fmt(r.views)}</p>
                        <p className="text-[11px] text-slate-400" title="Cumul de visiteurs uniques journaliers">
                          {fmt(r.uniqueVisitors)} vis./j
                        </p>
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 pl-[30px]">
                      <ShareBar pct={(r.views / locMax) * 100} />
                      <span className="w-11 shrink-0 text-right text-[11px] tabular-nums text-slate-500">
                        {fmtPct(pageViews ? (r.views / pageViews) * 100 : 0)}
                      </span>
                    </div>
                  </li>
                ))}
                {data && locRows.length === 0 && (
                  <li className="py-6 text-center text-xs text-slate-400">Aucune donnée de localisation pour cette période.</li>
                )}
              </ul>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
            {/* Pages */}
            <section className={CARD + " p-4 sm:p-5"}>
              <h2 className="text-sm font-semibold text-slate-900">Pages les plus consultées</h2>
              <ul className="mt-4 space-y-3.5">
                {(data?.topPages || []).slice(0, 8).map((p) => (
                  <li key={p.path} className="min-w-0">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate font-mono text-[12.5px] text-slate-800">{p.path}</p>
                      <p className="shrink-0 text-[12.5px] text-slate-500">
                        <span className="font-semibold text-slate-900">{fmt(p.views)}</span> vues ·{" "}
                        <span title="Cumul de visiteurs uniques journaliers">{fmt(p.uniqueVisitors)} vis./j</span>
                      </p>
                    </div>
                    <div className="mt-1.5">
                      <ShareBar pct={(p.views / pagesMax) * 100} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Appareils & sources */}
            <section className={CARD + " p-4 sm:p-5"}>
              <h2 className="text-sm font-semibold text-slate-900">Appareils &amp; Sources de trafic</h2>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {["mobile", "desktop", "tablet"].map((key) => {
                  const meta = DEVICE_META[key];
                  const row = data?.devices.find((d) => d.device === key);
                  const Icon = meta.icon;
                  return (
                    <div key={key} className="rounded-xl border border-[#E5E7EB] bg-[#FAFBFC] p-3">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500">
                        <Icon className="h-3.5 w-3.5" />
                        <span className="truncate">{meta.label}</span>
                      </div>
                      <p className="mt-2 text-lg font-bold text-slate-900">{fmtPct(row?.sharePct ?? 0)}</p>
                      <p className="text-[11px] text-slate-400">{fmt(row?.views ?? 0)} vues</p>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
                {["mobile", "desktop", "tablet"].map((key) => {
                  const row = data?.devices.find((d) => d.device === key);
                  return <div key={key} style={{ width: (row?.sharePct ?? 0) + "%", backgroundColor: DEVICE_META[key].color }} />;
                })}
              </div>

              <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Link2 className="h-3.5 w-3.5 text-slate-400" /> Sources de trafic
                </p>
                <ul className="mt-3 space-y-2.5">
                  {(data?.referrers || []).slice(0, 6).map((r) => (
                    <li key={r.source} className="min-w-0">
                      <div className="flex items-center justify-between gap-3 text-[12.5px]">
                        <span className="truncate text-slate-800">{referrerLabel(r.source)}</span>
                        <span className="shrink-0 text-slate-500">
                          <span className="font-semibold text-slate-900">{fmt(r.views)}</span> · {fmtPct(refTotal ? (r.views / refTotal) * 100 : 0)}
                        </span>
                      </div>
                      <div className="mt-1">
                        <ShareBar pct={refTotal ? (r.views / refTotal) * 100 : 0} color="#5F6368" />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
