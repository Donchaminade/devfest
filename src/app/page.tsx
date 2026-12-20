"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { useSiteData } from "@/lib/store";
import { BEVY_PARTNERS, DEFAULT_SITE_SETTINGS } from "@/lib/seed-data";
import { categoryColor, formatShortDateParts } from "@/lib/format";
import { TunnelLines } from "@/components/TunnelDecor";
import { BrandBars } from "@/components/apf/BrandBars";
import { EditionsCylinder } from "@/components/apf/EditionsCylinder";
import { MazeGallery } from "@/components/apf/MazeGallery";
import type { HomeCtaButton } from "@/lib/types";

const DEVFEST_2027_TARGET = new Date("2027-11-27T08:30:00Z").getTime();

const EDITION_SLIDES = [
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
    label: "GOOGLE I/O EXTENDED",
    subtitle: "Gemini, Android, Flutter & Web à Lomé",
    image: "/images/gallery/io-extended-2026-01.webp",
    href: "/galerie",
    color: "#34A853",
  },
  {
    year: "2025",
    label: "DEVFEST LOMÉ 2025",
    subtitle: "Conférences, codelabs & communauté builders",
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

const HOME_MAZE_PHOTOS = [
  { id: "m1", src: "/images/gallery/devfest-2026-01.webp", caption: "Photo de groupe DevFest Lomé 2026 (Blue Zone)" },
  { id: "m2", src: "/images/gallery/devfest-2026-j2-01.webp", caption: "DevFest Lomé 2026 · Jour 2 Hôtel SARAKAWA" },
  { id: "m3", src: "/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026" },
  { id: "m4", src: "/images/gallery/devfest-2025-01.webp", caption: "Communauté DevFest Lomé 2025" },
  { id: "m5", src: "/images/gallery/devfest-2026-j2-02.webp", caption: "Networking & panel Agritech DevFest 2026" },
  { id: "m6", src: "/images/gallery/io-extended-2026-02.webp", caption: "Codelabs pratiques Google I/O Extended" },
  { id: "m7", src: "/images/gallery/devfest-2025-02.webp", caption: "Ateliers techniques DevFest Lomé 2025" },
  { id: "m8", src: "/images/gallery/devfest-2026-05.webp", caption: "Public & salle comble DevFest Lomé 2026" },
];

function useCountdown(targetMs: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return { days: 341, hours: 22, mins: 18, secs: 40 };
  const diff = Math.max(0, targetMs - now);
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    mins: Math.floor((diff / (1000 * 60)) % 60),
    secs: Math.floor((diff / 1000) % 60),
  };
}

