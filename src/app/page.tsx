"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { useSiteData } from "@/lib/store";
import { BEVY_PARTNERS, buildWhatsAppUrl } from "@/lib/seed-data";
import { categoryColors, formatDateFr, formatDayMonth } from "@/lib/format";
import { SlantedBrandBars, TunnelLines } from "@/components/TunnelDecor";

const DEVFEST_2027_TARGET = new Date("2027-11-27T08:30:00Z").getTime();

const EDITION_STEPS = [
  {
    year: "2026",
    label: "DEVFEST LOMÉ 2026",
    subtitle: "500+ participants · Blue Zone & Hôtel SARAKAWA",
    image: "/images/gallery/devfest-2026-01.webp",
    href: "/archives/2026",
    color: "#4285F4",
  },
  {
    year: "2026",
    label: "GOOGLE I/O EXTENDED 2026",
    subtitle: "Gemini, Android, Flutter & Web à Lomé",
    image: "/images/gallery/io-extended-2026-01.webp",
    href: "/galerie",
    color: "#34A853",
  },
  {
    year: "2025",
    label: "DEVFEST LOMÉ 2025",
    subtitle: "Conférences, codelabs et communauté builders",
    image: "/images/gallery/devfest-2025-01.webp",
    href: "/galerie",
    color: "#F9AB00",
  },
  {
    year: "2023",
    label: "DEVFEST LOMÉ 2023",
    subtitle: "21 intervenants · 10 sponsors officiels",
    image: "/images/gallery/devfest-2026-j2-02.webp",
    href: "/archives/2023",
    color: "#EA4335",
  },
];

const GALLERY_PREVIEW = [
  { src: "/images/gallery/devfest-2026-01.webp", alt: "Photo de groupe DevFest Lomé 2026" },
  { src: "/images/gallery/devfest-2026-j2-01.webp", alt: "DevFest Lomé 2026 Jour 2" },
  { src: "/images/gallery/io-extended-2026-01.webp", alt: "Google I/O Extended Lomé 2026" },
  { src: "/images/gallery/devfest-2025-01.webp", alt: "Communauté DevFest Lomé 2025" },
  { src: "/images/gallery/devfest-2026-j2-02.webp", alt: "Panel & networking DevFest 2026" },
  { src: "/images/gallery/io-extended-2026-02.webp", alt: "Session pratique Google I/O Extended" },
  { src: "/images/gallery/devfest-2025-02.webp", alt: "Ateliers DevFest Lomé 2025" },
  { src: "/images/gallery/devfest-2026-05.webp", alt: "Public DevFest Lomé 2026" },
];

function useCountdown(targetMs: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return { days: 341, hours: 23, mins: 12, secs: 45 };
  const diff = Math.max(0, targetMs - now);
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    mins: Math.floor((diff / (1000 * 60)) % 60),
    secs: Math.floor((diff / 1000) % 60),
  };
}

