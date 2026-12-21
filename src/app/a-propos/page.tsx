"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Code2, Mail, HeartHandshake, Sparkles, Users } from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { BrandBars } from "@/components/apf/BrandBars";
import { CONTACT_EMAIL } from "@/lib/seed-data";
import { useSiteData } from "@/lib/store";

export default function AProposPage() {
  const { sponsors } = useSiteData();
  const activeSponsors = sponsors.filter((s) => s.active);
  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="À PROPOS DE GDG LOMÉ"
        breadcrumbLabel="À propos"
        title={
          <>
            Notre <span className="text-[#4285F4]">Mission</span> au Togo depuis 2011
          </>
        }
        subtitle="Google Developer Group Lomé rassemble développeurs, étudiants, designers et entrepreneurs tech autour du partage ouvert, de l'apprentissage pratique et de l'impact local."
        accent="blue"
        actions={
          <>
            <Link
              href="/nous-rejoindre"
              className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-6 py-3 text-sm font-bold text-white hover:bg-[#2b6ee0]"
            >
              Rejoindre la communauté
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/agenda"
              className="gdg-btn-outline inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-bold"
            >
              Voir l&apos;agenda 2027
            </Link>
          </>
        }
      />

      <section className="apf-section">
        <div className="apf-container">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Code2,
                color: "#4285F4",
                title: "Apprendre par la pratique",
                text: "Des codelabs concrets sur l'IA (Gemini, Gemma), Android, Flutter, Cloud et Web, accessibles aux débutants comme aux ingénieurs confirmés.",
              },
              {
                icon: Users,
                color: "#34A853",
                title: "Communauté ouverte & inclusive",
                text: "Des rencontres mensuelles gratuites, un accompagnement dédié aux femmes dans la tech (Women Techmakers) et un mentorat bienveillant.",
              },
              {
                icon: HeartHandshake,
                color: "#F9AB00",
                title: "Impact local & écosystème",
                text: "Connecter les talents togolais aux entreprises, startups, universités et opportunités internationales autour des technologies Google.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="apf-pillar">
                  <span
                    className="apf-pillar-bar"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: item.color + "18", color: item.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="mt-5 font-apf text-xl font-bold" style={{ color: "var(--title)" }}>
                    {item.title}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                    {item.text}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="apf-section apf-section-dark overflow-hidden">
        <BrandBars className="pointer-events-none absolute -right-10 top-8 h-64 w-64 opacity-20" />
        <div className="apf-container relative">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { value: "15+", label: "Années d'existence", color: "#4285F4" },
              { value: "2 500+", label: "Membres actifs", color: "#34A853" },
              { value: "60+", label: "Meetups & ateliers", color: "#F9AB00" },
              { value: "100%", label: "Bénévole & ouvert", color: "#EA4335" },
            ].map((st) => (
              <div key={st.label} className="rounded-3xl bg-white/[0.04] p-7 ring-1 ring-white/10">
                <p className="font-apf text-4xl font-bold" style={{ color: st.color }}>
                  {st.value}
                </p>
                <p className="mt-2 text-sm font-medium text-white/75">{st.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex justify-center">
            <Link
              href="/impact"
              className="gdg-btn-ondark inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Voir notre impact par édition
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="apf-section">
        <div className="apf-container space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="legende">PARTENAIRES & SOUTIENS</span>
              <h2 className="section-title mt-3">Ils nous font confiance</h2>
            </div>
            <Link href="/partenariat" className="apf-link-arrow">
              Devenir partenaire 2027
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {activeSponsors.map((p) => (
              <div
                key={p.id}
                className="apf-surface-card flex items-center justify-center p-4 h-20 bg-white dark:bg-white"
              >
                <img
                  src={p.logoUrl}
                  alt={p.name}
                  className="max-h-10 max-w-full object-contain"
                />
              </div>
            ))}
          </div>

          <div className="apf-surface-card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border-l-4 border-l-[#4285F4]">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 etiquette font-bold text-[#4285F4]">
                <Sparkles className="h-3.5 w-3.5" />
                Contact officiel
              </span>
              <h3 className="font-apf text-xl font-bold" style={{ color: "var(--title)" }}>
                Écrire à l&apos;équipe GDG Lomé
              </h3>
              <p className="text-sm" style={{ color: "var(--muted)" }}>
                Email : {CONTACT_EMAIL} · Lomé, Togo
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-[#34A853] px-5 py-2.5 text-sm font-bold text-white"
              >
                <Mail className="h-4 w-4" />
                Nous contacter
              </Link>
              <Link
                href="/nous-rejoindre"
                className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white"
              >
                Nous rejoindre
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