function CtaLink({
  cta,
  className,
  children,
}: {
  cta: HomeCtaButton;
  className: string;
  children: React.ReactNode;
}) {
  const isExternal = cta.openInNewTab || /^https?:///i.test(cta.url);
  if (isExternal) {
    return (
      <a
        href={cta.url}
        target={cta.openInNewTab ? "_blank" : undefined}
        rel={cta.openInNewTab ? "noopener noreferrer" : undefined}
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={cta.url || "/"} className={className}>
      {children}
    </Link>
  );
}

export default function HomePage() {
  const { settings, events, volunteers } = useSiteData();
  const countdown = useCountdown(DEVFEST_2027_TARGET);

  const ctas = settings.homeCtas && settings.homeCtas.length > 0
    ? settings.homeCtas
    : DEFAULT_SITE_SETTINGS.homeCtas!;

  const findCta = (id: string) => ctas.find((c) => c.id === id);
  const heroPrimary = findCta("hero_primary");
  const heroSecondary = findCta("hero_secondary");
  const heroTertiary = findCta("hero_tertiary");
  const bannerPrimary = findCta("banner_primary");
  const bannerSecondary = findCta("banner_secondary");

  const upcomingEvents = useMemo(() => {
    const up = events
      .filter((e) => e.status === "upcoming")
      .sort((a, b) => a.date.localeCompare(b.date));
    const featured = up.filter((e) => e.featured);
    return (featured.length > 0 ? featured : up).slice(0, 3);
  }, [events]);

  const featuredLeads = useMemo(() => volunteers.slice(0, 5), [volunteers]);

  return (
    <div className="animate-fade-up">
      {/* 1. HERO — identique au Hero Africa Power Platform, couleurs GDG */}
      <section
        id="hero"
        className="relative flex min-h-[calc(100svh-4.5rem)] items-center overflow-hidden bg-[var(--bg)] pb-24 pt-8 md:pt-12 lg:min-h-[calc(100svh-5rem)]"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <span className="apf-orb apf-orb-red" style={{ top: "-10%", left: "-8%" }} />
          <span className="apf-orb apf-orb-blue" style={{ bottom: "-15%", right: "-6%" }} />
          <span className="apf-orb apf-orb-yellow" style={{ top: "35%", left: "55%" }} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-hero-grid opacity-70" aria-hidden="true" />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/2 hidden lg:block"
        >
          <BrandBars three className="h-[78vh] max-h-[760px] w-auto opacity-90" animated />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-start px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--ink)]/[0.04] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.28em] text-[var(--ink)]">
            <span className="flex items-end gap-[3px]" aria-hidden="true">
              <i className="block h-2.5 w-[3px] -skew-x-[18deg] rounded-[1px] bg-[#F9AB00]" />
              <i className="block h-3 w-[3px] -skew-x-[18deg] rounded-[1px] bg-[#4285F4]" />
              <i className="block h-2 w-[3px] -skew-x-[18deg] rounded-[1px] bg-[#EA4335]" />
            </span>
            ÉDITION 2027 · LOMÉ, TOGO
          </div>

          <h1 className="hero-title mt-7 max-w-5xl">
            DevFest &amp; GDG
            <br />
            Lomé <span className="text-[#4285F4]">2027</span>
          </h1>

          <p className="mt-6 max-w-2xl font-apf text-lg font-semibold leading-snug text-[var(--title)] md:text-2xl">
            Destination Lomé — Ensemble, construisons l&apos;avenir technologique du Togo.
          </p>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--muted)] md:text-lg">
            Rejoignez la communauté Google Developer Group Lomé tout au long de l&apos;année :
            Build with AI, Cloud Study Jams, meetups Flutter &amp; Firebase et la grande conférence
            annuelle DevFest Lomé.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            {heroPrimary && heroPrimary.enabled && settings.registrationActive && (
              <CtaLink
                cta={heroPrimary}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#4285F4] px-7 py-3.5 text-sm font-bold tracking-wide text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2b6ee0]"
              >
                {heroPrimary.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </CtaLink>
            )}

            {heroPrimary && (!heroPrimary.enabled || !settings.registrationActive) && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3.5 text-sm font-semibold text-[var(--muted)]">
                {settings.registrationClosedLabel}
              </span>
            )}

            {heroSecondary && heroSecondary.enabled && (
              <CtaLink
                cta={heroSecondary}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--ink)]/15 bg-[var(--surface)]/70 px-7 py-3.5 text-sm font-bold tracking-wide text-[var(--title)] transition-all duration-300 hover:bg-[var(--ink)] hover:text-[var(--surface)]"
              >
                {heroSecondary.label}
              </CtaLink>
            )}

            {heroTertiary && heroTertiary.enabled && (
              <CtaLink
                cta={heroTertiary}
                className="inline-flex items-center gap-2 self-center px-2 text-sm font-bold text-[#4285F4] transition-[gap] hover:gap-3"
              >
                {heroTertiary.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </CtaLink>
            )}
          </div>

          <div className="mt-12 w-full max-w-2xl">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-[var(--muted)]">
              Le compte à rebours est lancé
            </p>
            <div className="grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-label="Compte à rebours DevFest Lomé 2027">
              {[
                { val: countdown.days, label: "Jours" },
                { val: countdown.hours, label: "Heures" },
                { val: countdown.mins, label: "Minutes" },
                { val: countdown.secs, label: "Secondes" },
              ].map((item, i, arr) => (
                <div
                  key={item.label}
                  className="relative flex flex-col items-center rounded-2xl border border-[var(--border)] bg-white/75 px-2 py-4 sm:py-5"
                >
                  <span className="font-apf text-3xl font-bold tabular-nums text-[var(--title)] sm:text-5xl">
                    {String(item.val).padStart(2, "0")}
                  </span>
                  <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--muted)] sm:text-[10px]">
                    {item.label}
                  </span>
                  {i < arr.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-2 top-1/2 hidden -translate-y-1/2 font-apf text-xl text-[#4285F4] sm:-right-2.5 sm:block"
                    >
                      :
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <a
          href="#ambitions"
          aria-label="Faire défiler vers la suite"
          className="apf-scroll-hint"
        >
          <span />
        </a>
      </section>

      {/* 2. APF 2-CARD SPLIT: Ambitions 2027 + Retour DevFest 2026 */}
      <section id="ambitions" className="cadre py-12 md:py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
                <p className="text-xs text-[var(--muted)] mt-1">Participants</p>
              </div>
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#EA4335]">20+</p>
                <p className="text-xs text-[var(--muted)] mt-1">Speakers</p>
              </div>
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#F9AB00]">12</p>
                <p className="text-xs text-[var(--muted)] mt-1">Meetups / an</p>
              </div>
              <div>
                <p className="font-apf text-2xl md:text-3xl font-extrabold text-[#34A853]">100%</p>
                <p className="text-xs text-[var(--muted)] mt-1">Open &amp; terrain</p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[28px] bg-[#1D1D1B] text-white p-7 md:p-9 flex flex-col justify-between">
            <div className="pointer-events-none absolute -right-4 bottom-0 opacity-25">
              <BrandBars className="h-44 w-auto" />
            </div>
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

      {/* 3. EXACT APF 3D ROTATING CYLINDER — "Chaque édition, une étape" */}
      <section className="relative overflow-hidden py-12 md:py-16 border-y border-[var(--border)] bg-[var(--surface)]/80">
        <TunnelLines />
        <div className="cadre relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="etiquette text-[#4285F4] font-bold">
              NOTRE HISTOIRE EN IMAGES
            </span>
            <h2 className="section-title mt-2">
              Chaque édition, une étape
            </h2>
          </div>

          <EditionsCylinder slides={EDITION_SLIDES} />
        </div>
      </section>

      {/* 4. PROCHAINS RENDEZ-VOUS (Event Posters — manageable from Admin) */}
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
            const st = categoryColor(ev.category);
            const dm = formatShortDateParts(ev.date);
            return (
              <Link
                key={ev.id}
                href={`/agenda/${ev.slug}`}
                className="card-surface group rounded-2xl overflow-hidden flex flex-col transition-transform hover:-translate-y-1"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#121722]">
                  <img
                    src={ev.image}
                    alt={`Affiche ${ev.title}`}
                    loading="eager"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 right-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                    {dm.dayNum} {dm.monthShort}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="etiquette rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: st.pillBg, color: st.pillText }}
                    >
                      {ev.category}
                    </span>
                    <span className="text-xs font-medium text-[var(--muted)]">
                      {ev.format}
                    </span>
                  </div>

                  <h3 className="mt-3 font-apf text-base font-extrabold tracking-tight text-[var(--title)] group-hover:text-[#4285F4] transition-colors">
                    {ev.title}
                  </h3>

                  <p className="mt-2 text-xs text-[var(--muted)] line-clamp-2">
                    {ev.subtitle || ev.description}
                  </p>

                  <div className="mt-auto pt-4 space-y-1.5 border-t border-[var(--border)] text-xs text-[var(--muted)]">
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#4285F4] shrink-0" />
                      {dm.full} · {ev.startTime}–{ev.endTime}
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

      {/* 5. APF 3-PILLAR SECTION */}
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
            { num: "01", title: "Éduquer", desc: "Ateliers pratiques IA, Cloud, Android et Flutter pour passer de l'idée au produit réel.", color: "#F9AB00" },
            { num: "02", title: "Connecter", desc: "Réunir développeurs, étudiants, designers et entreprises tech chaque mois à Lomé.", color: "#4285F4" },
            { num: "03", title: "Impacter", desc: "Encourager des solutions locales en Agritech, FinTech et services publics numériques.", color: "#34A853" },
          ].map((p) => (
            <div key={p.num} className="card-surface relative overflow-hidden rounded-2xl p-6">
              <div
                aria-hidden="true"
                className="absolute right-4 top-4 h-7 w-2.5 -skew-x-12 rounded-xs"
                style={{ backgroundColor: p.color }}
              />
              <span className="etiquette text-[var(--muted)]">{p.num}</span>
              <h3 className="font-apf text-xl font-extrabold text-[var(--title)] mt-2">
                {p.title}
              </h3>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. DARK EDITORIAL SECTION — Les bâtisseurs de GDG Lomé */}
      <section className="apf-section-dark relative overflow-hidden py-14 md:py-18">
        <TunnelLines dark />
        <div className="cadre relative z-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="etiquette text-[#FDD663] font-bold">
                ÉQUIPE &amp; BÉNÉVOLES
              </span>
              <h2 className="font-apf text-2xl md:text-4xl font-extrabold text-white mt-2">
                Les <span className="text-[#8AB4F8]">bâtisseurs</span> de la communauté
              </h2>
            </div>
            <Link
              href="/benevoles"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <Users className="h-3.5 w-3.5" />
              Voir toute l&apos;équipe
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {featuredLeads.map((lead) => (
              <Link
                key={lead.id}
                href={`/benevoles/${lead.slug}`}
                className="group rounded-2xl border border-white/10 bg-white/5 p-4 text-center hover:border-[#4285F4] hover:bg-white/10 transition-colors"
              >
                <img
                  src={lead.photo}
                  alt={lead.name}
                  loading="eager"
                  className="mx-auto h-20 w-20 rounded-full object-cover border-2 border-white/20 group-hover:border-[#4285F4]"
                />
                <p className="mt-3 text-sm font-bold text-white leading-tight">{lead.name}</p>
                <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{lead.role}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. EXACT APF MAZE GALLERY (irregular tiles + colored orthogonal SVG corridors!) */}
      <section className="cadre py-14 md:py-18">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="legende">INSTANTS GDG LOMÉ</span>
            <h2 className="section-title mt-2">La communauté en images</h2>
          </div>
          <Link
            href="/galerie"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4285F4] hover:underline"
          >
            Ouvrir la galerie complète
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <MazeGallery photos={HOME_MAZE_PHOTOS} />
      </section>

      {/* 8. SPONSORS & PARTENAIRES — Exact APF Marquee + Grid (all 13 real Bevy logos eager) */}
      <section className="cadre pb-14">
        <div className="text-center max-w-2xl mx-auto">
          <span className="etiquette text-[#4285F4] font-bold">
            ILS RENDENT L&apos;AVENTURE POSSIBLE
          </span>
          <h2 className="section-title mt-2">Sponsors &amp; Partenaires GDG Lomé</h2>
        </div>

        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {BEVY_PARTNERS.map((partner) => (
            <div
              key={partner.name}
              className="card-surface flex flex-col items-center justify-center rounded-2xl p-4 text-center"
            >
              <div className="flex h-12 w-full items-center justify-center">
                <img
                  src={partner.logo}
                  alt={partner.name}
                  loading="eager"
                  className="max-h-11 max-w-[130px] object-contain"
                />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[var(--muted)] truncate max-w-full">
                {partner.name}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: "Partenaires stratégiques", desc: "Institutions et acteurs majeurs de la transformation digitale au Togo.", bar: "#4285F4" },
            { title: "Communautés partenaires", desc: "WTM Lomé, Togo Community Day, clubs universitaires et réseaux builders.", bar: "#34A853" },
            { title: "Sponsors officiels", desc: "Entreprises engagées auprès des développeurs lors du DevFest et des meetups.", bar: "#F9AB00" },
          ].map((cat) => (
            <div key={cat.title} className="card-surface rounded-2xl overflow-hidden">
              <div className="h-1 w-full" style={{ backgroundColor: cat.bar }} />
              <div className="p-5">
                <h3 className="font-bold text-sm text-[var(--title)]">{cat.title}</h3>
                <p className="mt-1.5 text-xs text-[var(--muted)] leading-relaxed">{cat.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 9. DARK ROUNDED CTA BANNER — Admin-controlled bottom CTA buttons */}
      <section className="cadre pb-8">
        <div className="relative overflow-hidden rounded-[28px] bg-[#1D1D1B] text-white px-6 py-10 md:px-12 md:py-12">
          <div className="pointer-events-none absolute -right-4 bottom-0 opacity-25">
            <BrandBars className="h-44 w-auto" />
          </div>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 etiquette text-[#FDD663] font-bold">
                <Sparkles className="h-3.5 w-3.5" />
                REJOINDRE GDG LOMÉ
              </span>
              <h2 className="font-apf text-2xl md:text-3xl font-extrabold text-white mt-2">
                Prêt à faire partie de l&apos;aventure ?
              </h2>
              <p className="mt-2.5 text-sm md:text-base text-slate-300">
                Participez au prochain atelier, proposez un talk, rejoignez les bénévoles ou
                devenez sponsor pour la saison 2027.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {bannerPrimary && bannerPrimary.enabled && (
                <CtaLink
                  cta={bannerPrimary}
                  className="pill-cta bg-[#34A853] text-white hover:bg-[#2b9348]"
                >
                  <span className="inline-flex items-center gap-2">
                    <MessageCircle className="h-4 w-4" />
                    {bannerPrimary.label}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#34A853]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </CtaLink>
              )}
              {bannerSecondary && bannerSecondary.enabled && (
                <CtaLink
                  cta={bannerSecondary}
                  className="rounded-full border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  {bannerSecondary.label}
                </CtaLink>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
