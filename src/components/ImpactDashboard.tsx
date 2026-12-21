"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, GraduationCap, HeartHandshake, TrendingDown, TrendingUp, Users } from "lucide-react";
import {
  formatImpactNumber,
  formatImpactPct,
  type ImpactEdition,
  type ImpactSummary,
} from "@/lib/impact";

const nf = formatImpactNumber;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

/** Compteur animé déclenché quand la carte entre dans l'écran (respecte prefers-reduced-motion). */
function AnimatedCounter({ value, duration = 1400 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStarted(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    if (reduced || value <= 0) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, reduced, value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      <span aria-hidden="true">{nf(display)}</span>
      <span className="sr-only">{nf(value)}</span>
    </span>
  );
}

function DeltaPill({ value, suffix = "vs année préc." }: { value: number | null; suffix?: string }) {
  if (value === null) return null;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold " +
        (up ? "border-[#34A853]/30 bg-[#E6F4EA] text-[#1E8E3E]" : "border-[#EA4335]/30 bg-[#FCE8E6] text-[#C5221F]")
      }
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {formatImpactPct(value)} {suffix}
    </span>
  );
}

export function ImpactKpis({ summary }: { summary: ImpactSummary }) {
  const cards = [
    {
      key: "members",
      label: "Membres de la communauté",
      value: summary.members,
      hint: summary.latestYear ? "Communauté active en " + summary.latestYear : "",
      delta: summary.membersGrowthPct,
      color: "#4285F4",
      icon: Users,
    },
    {
      key: "events",
      label: "Événements organisés",
      value: summary.events,
      hint: summary.firstYear && summary.latestYear ? "Cumul " + summary.firstYear + " – " + summary.latestYear : "Cumul des éditions",
      delta: summary.eventsGrowthPct,
      color: "#EA4335",
      icon: CalendarDays,
    },
    {
      key: "attendees",
      label: "Participants cumulés",
      value: summary.attendees,
      hint: summary.firstYear && summary.latestYear ? "Cumul " + summary.firstYear + " – " + summary.latestYear : "Cumul des éditions",
      delta: summary.attendeesGrowthPct,
      color: "#FBBC04",
      icon: HeartHandshake,
    },
    {
      key: "speakers",
      label: "Speakers & formateurs",
      value: summary.speakers,
      hint: summary.volunteers > 0 ? nf(summary.volunteers) + " bénévoles mobilisés au total" : "Cumul des éditions",
      delta: summary.speakersGrowthPct,
      color: "#34A853",
      icon: GraduationCap,
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="impact-kpis">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <article key={c.key} className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: c.color }} aria-hidden="true" />
            <div className="flex items-center justify-between gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8F9FA]"
                style={{ color: c.color === "#FBBC04" ? "#B06000" : c.color }}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight text-[#202124] sm:text-4xl">
              <AnimatedCounter value={c.value} />
            </p>
            <h3 className="mt-1 text-sm font-semibold text-[#202124]">{c.label}</h3>
            {c.hint && <p className="mt-0.5 text-xs text-[#5F6368]">{c.hint}</p>}
            {c.delta !== null && (
              <div className="mt-3">
                <DeltaPill value={c.delta} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

type MetricKey = "attendeesCount" | "eventsCount" | "membersCount";

const METRICS: { key: MetricKey; label: string; color: string }[] = [
  { key: "attendeesCount", label: "Participants", color: "#4285F4" },
  { key: "eventsCount", label: "Événements", color: "#34A853" },
  { key: "membersCount", label: "Membres", color: "#EA4335" },
];

function niceMax(v: number): number {
  if (v <= 0) return 10;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const s of steps) {
    if (s * pow >= v) return s * pow;
  }
  return 10 * pow;
}

function compactNumber(v: number): string {
  if (v >= 1000) {
    const k = v / 1000;
    return (Number.isInteger(k) ? String(k) : k.toFixed(1).replace(".", ",")) + " k";
  }
  return nf(v);
}

/** Graphique SVG léger : barres par année + courbe d'évolution, en couleurs GDG. */
export function ImpactChart({ editions }: { editions: ImpactEdition[] }) {
  const [metric, setMetric] = useState<MetricKey>("attendeesCount");
  const [active, setActive] = useState<number | null>(null);
  const reduced = usePrefersReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [width, setWidth] = useState(720);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(280, Math.round(el.clientWidth)));
    update();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return () => ro?.disconnect();
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => {
      ro?.disconnect();
      io.disconnect();
    };
  }, []);

  const meta = METRICS.find((m) => m.key === metric) ?? METRICS[0];
  const values = editions.map((e) => e[metric]);
  const max = niceMax(Math.max(...values, 0));

  const W = width;
  const H = W < 480 ? 260 : 320;
  const padL = W < 480 ? 40 : 52;
  const padR = 12;
  const padT = 28;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = Math.max(1, editions.length);
  const slot = plotW / n;
  const barW = Math.min(W < 480 ? 34 : 56, slot * 0.55);

  const points = editions.map((e, i) => {
    const v = e[metric];
    const x = padL + slot * i + slot / 2;
    const h = max > 0 ? (v / max) * plotH : 0;
    return { x, y: padT + plotH - h, h, v, year: e.year, label: e.label };
  });

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ t, v: max * t, y: padT + plotH - t * plotH }));
  const linePath = points.map((p, i) => (i === 0 ? "M" : "L") + p.x.toFixed(1) + " " + p.y.toFixed(1)).join(" ");
  const show = visible || reduced;

  const activePoint = active !== null ? points[active] : null;

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6" data-testid="impact-chart">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="impact-chart-title" className="text-lg font-bold text-[#202124] sm:text-xl">
            Évolution d&apos;une année sur l&apos;autre
          </h2>
          <p className="mt-1 text-sm text-[#5F6368]">Comparez {meta.label.toLowerCase()} par édition GDG Lomé.</p>
        </div>
        <div role="tablist" aria-label="Indicateur affiché" className="inline-flex max-w-full self-start rounded-full border border-[#E5E7EB] bg-[#F8F9FA] p-1">
          {METRICS.map((m) => {
            const selected = m.key === metric;
            return (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setMetric(m.key);
                  setActive(null);
                }}
                className={
                  "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm " +
                  (selected ? "border border-[#E5E7EB] bg-white text-[#202124]" : "border border-transparent text-[#5F6368] hover:text-[#202124]")
                }
              >
                <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: m.color }} aria-hidden="true" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={wrapRef} className="relative mt-5 w-full">
        <svg
          viewBox={"0 0 " + W + " " + H}
          width="100%"
          height={H}
          role="img"
          aria-labelledby="impact-chart-title"
          className="block max-w-full overflow-visible"
          onMouseLeave={() => setActive(null)}
        >
          {ticks.map((tk) => (
            <g key={tk.t}>
              <line x1={padL} x2={W - padR} y1={tk.y} y2={tk.y} stroke="#E5E7EB" strokeWidth={1} />
              <text x={padL - 8} y={tk.y + 4} textAnchor="end" fontSize={W < 480 ? 10 : 11} fill="#5F6368">
                {compactNumber(tk.v)}
              </text>
            </g>
          ))}
          {points.map((p, i) => (
            <g
              key={p.year}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(active === i ? null : i)}
              tabIndex={0}
              role="button"
              aria-label={p.year + " : " + nf(p.v) + " " + meta.label.toLowerCase()}
              style={{ outline: "none", cursor: "pointer" }}
            >
              <rect x={padL + slot * i} y={padT} width={slot} height={plotH} fill="transparent" />
              <rect
                x={p.x - barW / 2}
                y={show ? p.y : padT + plotH}
                width={barW}
                height={show ? p.h : 0}
                rx={Math.min(6, barW / 4)}
                fill={meta.color}
                opacity={active === null || active === i ? 1 : 0.55}
                style={{ transition: reduced ? "none" : "y 700ms ease-out, height 700ms ease-out, opacity 150ms" }}
              />
              <text
                x={p.x}
                y={Math.max(12, p.y - 8)}
                textAnchor="middle"
                fontSize={W < 480 ? 10 : 12}
                fontWeight={600}
                fill="#202124"
                opacity={show ? 1 : 0}
                style={{ transition: reduced ? "none" : "opacity 500ms ease-out 300ms" }}
              >
                {nf(p.v)}
              </text>
              <text x={p.x} y={H - 12} textAnchor="middle" fontSize={W < 480 ? 11 : 12} fill="#5F6368" fontWeight={500}>
                {p.year}
              </text>
            </g>
          ))}
          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#202124"
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={show ? 0.7 : 0}
              style={{ transition: reduced ? "none" : "opacity 500ms ease-out 400ms" }}
              pointerEvents="none"
            />
          )}
          {points.map((p) => (
            <circle key={"pt-" + p.year} cx={p.x} cy={p.y} r={3.5} fill="#FFFFFF" stroke="#202124" strokeWidth={1.5} opacity={show ? 1 : 0} pointerEvents="none" />
          ))}
        </svg>

        {activePoint && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs shadow-sm"
            style={{
              left: Math.min(Math.max((activePoint.x / W) * 100, 14), 86) + "%",
              top: Math.max(0, (activePoint.y / H) * 100 - 4) + "%",
            }}
          >
            <p className="font-semibold text-[#202124]">
              {activePoint.label} · {activePoint.year}
            </p>
            <p className="mt-0.5 text-[#5F6368]">
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: meta.color }} aria-hidden="true" />
              {nf(activePoint.v)} {meta.label.toLowerCase()}
            </p>
          </div>
        )}
      </div>

      {/* Tableau réservé aux lecteurs d'écran : le conteneur sr-only (absolu, 1 px, overflow hidden) évite tout débordement horizontal sur mobile. */}
      <div className="sr-only">
      <table>
        <caption>Données du graphique : {meta.label} par année</caption>
        <thead>
          <tr>
            <th>Année</th>
            <th>{meta.label}</th>
          </tr>
        </thead>
        <tbody>
          {editions.map((e) => (
            <tr key={e.year}>
              <td>{e.year}</td>
              <td>{e[metric]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

export function ImpactEditions({ editions }: { editions: ImpactEdition[] }) {
  const rows = useMemo(() => [...editions].sort((a, b) => b.year - a.year), [editions]);
  return (
    <section aria-labelledby="impact-editions-title" data-testid="impact-editions">
      <div className="mb-5">
        <h2 id="impact-editions-title" className="text-lg font-bold text-[#202124] sm:text-xl">
          Le détail édition par édition
        </h2>
        <p className="mt-1 text-sm text-[#5F6368]">Les chiffres clés et le temps fort de chaque année GDG Lomé.</p>
      </div>

      {/* Mobile : cartes */}
      <ul className="space-y-3 md:hidden">
        {rows.map((e) => (
          <li key={e.year} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-bold text-[#202124]">{e.year}</p>
                <p className="truncate text-xs text-[#5F6368]">{e.label}</p>
              </div>
              <DeltaPill value={e.attendeesGrowthPct} suffix="participants" />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              {[
                ["Membres", e.membersCount],
                ["Événements", e.eventsCount],
                ["Participants", e.attendeesCount],
                ["Speakers", e.speakersCount],
                ["Bénévoles", e.volunteersCount],
              ].map(([label, v]) => (
                <div key={String(label)} className="flex items-baseline justify-between gap-2 border-b border-[#F1F3F4] pb-1">
                  <dt className="text-xs text-[#5F6368]">{label}</dt>
                  <dd className="font-semibold tabular-nums text-[#202124]">{nf(Number(v))}</dd>
                </div>
              ))}
            </dl>
            {e.highlight && (
              <p className="mt-3 border-l-2 border-[#4285F4] pl-3 text-xs leading-relaxed text-[#3C4043]">{e.highlight}</p>
            )}
          </li>
        ))}
      </ul>

      {/* Desktop : tableau */}
      <div className="hidden overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#5F6368]">
            <tr>
              <th scope="col" className="px-5 py-3">Édition</th>
              <th scope="col" className="px-4 py-3 text-right">Membres</th>
              <th scope="col" className="px-4 py-3 text-right">Événements</th>
              <th scope="col" className="px-4 py-3 text-right">Participants</th>
              <th scope="col" className="px-4 py-3 text-right">Speakers</th>
              <th scope="col" className="px-4 py-3 text-right">Bénévoles</th>
              <th scope="col" className="px-5 py-3">Temps fort</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {rows.map((e) => (
              <tr key={e.year} className="align-top">
                <td className="px-5 py-4">
                  <p className="font-bold text-[#202124]">{e.year}</p>
                  <p className="text-xs text-[#5F6368]">{e.label}</p>
                </td>
                <td className="px-4 py-4 text-right tabular-nums text-[#202124]">{nf(e.membersCount)}</td>
                <td className="px-4 py-4 text-right tabular-nums text-[#202124]">{nf(e.eventsCount)}</td>
                <td className="px-4 py-4 text-right tabular-nums font-semibold text-[#202124]">
                  {nf(e.attendeesCount)}
                  {e.attendeesGrowthPct !== null && (
                    <span className={"block text-[11px] font-medium " + (e.attendeesGrowthPct >= 0 ? "text-[#1E8E3E]" : "text-[#C5221F]")}>
                      {formatImpactPct(e.attendeesGrowthPct)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-4 text-right tabular-nums text-[#202124]">{nf(e.speakersCount)}</td>
                <td className="px-4 py-4 text-right tabular-nums text-[#202124]">{nf(e.volunteersCount)}</td>
                <td className="max-w-xs px-5 py-4 text-xs leading-relaxed text-[#3C4043]">{e.highlight || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
