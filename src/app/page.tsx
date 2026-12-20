"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  Calendar,
  Camera,
  Clock,
  Compass,
  ExternalLink,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import { useSiteData } from "@/lib/store";
import { BEVY_PARTNERS, buildWhatsAppUrl, HOME_GALLERY } from "@/lib/seed-data";
import { categoryColor, formatShortDateParts } from "@/lib/format";
import { PhotoGallery } from "@/components/PhotoGallery";

const TARGET_2027 = new Date("2027-11-27T08:30:00Z").getTime();

const AMBITIONS_2027 = [
  {
    num: "01",
    color: "#4285F4",
    title: "Plus de pratique IA & Cloud",
    desc: "Des codelabs guidés sur Gemini, Gemma, Kubernetes et Firebase pour passer de l'idée au déploiement réel.",
  },
  {
    num: "02",
    color: "#EA4335",
    title: "Des meetups chaque mois",
    desc: "Un calendrier vivant toute l'année : Build with AI, Cloud Study Jams, Women Techmakers et ateliers locaux.",
  },
  {
    num: "03",
    color: "#F9AB00",
    title: "Relève & mentors ouest-africains",
    desc: "Mettre sur scène de nouveaux speakers togolais aux côtés d'experts GDE et d'architectes de la sous-région.",
  },
  {
    num: "04",
    color: "#34A853",
    title: "Solutions ancrées sur le terrain",
    desc: "Agritech, FinTech, EdTech et outils offline-first conçus pour les réalités des entreprises et étudiants au Togo.",
  },
];

const QUICK_TILES = [
  {
    href: "/agenda",
    title: "Agenda annuel",
    desc: "Tous les rendez-vous GDG Lomé mois par mois : Build with AI, Study Jams, Meetups et DevFest.",
    icon: Calendar,
    bg: "#E8F0FE",
    color: "#4285F4",
  },
  {
    href: "/archives",
    title: "Archives DevFest",
    desc: "Revivez les éditions DevFest Lomé 2026 et 2023 : programmes, intervenants, photos et partenaires.",
    icon: Archive,
    bg: "#FEF7E0",
    color: "#D97706",
  },
  {
    href: "/galerie",
    title: "Galerie Photos",
    desc: "Les meilleurs moments de la communauté en images, filtrables par édition et par événement.",
    icon: Camera,
    bg: "#E8F0FE",
    color: "#4285F4",
  },
  {
    href: "/boutique",
    title: "Boutique Goodies",
    desc: "T-shirts officiels, gourdes isothermes, mugs, carnets et stickers aux couleurs de GDG Lomé.",
    icon: ShoppingBag,
    bg: "#E6F4EA",
    color: "#34A853",
  },
  {
    href: "/benevoles",
    title: "Bénévoles & Équipe",
    desc: "Découvrez les organisateurs et bénévoles par édition et par cellule, ainsi que leurs contributions.",
    icon: Users,
    bg: "#FCE8E6",
    color: "#EA4335",
  },
  {
    href: "/a-propos",
    title: "À propos de GDG Lomé",
    desc: "Notre histoire depuis 2011, notre mission au Togo et comment devenir partenaire ou speaker.",
    icon: Compass,
    bg: "#E6F4EA",
    color: "#34A853",
  },
];

