import React from "react";
import Link from "next/link";
import { ArrowRight, Code2, Globe, HeartHandshake, Users } from "lucide-react";
import { buildWhatsAppUrl, CONTACT_EMAIL } from "@/lib/seed-data";

export default function AProposPage() {
  return (
    <div className="cadre py-8 md:py-10 animate-fade-up space-y-10">
      <section className="relative overflow-hidden rounded-[28px] bg-[#111827] text-white px-6 py-8 md:px-10 md:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border-[16px] border-[#4285F4]/25"
        />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#F9AB00]">
            <span className="h-[2px] w-7 bg-[#F9AB00]" />
            À PROPOS DE GDG LOMÉ
          </span>
          <h1 className="condensed-banner-title text-5xl md:text-6xl mt-3">
            NOTRE <span className="text-[#8AB4F8]">MISSION</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
            Fondé en 2011, Google Developer Group Lomé rassemble développeurs,
            étudiants, designers et entrepreneurs tech autour du partage ouvert,
            de l&apos;apprentissage pratique et de l&apos;impact local au Togo.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl p-6 card-surface space-y-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E8F0FE] text-[#4285F4]">
            <Code2 className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold" style={{ color: "var(--title)" }}>
            Apprendre par la pratique
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Des codelabs concrets sur l&apos;IA (Gemini, Gemma), Android,
            Flutter, Cloud et Web, accessibles aussi bien aux débutants qu&apos;aux
            ingénieurs confirmés.
          </p>
        </div>

        <div className="rounded-2xl p-6 card-surface space-y-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E6F4EA] text-[#34A853]">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold" style={{ color: "var(--title)" }}>
            Connecter l&apos;écosystème
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Plus de 2 100 membres à Lomé et dans tout le Togo qui échangent lors
            des meetups mensuels, Study Jams et du grand DevFest annuel.
          </p>
        </div>

        <div className="rounded-2xl p-6 card-surface space-y-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEF7E0] text-[#D97706]">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold" style={{ color: "var(--title)" }}>
            Bâtir pour le terrain
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Mettre la technologie au service des défis concrets locaux :
            Agritech, EdTech, FinTech, santé et transformation numérique des PME.
          </p>
        </div>
      </div>

      <section className="rounded-[24px] p-6 md:p-8 card-surface flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl font-bold" style={{ color: "var(--title)" }}>
            Rejoindre GDG Lomé ou devenir partenaire
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Vous souhaitez proposer un talk, devenir bénévole sur la prochaine
            édition DevFest 2027 ou sponsoriser un atelier ? Écrivez-nous à{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#4285F4] font-semibold underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={buildWhatsAppUrl("Bonjour GDG Lomé, je souhaite rejoindre la communauté !")}
            target="_blank"
            rel="noopener noreferrer"
            className="pill-cta bg-[#4285F4] hover:bg-[#2b6ee0] text-white"
          >
            <span>Nous écrire sur WhatsApp</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4285F4]">
              <ArrowRight className="h-4 w-4" />
            </span>
          </a>
          <Link
            href="/benevoles"
            className="inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold"
            style={{ borderColor: "var(--border)", color: "var(--ink)" }}
          >
            <Globe className="h-4 w-4 text-[#34A853]" />
            Voir l&apos;équipe
          </Link>
        </div>
      </section>
    </div>
  );
}
