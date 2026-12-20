"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  History,
  List,
  MapPin,
} from "lucide-react";
import { useSiteData } from "@/lib/store";
import {
  categoryColor,
  formatMonthYear,
  formatShortDateParts,
  parseDateLocal,
} from "@/lib/format";
import type { EventItem } from "@/lib/types";

type TabMode = "liste" | "mois" | "passes";

const WEEKDAYS_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const MONTHS_FR = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

export default function AgendaPage() {
  const { events } = useSiteData();
  const [tab, setTab] = useState<TabMode>("liste");
  const [themeFilter, setThemeFilter] = useState<string>("Tous");
  const [pastYearFilter, setPastYearFilter] = useState<string>("Toutes");
  const [pastFormatFilter, setPastFormatFilter] = useState<string>("Tous");

  // Month calendar state (default Jan 2027 so upcoming events show right away)
  const [calYear, setCalYear] = useState(2027);
  const [calMonth, setCalMonth] = useState(0); // 0 = Jan

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => e.status === "upcoming")
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const pastEvents = useMemo(
    () =>
      events
        .filter((e) => e.status === "past")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [events]
  );

  const allThemes = useMemo(() => {
    const set = new Set<string>();
    upcomingEvents.forEach((e) => e.themes.forEach((t) => set.add(t)));
    return ["Tous", ...Array.from(set)];
  }, [upcomingEvents]);

  const filteredUpcoming = useMemo(() => {
    if (themeFilter === "Tous") return upcomingEvents;
    return upcomingEvents.filter((e) => e.themes.includes(themeFilter));
  }, [upcomingEvents, themeFilter]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, EventItem[]>();
    filteredUpcoming.forEach((evt) => {
      const key = formatMonthYear(evt.date);
      const list = groups.get(key) || [];
      list.push(evt);
      groups.set(key, list);
    });
    return Array.from(groups.entries());
  }, [filteredUpcoming]);

  const pastYears = useMemo(() => {
    const set = new Set(pastEvents.map((e) => e.date.slice(0, 4)));
    return ["Toutes", ...Array.from(set).sort().reverse()];
  }, [pastEvents]);

  const pastFormats = useMemo(() => {
    const set = new Set(pastEvents.map((e) => e.category));
    return ["Tous", ...Array.from(set)];
  }, [pastEvents]);

  const filteredPast = useMemo(() => {
    return pastEvents.filter((e) => {
      if (pastYearFilter !== "Toutes" && !e.date.startsWith(pastYearFilter)) {
        return false;
      }
      if (pastFormatFilter !== "Tous" && e.category !== pastFormatFilter) {
        return false;
      }
      return true;
    });
  }, [pastEvents, pastYearFilter, pastFormatFilter]);

  // Calendar grid builder
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { day: number | null; iso?: string; events: EventItem[] }[] =
      [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, events: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      const dayEvents = events.filter((e) => e.date === iso);
      cells.push({ day: d, iso, events: dayEvents });
    }
    return cells;
  }, [calYear, calMonth, events]);

  const monthEventsList = useMemo(() => {
    const prefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
    return events
      .filter((e) => e.date.startsWith(prefix))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [calYear, calMonth, events]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up">
      {/* Agora Tech dark rounded header banner (28px radius, crisp Google shapes, no blurry glow) */}
      <section className="relative overflow-hidden rounded-[28px] bg-[#111827] text-white px-6 py-8 md:px-10 md:py-10">
        {/* Subtle geometric Google accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full border-[18px] border-[#4285F4]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-10 h-20 w-20 rounded-full bg-[#F9AB00]"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#F9AB00]">
              <span className="h-[2px] w-7 bg-[#F9AB00]" />
              GDG LOMÉ · CALENDRIER ANNUEL
            </span>
            <h1 className="condensed-banner-title text-5xl md:text-6xl mt-3">
              L&apos;<span className="text-[#8AB4F8]">AGENDA</span>
            </h1>
            <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
              {tab === "passes"
                ? "Tous les événements déjà tenus par GDG Lomé : comptes rendus, photos, programmes et intervenants."
                : "Conférences DevFest, Build with AI, Cloud Study Jams et meetups mensuels de la communauté GDG Lomé."}
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3">
            {/* 3 pill tabs */}
            <div
              role="tablist"
              aria-label="Vue de l'agenda"
              className="inline-flex items-center rounded-full bg-white/10 p-1.5 gap-1"
            >
              {(
                [
                  { id: "liste", label: "Liste", icon: List },
                  { id: "mois", label: "Mois", icon: CalendarIcon },
                  { id: "passes", label: "Passés", icon: History },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? "bg-white text-[#111827]"
                        : "text-slate-200 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <a
              href="/api/agenda.ics"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#F9AB00]" />
              S&apos;abonner à l&apos;agenda (iCal)
            </a>
          </div>
        </div>
      </section>

      {/* TAB 1: LISTE */}
      {tab === "liste" && (
        <section className="mt-8 space-y-8">
          {/* Theme filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            {allThemes.map((t) => {
              const active = themeFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setThemeFilter(t)}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "#4285F4" : "var(--surface)",
                    borderColor: active ? "#4285F4" : "var(--border)",
                    color: active ? "#FFFFFF" : "var(--ink)",
                  }}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {groupedByMonth.length === 0 ? (
            <div className="rounded-2xl p-8 text-center card-surface">
              <p style={{ color: "var(--muted)" }}>
                Aucun rendez-vous à venir pour ce thème.
              </p>
            </div>
          ) : (
            groupedByMonth.map(([monthLabel, monthEvents]) => (
              <div key={monthLabel} className="space-y-4">
                <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: "var(--border)" }}>
                  <h2
                    className="text-lg font-bold tracking-tight"
                    style={{ color: "var(--title)" }}
                  >
                    {monthLabel}
                  </h2>
                  <span className="etiquette" style={{ color: "var(--muted)" }}>
                    {monthEvents.length} rendez-vous
                  </span>
                </div>

                <div className="space-y-4">
                  {monthEvents.map((evt) => {
                    const dt = formatShortDateParts(evt.date);
                    const colors = categoryColor(evt.category);
                    const ratio =
                      evt.capacity && evt.registered
                        ? Math.min(100, Math.round((evt.registered / evt.capacity) * 100))
                        : null;

                    return (
                      <div
                        key={evt.id}
                        className="grid grid-cols-1 md:grid-cols-[84px_1fr] gap-3 md:gap-5 items-start"
                      >
                        {/* Sticky date pill on desktop */}
                        <div
                          className="md:sticky md:top-24 flex md:flex-col items-center justify-center gap-2 md:gap-0 rounded-2xl border px-3 py-2 md:py-3 text-center"
                          style={{
                            backgroundColor: "var(--surface)",
                            borderColor: "var(--border)",
                          }}
                        >
                          <span
                            className="font-display text-2xl md:text-3xl font-extrabold leading-none"
                            style={{ color: "var(--title)" }}
                          >
                            {dt.dayNum}
                          </span>
                          <span className="etiquette text-[#4285F4] font-semibold">
                            {dt.monthShort}
                          </span>
                        </div>

                        {/* Event row card with Google-color left bar */}
                        <Link
                          href={`/agenda/${evt.slug}`}
                          className="group relative flex flex-col sm:flex-row overflow-hidden rounded-2xl card-surface hover:border-[#4285F4] transition-all"
                        >
                          <div
                            className="h-1.5 sm:h-auto sm:w-1.5 shrink-0"
                            style={{ backgroundColor: colors.bar }}
                          />

                          <div className="flex-1 p-5 flex flex-col justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className="etiquette rounded-full px-2.5 py-0.5 font-semibold"
                                style={{
                                  backgroundColor: colors.pillBg,
                                  color: colors.pillText,
                                }}
                              >
                                {evt.category}
                              </span>
                              <span
                                className="inline-flex items-center gap-1 font-medium"
                                style={{ color: "var(--muted)" }}
                              >
                                <Clock className="h-3.5 w-3.5" />
                                {evt.startTime}–{evt.endTime}
                              </span>
                              <span
                                className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                                style={{
                                  borderColor: "var(--border)",
                                  color: "var(--muted)",
                                }}
                              >
                                {evt.format}
                              </span>
                            </div>

                            <div>
                              <h3
                                className="font-display text-2xl sm:text-[1.7rem] font-extrabold uppercase leading-tight group-hover:text-[#4285F4] transition-colors"
                                style={{ color: "var(--title)" }}
                              >
                                {evt.title}
                              </h3>
                              <p
                                className="mt-1 text-sm inline-flex items-center gap-1.5"
                                style={{ color: "var(--muted)" }}
                              >
                                <MapPin className="h-3.5 w-3.5 text-[#EA4335] shrink-0" />
                                {evt.venue}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="flex flex-wrap gap-1.5">
                                {evt.themes.map((th) => (
                                  <span
                                    key={th}
                                    className="rounded-md px-2 py-0.5 text-xs font-medium"
                                    style={{
                                      backgroundColor: "var(--surface-subtle)",
                                      color: "var(--muted)",
                                    }}
                                  >
                                    {th}
                                  </span>
                                ))}
                              </div>

                              {ratio !== null && (
                                <div className="flex items-center gap-2 text-xs">
                                  <div
                                    className="h-1.5 w-20 overflow-hidden rounded-full"
                                    style={{
                                      backgroundColor: "var(--surface-subtle)",
                                    }}
                                  >
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${ratio}%`,
                                        backgroundColor: colors.bar,
                                      }}
                                    />
                                  </div>
                                  <span style={{ color: "var(--muted)" }}>
                                    {evt.registered}/{evt.capacity}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="sm:w-44 md:w-52 shrink-0 flex items-center justify-between sm:justify-end relative">
                            <img
                              src={evt.image}
                              alt={evt.title}
                              className="hidden sm:block h-full w-full object-cover"
                            />
                            <span className="sm:hidden px-5 pb-4 inline-flex items-center gap-1 text-xs font-semibold text-[#4285F4]">
                              Voir les détails <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 2: MOIS */}
      {tab === "mois" && (
        <section className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              className="text-2xl font-bold tracking-tight"
              style={{ color: "var(--title)" }}
            >
              {MONTHS_FR[calMonth]} {calYear}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Mois précédent"
                className="flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface)",
                }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalYear(now.getFullYear());
                  setCalMonth(now.getMonth());
                }}
                className="rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface)",
                }}
              >
                Aujourd&apos;hui
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Mois suivant"
                className="flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface)",
                }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Desktop 7-column calendar grid */}
          <div className="hidden md:block overflow-hidden rounded-2xl card-surface">
            <div
              className="grid grid-cols-7 border-b text-center py-2.5 text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: "var(--border)",
                color: "var(--muted)",
              }}
            >
              {WEEKDAYS_SHORT.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {calendarDays.map((cell, idx) => {
                const isWeekend = idx % 7 === 5 || idx % 7 === 6;
                const isToday = cell.iso === todayIso;
                return (
                  <div
                    key={idx}
                    className="min-h-[110px] border-b border-r p-2.5 flex flex-col gap-1.5"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: isWeekend
                        ? "var(--surface-subtle)"
                        : "var(--surface)",
                    }}
                  >
                    {cell.day !== null && (
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                          isToday ? "bg-[#4285F4] text-white" : ""
                        }`}
                        style={
                          isToday ? undefined : { color: "var(--ink)" }
                        }
                      >
                        {cell.day}
                      </span>
                    )}

                    {cell.events.map((evt) => {
                      const colors = categoryColor(evt.category);
                      return (
                        <Link
                          key={evt.id}
                          href={`/agenda/${evt.slug}`}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold leading-snug line-clamp-2 hover:opacity-90 transition-opacity"
                          style={{
                            backgroundColor: colors.pillBg,
                            color: colors.pillText,
                            borderLeft: `3px solid ${colors.bar}`,
                          }}
                        >
                          {evt.startTime} · {evt.title}
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile active-day list */}
          <div className="md:hidden space-y-3">
            {monthEventsList.length === 0 ? (
              <div className="rounded-2xl p-6 text-center card-surface">
                <p className="text-sm" style={{ color: "var(--muted)" }}>
                  Aucun événement prévu en {MONTHS_FR[calMonth]} {calYear}.
                </p>
              </div>
            ) : (
              monthEventsList.map((evt) => {
                const dt = formatShortDateParts(evt.date);
                const colors = categoryColor(evt.category);
                return (
                  <Link
                    key={evt.id}
                    href={`/agenda/${evt.slug}`}
                    className="flex items-center gap-3.5 rounded-2xl p-4 card-surface"
                    style={{ borderLeft: `4px solid ${colors.bar}` }}
                  >
                    <div className="text-center shrink-0 w-12">
                      <p className="font-display text-2xl font-extrabold leading-none">
                        {dt.dayNum}
                      </p>
                      <p className="etiquette text-[#4285F4]">{dt.monthShort}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate" style={{ color: "var(--title)" }}>
                        {evt.title}
                      </p>
                      <p className="text-xs mt-0.5 truncate" style={{ color: "var(--muted)" }}>
                        {evt.startTime}–{evt.endTime} · {evt.venue}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#4285F4] shrink-0" />
                  </Link>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 3: PASSÉS */}
      {tab === "passes" && (
        <section className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {pastYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setPastYearFilter(y)}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor:
                      pastYearFilter === y ? "#4285F4" : "var(--surface)",
                    borderColor:
                      pastYearFilter === y ? "#4285F4" : "var(--border)",
                    color: pastYearFilter === y ? "#FFFFFF" : "var(--ink)",
                  }}
                >
                  {y}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {pastFormats.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPastFormatFilter(f)}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor:
                      pastFormatFilter === f ? "#111827" : "var(--surface)",
                    borderColor:
                      pastFormatFilter === f ? "#111827" : "var(--border)",
                    color: pastFormatFilter === f ? "#FFFFFF" : "var(--ink)",
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {filteredPast.map((evt) => {
              const dt = formatShortDateParts(evt.date);
              const colors = categoryColor(evt.category);
              return (
                <Link
                  key={evt.id}
                  href={`/agenda/${evt.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl card-surface hover:-translate-y-0.5 transition-all"
                >
                  <div className="aspect-[16/9] overflow-hidden relative">
                    <img
                      src={evt.image}
                      alt={evt.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span
                      className="etiquette absolute top-3 left-3 rounded-full px-2.5 py-1 font-semibold"
                      style={{
                        backgroundColor: colors.pillBg,
                        color: colors.pillText,
                      }}
                    >
                      {evt.category}
                    </span>
                  </div>
                  <div className="p-5 flex flex-1 flex-col gap-2.5">
                    <p className="etiquette" style={{ color: "var(--muted)" }}>
                      {dt.full}
                    </p>
                    <h3
                      className="font-display text-2xl font-extrabold uppercase leading-tight group-hover:text-[#4285F4] transition-colors"
                      style={{ color: "var(--title)" }}
                    >
                      {evt.title}
                    </h3>
                    <p
                      className="text-sm line-clamp-2"
                      style={{ color: "var(--muted)" }}
                    >
                      {evt.description}
                    </p>

                    {evt.recapTags && (
                      <div className="mt-auto pt-3 flex flex-wrap gap-1.5">
                        {evt.recapTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#E6F4EA] text-[#137333] px-2.5 py-0.5 text-[11px] font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