export default function HomePage() {
  const { settings, events, archives, volunteers } = useSiteData();
  const [countdown, setCountdown] = useState({ d: 342, h: 0, m: 0, s: 0 });

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, TARGET_2027 - Date.now());
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setCountdown({ d, h, m, s });
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const upcoming = events
    .filter((e) => e.status === "upcoming")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const edition2026 = archives.find((a) => a.year === 2026);

  return (
    <div className="animate-fade-up">
      {/* HERO */}
      <section className="pt-8 pb-14 md:pt-12 md:pb-20">
        <div className="cadre grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 etiquette font-semibold"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                color: "var(--ink)",
              }}
            >
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-[#4285F4]" />
                <span className="h-2 w-2 rounded-full bg-[#EA4335]" />
                <span className="h-2 w-2 rounded-full bg-[#F9AB00]" />
                <span className="h-2 w-2 rounded-full bg-[#34A853]" />
              </span>
              GDG LOMÉ · CAP SUR DEVFEST 2027
            </span>

            <h1 className="hero-title">
              DevFest &amp; GDG Lomé{" "}
              <span className="text-[#4285F4] relative inline-block">
                2027
                <svg
                  aria-hidden="true"
                  viewBox="0 0 130 14"
                  className="absolute -bottom-2 left-0 w-full h-3 overflow-visible"
                  fill="none"
                >
                  <path
                    d="M3 9.5C36 3.5 92 2.5 127 8.5"
                    stroke="#F9AB00"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="text-lg font-semibold leading-snug" style={{ color: "var(--title)" }}>
              Décollage pour la nouvelle saison — Ensemble, construisons
              l&apos;écosystème tech du Togo.
            </p>

            <p
              className="max-w-[32rem] text-base leading-relaxed"
              style={{ color: "var(--muted)" }}
            >
              Après le succès du DevFest Lomé 2026 à la Blue Zone et à
              l&apos;Hôtel SARAKAWA, GDG Lomé lance son agenda 2027 : Build with
              AI, Cloud Study Jams, Google I/O Extended et préparation du
              prochain DevFest.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {settings.registrationActive && settings.registrationUrl ? (
                <a
                  href={settings.registrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill-cta bg-[#4285F4] hover:bg-[#2b6ee0] text-white"
                >
                  <span>{settings.registrationLabel || "S'inscrire maintenant"}</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4285F4]">
                    <ExternalLink className="h-4 w-4" />
                  </span>
                </a>
              ) : (
                <Link
                  href="/agenda"
                  className="pill-cta bg-[#4285F4] hover:bg-[#2b6ee0] text-white"
                >
                  <span>Voir l&apos;agenda 2027</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4285F4]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              )}

              <Link
                href="/archives/2026"
                className="pill-cta border-2 border-[#4285F4] text-[#4285F4] hover:bg-[#E8F0FE]"
                style={{ backgroundColor: "var(--surface)" }}
              >
                <span>Découvrir l&apos;édition 2026</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4285F4] text-white">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>

            {/* Countdown */}
            <div className="pt-3">
              <p className="etiquette mb-2.5 font-semibold" style={{ color: "var(--muted)" }}>
                Cap sur DevFest Lomé 2027 · Le compte à rebours est lancé
              </p>
              <div className="grid grid-cols-4 gap-2.5 max-w-md">
                {[
                  { val: String(countdown.d).padStart(2, "0"), lbl: "Jours" },
                  { val: String(countdown.h).padStart(2, "0"), lbl: "Heures" },
                  { val: String(countdown.m).padStart(2, "0"), lbl: "Min" },
                  { val: String(countdown.s).padStart(2, "0"), lbl: "Sec" },
                ].map((c) => (
                  <div
                    key={c.lbl}
                    className="rounded-2xl py-2.5 px-2 text-center card-surface"
                  >
                    <p
                      className="font-display text-2xl sm:text-3xl font-extrabold leading-none"
                      style={{ color: "var(--title)" }}
                    >
                      {c.val}
                    </p>
                    <p className="text-[11px] font-medium mt-1" style={{ color: "var(--muted)" }}>
                      {c.lbl}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div
              className="relative overflow-hidden rounded-[2rem] md:rounded-tl-[5.5rem] md:rounded-br-[5.5rem] md:rounded-tr-[2rem] md:rounded-bl-[2rem] border aspect-[16/11]"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <img
                src="/images/gallery/devfest-2026-01.webp"
                alt="Communauté GDG Lomé réunie au DevFest 2026"
                className="h-full w-full object-cover"
              />
            </div>

            <Link
              href="/archives/2026"
              className="mt-4 sm:mt-0 sm:absolute sm:-bottom-5 sm:left-5 inline-flex items-center gap-3 rounded-2xl px-4 py-3 card-surface hover:-translate-y-0.5 transition-transform"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4] font-bold text-sm">
                26
              </span>
              <div className="min-w-0">
                <p className="etiquette text-[#4285F4]">Édition clôturée</p>
                <p className="text-sm font-bold truncate" style={{ color: "var(--title)" }}>
                  DevFest 2026 · 500+ participants, 14 speakers
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#4285F4]" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2027 — NOS AMBITIONS */}
      <section className="py-12 md:py-16">
        <div className="cadre">
          <div className="mb-8 max-w-2xl">
            <span className="legende">Saison 2027</span>
            <h2 className="section-title mt-2">
              GDG Lomé 2027 — Nos ambitions
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {AMBITIONS_2027.map((item) => (
              <div
                key={item.num}
                className="rounded-2xl p-6 card-surface flex flex-col gap-3"
              >
                <span
                  className="font-display text-3xl font-extrabold leading-none"
                  style={{ color: item.color }}
                >
                  {item.num}
                </span>
                <h3 className="text-lg font-bold tracking-tight" style={{ color: "var(--title)" }}>
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RETOUR SUR DEVFEST 2026 */}
      {edition2026 && (
        <section className="py-10">
          <div className="cadre">
            <div className="rounded-[28px] bg-[#111827] text-white p-7 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex items-center gap-2 etiquette text-[#F9AB00] font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Retour sur l&apos;édition qui vient de s&apos;achever
                </span>
                <h2 className="condensed-banner-title text-4xl md:text-5xl">
                  DEVFEST LOMÉ <span className="text-[#8AB4F8]">2026</span>
                </h2>
                <p className="text-sm md:text-base text-slate-300 leading-relaxed">
                  {edition2026.summary}
                </p>
                <div className="grid grid-cols-3 gap-4 pt-2 max-w-md">
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[#4285F4]">
                      {edition2026.attendees}
                    </p>
                    <p className="text-xs text-slate-400">Participants</p>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[#34A853]">
                      {edition2026.speakersCount}
                    </p>
                    <p className="text-xs text-slate-400">Intervenants</p>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[#F9AB00]">
                      2 jours
                    </p>
                    <p className="text-xs text-slate-400">Blue Zone &amp; Sarakawa</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/archives/2026"
                    className="inline-flex items-center gap-2 rounded-full bg-white text-[#111827] hover:bg-slate-100 px-5 py-2.5 text-sm font-semibold transition-colors"
                  >
                    Explorer l&apos;archive 2026
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/archives/2023"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-600 text-white hover:border-white px-5 py-2.5 text-sm font-semibold transition-colors"
                  >
                    Voir aussi DevFest 2023
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <img
                  src="/images/gallery/devfest-2026-j2-01.webp"
                  alt="DevFest 2026 Jour 2 Sarakawa"
                  className="rounded-2xl aspect-[4/3] w-full object-cover"
                />
                <img
                  src="/images/gallery/io-extended-2026-01.webp"
                  alt="Google I/O Extended Lomé 2026"
                  className="rounded-2xl aspect-[4/3] w-full object-cover"
                />
                <img
                  src="/images/gallery/devfest-2025-01.webp"
                  alt="Communauté DevFest Lomé"
                  className="rounded-2xl aspect-[4/3] w-full object-cover col-span-2"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PROCHAINS RENDEZ-VOUS */}
      <section className="py-12 md:py-16">
        <div className="cadre">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="legende">Calendrier GDG Lomé</span>
              <h2 className="section-title mt-2">Prochains rendez-vous</h2>
            </div>
            <Link
              href="/agenda"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4285F4] hover:underline underline-offset-4"
            >
              Tout l&apos;agenda mois par mois
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {upcoming.map((evt) => {
              const dt = formatShortDateParts(evt.date);
              const colors = categoryColor(evt.category);
              return (
                <Link
                  key={evt.id}
                  href={`/agenda/${evt.slug}`}
                  className="group relative flex flex-col overflow-hidden rounded-2xl card-surface hover:-translate-y-0.5 transition-all"
                >
                  <div className="h-1.5 w-full" style={{ backgroundColor: colors.bar }} />
                  <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                    <img
                      src={evt.image}
                      alt={evt.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5 gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="etiquette rounded-full px-2.5 py-1 font-semibold"
                        style={{
                          backgroundColor: colors.pillBg,
                          color: colors.pillText,
                        }}
                      >
                        {evt.category}
                      </span>
                      <span className="etiquette" style={{ color: "var(--muted)" }}>
                        {dt.dayNum} {dt.monthShort}
                      </span>
                    </div>

                    <h3
                      className="font-display text-2xl font-bold uppercase leading-tight group-hover:text-[#4285F4] transition-colors"
                      style={{ color: "var(--title)" }}
                    >
                      {evt.title}
                    </h3>

                    <p className="text-sm leading-relaxed line-clamp-2" style={{ color: "var(--muted)" }}>
                      {evt.subtitle || evt.description}
                    </p>

                    <div
                      className="mt-auto pt-3 border-t flex flex-col gap-1.5 text-xs font-medium"
                      style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#4285F4]" />
                        {dt.full} · {evt.startTime}–{evt.endTime}
                      </span>
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 text-[#EA4335] shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* PAR OÙ COMMENCER ? */}
      <section className="py-12 md:py-16">
        <div className="cadre">
          <div className="mb-8">
            <span className="legende">Explorer la plateforme</span>
            <h2 className="section-title mt-2">Par où commencer ?</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {QUICK_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link key={tile.title} href={tile.href} className="block h-full">
                  <div className="group relative flex h-full flex-col rounded-2xl p-5 pb-11 card-surface hover:border-[#4285F4] hover:-translate-y-0.5 transition-all">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-full mb-4"
                      style={{ backgroundColor: tile.bg, color: tile.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold tracking-tight" style={{ color: "var(--title)" }}>
                      {tile.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                      {tile.desc}
                    </p>
                    <ArrowRight className="absolute right-4 bottom-4 h-4 w-4 text-[#4285F4] transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* LA COMMUNAUTÉ EN IMAGES */}
      <section id="galerie" className="py-12 md:py-16">
        <div className="cadre">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="legende">Instants GDG Lomé</span>
              <h2 className="section-title mt-2">La communauté en images</h2>
            </div>
            <Link
              href="/galerie"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4285F4] hover:underline underline-offset-4"
            >
              Ouvrir toute la galerie
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <PhotoGallery photos={HOME_GALLERY} />
        </div>
      </section>

      {/* SPONSORS & PARTENAIRES (Real Bevy GDG Lomé logos) */}
      <section className="py-12 md:py-16">
        <div className="cadre">
          <div className="mb-8 max-w-2xl">
            <span className="legende">Ils rendent l&apos;aventure possible</span>
            <h2 className="section-title mt-2">
              Sponsors &amp; Partenaires GDG Lomé
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {BEVY_PARTNERS.map((p) => (
              <div
                key={p.name}
                className="flex flex-col items-center justify-center gap-2.5 rounded-2xl p-4 card-surface text-center"
              >
                <div className="flex h-14 w-full items-center justify-center rounded-xl bg-white p-2">
                  <img
                    src={p.logo}
                    alt={p.name}
                    loading="lazy"
                    className="max-h-10 max-w-full object-contain"
                  />
                </div>
                <p className="text-xs font-semibold line-clamp-1" style={{ color: "var(--muted)" }}>
                  {p.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="py-10">
        <div className="cadre">
          <div className="rounded-[24px] p-7 md:p-10 card-surface flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="etiquette text-[#34A853] font-semibold">
                {volunteers.filter((v) => !v.isExample).length} organisateurs · 2 100+ membres
              </span>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: "var(--title)" }}>
                Prêt à rejoindre l&apos;aventure GDG Lomé ?
              </h2>
              <p className="text-sm md:text-base" style={{ color: "var(--muted)" }}>
                Participe au prochain atelier, propose un talk ou rejoins une
                cellule bénévole pour l&apos;édition 2027.
              </p>
            </div>
            <a
              href={buildWhatsAppUrl(
                "Bonjour GDG Lomé, je souhaite rejoindre la communauté pour la saison 2027 !"
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="pill-cta bg-[#34A853] hover:bg-[#2a8c44] text-white shrink-0"
            >
              <span className="inline-flex items-center gap-2">
                <MessageCircle className="h-4 w-4" />
                Rejoindre sur WhatsApp
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#34A853]">
                <ArrowRight className="h-4 w-4" />
              </span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