export default function HomePage() {
  const { settings, events, volunteers } = useSiteData();
  const countdown = useCountdown(DEVFEST_2027_TARGET);
  const [activeStep, setActiveStep] = useState(0);

  const upcomingEvents = useMemo(() => {
    const up = events
      .filter((e) => e.status === "upcoming")
      .sort((a, b) => a.date.localeCompare(b.date));
    const featured = up.filter((e) => e.featured);
    return (featured.length > 0 ? featured : up).slice(0, 3);
  }, [events]);

  const featuredLeads = useMemo(() => volunteers.slice(0, 5), [volunteers]);

  const prevStep = () =>
    setActiveStep((i) => (i - 1 + EDITION_STEPS.length) % EDITION_STEPS.length);
  const nextStep = () =>
    setActiveStep((i) => (i + 1) % EDITION_STEPS.length);

  const leftIdx = (activeStep - 1 + EDITION_STEPS.length) % EDITION_STEPS.length;
  const rightIdx = (activeStep + 1) % EDITION_STEPS.length;

  return (
    <div className="animate-fade-up">
      {/* 1. HERO — Exact Africa Power Platform architectural grid + perspective tunnel lines + slanted Google bars */}
      <section className="relative overflow-hidden apf-hero-grid border-b border-[var(--border)]">
        <TunnelLines />
        <SlantedBrandBars />

        <div className="cadre relative z-10 pt-10 pb-14 md:pt-16 md:pb-20">
          {/* Edition Pill */}
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink)] shadow-xs">
            <img
              src="/images/logos/gdg-mark.png"
              alt="GDG Lomé"
              loading="eager"
              className="h-4 w-auto"
            />
            <span>ÉDITION 2027 · LOMÉ, TOGO</span>
          </div>

          {/* Massive APF Display H1 */}
          <h1 className="hero-title mt-6 max-w-4xl">
            DevFest &amp; GDG
            <br />
            Lomé <span className="text-[#4285F4]">2027</span>
          </h1>

          <p className="mt-5 max-w-2xl text-lg md:text-xl font-bold text-[var(--title)] leading-snug">
            Destination Lomé — Ensemble, construisons l&apos;avenir technologique du Togo.
          </p>

          <p className="mt-3 max-w-xl text-sm md:text-base text-[var(--muted)] leading-relaxed">
            Rejoignez la communauté Google Developer Group Lomé tout au long de l&apos;année :
            Build with AI, Cloud Study Jams, meetups Flutter &amp; Firebase et la grande conférence
            annuelle DevFest Lomé.
          </p>

          {/* APF + Agora Tech clean pill CTAs */}
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            {settings.registrationActive ? (
              <a
                href={settings.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pill-cta bg-[#4285F4] text-white hover:bg-[#2b6ee0]"
              >
                <span>{settings.registrationLabel}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#4285F4]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold text-[var(--muted)]">
                {settings.registrationClosedLabel}
              </span>
            )}

            <Link
              href="/agenda"
              className="pill-cta border border-[var(--border)] bg-[var(--surface)] text-[var(--title)] hover:border-[#4285F4]"
            >
              <span>Explorer l&apos;agenda 2027</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1D1D1B] text-white">
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>

            <Link
              href="/archives/2026"
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-bold text-[#4285F4] hover:underline"
            >
              Découvrir l&apos;édition 2026
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Crisp 4-column Countdown Bar */}
          <div className="mt-10 max-w-xl">
            <p className="etiquette text-[var(--muted)] mb-3">
              CAP SUR DEVFEST LOMÉ 2027 · COMPTE À REBOURS
            </p>
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
              {[
                { val: countdown.days, label: "Jours", color: "#4285F4" },
                { val: countdown.hours, label: "Heures", color: "#EA4335" },
                { val: countdown.mins, label: "Min", color: "#F9AB00" },
                { val: countdown.secs, label: "Sec", color: "#34A853" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="card-surface rounded-2xl px-3 py-3.5 text-center"
                >
                  <p className="font-apf text-2xl sm:text-3xl font-extrabold text-[var(--title)]">
                    {String(item.val).padStart(2, "0")}
                  </p>
                  <p
                    className="etiquette mt-1 text-[10px] font-bold"
                    style={{ color: item.color }}
                  >
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. SIGNATURE APF 2-CARD SPLIT: Ambitions 2027 (White) + Retour DevFest 2026 (Dark + Slanted Bars) */}
      <section className="cadre py-12 md:py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left White Card */}
          <div className="card-surface rounded-[28px] p-7 md:p-9 flex flex-col justify-between">
            <div>
              <span className="etiquette text-[#4285F4] font-bold">
                CAP SUR LA NOUVELLE SAISON
              </span>
              <h2 className="section-title mt-2">
                Lomé 2027 — Nos ambitions
              </h2>
              <p className="mt-3 text-sm md:text-base text-[var(--muted)] leading-relaxed">
                Un calendrier continu de formations pratiques, de meetups mensuels et de
                codelabs ouverts à tous les talents tech du Togo et de la sous-région.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[var(--border)] pt-6">
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#4285F4]">500+</p>
                <p className="text-xs text-[var(--muted)] mt-1">Participants visés</p>
              </div>
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#EA4335]">20+</p>
                <p className="text-xs text-[var(--muted)] mt-1">Speakers &amp; mentors</p>
              </div>
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#F9AB00]">12</p>
                <p className="text-xs text-[var(--muted)] mt-1">Rendez-vous / an</p>
              </div>
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#34A853]">100%</p>
                <p className="text-xs text-[var(--muted)] mt-1">Open &amp; terrain</p>
              </div>
            </div>
          </div>

          {/* Right Dark Card (#1D1D1B + Slanted Google Bars) */}
          <div className="relative overflow-hidden rounded-[28px] bg-[#1D1D1B] text-white p-7 md:p-9 flex flex-col justify-between">
            <SlantedBrandBars subtle />
            <div className="relative z-10">
              <span className="etiquette text-[#F9AB00] font-bold">
                DEVFEST LOMÉ 2026
              </span>
              <h2 className="font-apf text-2xl md:text-3xl font-extrabold tracking-tight mt-2 text-white">
                Retour sur l&apos;édition 2026
              </h2>
              <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed max-w-lg">
                Deux journées mémorables à la Blue Zone (ex-Canal Olympia Midè) et à l&apos;Hôtel
                SARAKAWA autour de l&apos;IA, du Cloud, de l&apos;Agritech et du mobile.
              </p>
            </div>

            <div className="relative z-10 mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-6">
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="font-apf text-2xl font-extrabold text-[#8AB4F8]">500+</p>
                  <p className="text-xs text-slate-400">Participants</p>
                </div>
                <div>
                  <p className="font-apf text-2xl font-extrabold text-[#81C995]">14</p>
                  <p className="text-xs text-slate-400">Speakers</p>
                </div>
                <div>
                  <p className="font-apf text-2xl font-extrabold text-[#FDD663]">2 jours</p>
                  <p className="text-xs text-slate-400">Blue Zone &amp; SARAKAWA</p>
                </div>
              </div>
              <Link
                href="/archives/2026"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1D1D1B] hover:bg-slate-100 transition-colors"
              >
                Explorer l&apos;archive 2026
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SIGNATURE APF 3D PERSPECTIVE TUNNEL CAROUSEL — "Chaque édition, une étape" */}
      <section className="relative overflow-hidden py-12 md:py-16 border-y border-[var(--border)] bg-[var(--surface)]">
        <TunnelLines />
        <div className="cadre relative z-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="etiquette text-[#4285F4] font-bold">
              NOTRE HISTOIRE EN IMAGES
            </span>
            <h2 className="section-title mt-2">
              Chaque édition, une étape
            </h2>
          </div>

          <div className="apf-tunnel-track mt-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Left tilted card */}
            <Link
              href={EDITION_STEPS[leftIdx].href}
              className="hidden md:block md:col-span-3 apf-tunnel-card-left relative overflow-hidden rounded-2xl aspect-[16/10] border border-[var(--border)] shadow-md"
            >
              <img
                src={EDITION_STEPS[leftIdx].image}
                alt={EDITION_STEPS[leftIdx].label}
                loading="eager"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-4 flex flex-col justify-end">
                <span className="etiquette text-[10px] text-[#FDD663]">
                  {EDITION_STEPS[leftIdx].year}
                </span>
                <p className="font-apf text-sm font-bold text-white">
                  {EDITION_STEPS[leftIdx].label}
                </p>
              </div>
            </Link>

            {/* Center hero card */}
            <Link
              href={EDITION_STEPS[activeStep].href}
              className="md:col-span-6 apf-tunnel-card-center relative overflow-hidden rounded-[24px] aspect-[16/10] border-2 border-[#4285F4]/30 shadow-xl"
            >
              <img
                src={EDITION_STEPS[activeStep].image}
                alt={EDITION_STEPS[activeStep].label}
                loading="eager"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-6 flex flex-col justify-end">
                <span
                  className="inline-flex w-fit rounded-full px-3 py-1 text-[11px] font-bold text-white mb-2"
                  style={{ backgroundColor: EDITION_STEPS[activeStep].color }}
                >
                  ÉDITION {EDITION_STEPS[activeStep].year}
                </span>
                <h3 className="font-apf text-xl md:text-2xl font-extrabold text-white">
                  {EDITION_STEPS[activeStep].label}
                </h3>
                <p className="text-xs md:text-sm text-slate-200 mt-1">
                  {EDITION_STEPS[activeStep].subtitle}
                </p>
              </div>
            </Link>

            {/* Right tilted card */}
            <Link
              href={EDITION_STEPS[rightIdx].href}
              className="hidden md:block md:col-span-3 apf-tunnel-card-right relative overflow-hidden rounded-2xl aspect-[16/10] border border-[var(--border)] shadow-md"
            >
              <img
                src={EDITION_STEPS[rightIdx].image}
                alt={EDITION_STEPS[rightIdx].label}
                loading="eager"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-4 flex flex-col justify-end">
                <span className="etiquette text-[10px] text-[#8AB4F8]">
                  {EDITION_STEPS[rightIdx].year}
                </span>
                <p className="font-apf text-sm font-bold text-white">
                  {EDITION_STEPS[rightIdx].label}
                </p>
              </div>
            </Link>
          </div>

          <div className="mt-7 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={prevStep}
              aria-label="Édition précédente"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--title)] hover:border-[#4285F4] hover:text-[#4285F4] cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <Link
              href="/archives"
              className="rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2b6ee0] transition-colors"
            >
              Toutes les archives
            </Link>
            <button
              type="button"
              onClick={nextStep}
              aria-label="Édition suivante"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--title)] hover:border-[#4285F4] hover:text-[#4285F4] cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. PROCHAINS RENDEZ-VOUS (Event Posters — manageable from Admin!) */}
      <section className="cadre py-14 md:py-18">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="legende">CALENDRIER GDG LOMÉ</span>
            <h2 className="section-title mt-2">Prochains rendez-vous</h2>
          </div>
          <Link
            href="/agenda"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--title)] hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
          >
            <Calendar className="h-3.5 w-3.5 text-[#4285F4]" />
            Voir l&apos;agenda complet
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {upcomingEvents.map((ev) => {
            const st = categoryColors(ev.category);
            const dm = formatDayMonth(ev.date);
            return (
              <Link
                key={ev.id}
                href={`/agenda/${ev.slug}`}
                className="card-surface group rounded-2xl overflow-hidden flex flex-col transition-transform hover:-translate-y-1"
              >
                {/* Event Poster (Affiche) */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#121722]">
                  <img
                    src={ev.image}
                    alt={`Affiche ${ev.title}`}
                    loading="eager"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 right-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                    {dm.day} {dm.month}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="etiquette rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: st.bg, color: st.text }}
                    >
                      {ev.category}
                    </span>
                    <span className="text-xs font-medium text-[var(--muted)]">
                      {ev.format}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-xl font-extrabold uppercase tracking-tight text-[var(--title)] group-hover:text-[#4285F4] transition-colors">
                    {ev.title}
                  </h3>

                  <p className="mt-2 text-xs text-[var(--muted)] line-clamp-2">
                    {ev.subtitle || ev.description}
                  </p>

                  <div className="mt-auto pt-4 space-y-1.5 border-t border-[var(--border)] text-xs text-[var(--muted)]">
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#4285F4] shrink-0" />
                      {formatDateFr(ev.date)} · {ev.startTime}–{ev.endTime}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#EA4335] shrink-0" />
                      <span className="truncate">{ev.venue}</span>
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. APF 3-PILLAR SECTION — "Une communauté pour l'avenir tech du Togo" */}
      <section className="cadre pb-14">
        <div className="text-center max-w-2xl mx-auto">
          <span className="etiquette text-[#4285F4] font-bold">NOTRE MISSION</span>
          <h2 className="section-title mt-2">
            Une communauté pour{" "}
            <span className="text-[#4285F4]">l&apos;avenir tech</span> du Togo
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              num: "01",