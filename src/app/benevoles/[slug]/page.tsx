"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileDown,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";
import { buildLocalVolunteerProfile, fetchVolunteerProfile } from "@/lib/api";
import { celluleColors } from "@/lib/format";
import { SocialIcon, getVolunteerSocialLinks } from "@/components/VolunteerProfileModal";
import { isCoreTeamMember } from "@/components/VolunteersTeamSection";
import type { VolunteerProfileData } from "@/lib/types";

function formatIssuedDate(raw?: string): string {
  if (!raw) return "";
  const d = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export default function VolunteerDetailPage() {
  const params = useParams<{ slug: string }>();
  const { volunteers, events } = useSiteData();
  const vol = volunteers.find((v) => v.slug === params?.slug || v.id === params?.slug);

  const [profile, setProfile] = useState<VolunteerProfileData | null>(null);

  useEffect(() => {
    if (!vol) return;
    let cancelled = false;
    setProfile(buildLocalVolunteerProfile(vol, events));
    void fetchVolunteerProfile(vol.id || vol.slug, { volunteer: vol, events }).then((res) => {
      if (!cancelled && res) setProfile(res);
    });
    return () => {
      cancelled = true;
    };
  }, [vol, events]);

  if (!vol) {
    return (
      <div className="apf-container py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#111827]">Profil introuvable</h1>
        <Link href="/benevoles" className="text-sm font-semibold text-[#4285F4] hover:underline">
          Retour à l&apos;équipe &amp; bénévoles
        </Link>
      </div>
    );
  }

  const data = profile ?? buildLocalVolunteerProfile(vol, events);
  const roles = data.roles?.length ? data.roles : data.role ? [data.role] : [];
  const cellules = data.cellules?.length ? data.cellules : data.cellule ? [data.cellule] : [];
  const socials = getVolunteerSocialLinks(data);
  const isCore = isCoreTeamMember(data);

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle={isCore ? "CORE TEAM · ORGANISATEUR" : "BÉNÉVOLE GDG LOMÉ"}
        parentBreadcrumb={{ label: "Bénévoles", href: "/benevoles" }}
        breadcrumbLabel={data.name}
        title={data.name}
        subtitle={data.role}
        accent="green"
      />
      <div className="apf-container py-10 space-y-6">
        <Link
          href="/benevoles"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4285F4] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à l&apos;équipe &amp; bénévoles
        </Link>

        {/* Profile Banner */}
        <div className="overflow-hidden rounded-[24px] border border-[#E5E7EB] bg-white">
          <div className="h-28 md:h-36 bg-[#111827] relative">
            <div className="absolute inset-x-0 bottom-0 grid grid-cols-4 h-1">
              <div className="bg-[#4285F4]" />
              <div className="bg-[#EA4335]" />
              <div className="bg-[#FBBC04]" />
              <div className="bg-[#34A853]" />
            </div>
          </div>

          <div className="px-6 pb-8 md:px-10">
            <div className="-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <img
                src={data.photo || "/images/devfest-2026/devfest-2026-16.jpg"}
                alt={data.name}
                className="h-28 w-28 rounded-2xl object-cover border-4 border-white bg-white shadow-sm"
              />
              {socials.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {socials.map((s) => (
                    <a
                      key={s.platform}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
                    >
                      <SocialIcon platform={s.platform} className="h-3.5 w-3.5" />
                      {s.label}
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                    isCore ? "bg-[#E8F0FE] text-[#1A56DB]" : "bg-[#E6F4EA] text-[#137333]"
                  }`}
                >
                  {isCore ? <ShieldCheck className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
                  {isCore ? "Core Team · Organisateur" : data.badge || "Bénévole"}
                </span>
                {cellules.map((cel) => {
                  const color = celluleColors(cel);
                  return (
                    <span
                      key={cel}
                      className="rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: color.bg, color: color.text }}
                    >
                      {cel}
                    </span>
                  );
                })}
              </div>

              <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#111827]">
                {data.name}
              </h1>
              <div className="flex flex-wrap gap-2 pt-1">
                {roles.map((role) => (
                  <span key={role} className="rounded-full bg-[#F8FAFC] border border-[#E5E7EB] px-3 py-1 text-xs font-semibold text-[#374151]">
                    {role}
                  </span>
                ))}
              </div>
            </div>

            {/* Stats row */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xl font-bold text-[#111827] leading-none">{data.totalEvents}</p>
                  <p className="text-xs text-[#5F6368] mt-1">
                    {data.totalEvents > 1 ? "Événements contribués" : "Événement contribué"}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#34A853]">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xl font-bold text-[#111827] leading-none">{data.certificates.length}</p>
                  <p className="text-xs text-[#5F6368] mt-1">
                    {data.certificates.length > 1 ? "Attestations obtenues" : "Attestation obtenue"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contribution & Missions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-[24px] p-6 md:p-8 border border-[#E5E7EB] bg-white space-y-4">
            <h2 className="text-xl font-bold text-[#111827]">Contribution &amp; impact</h2>
            <p className="text-base leading-relaxed text-[#374151]">{data.contribution}</p>
            <div className="pt-3 border-t border-[#E5E7EB]">
              <h3 className="text-sm font-bold mb-2 text-[#111827]">À propos</h3>
              <p className="text-sm leading-relaxed text-[#5F6368]">{data.bio}</p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-[24px] p-6 md:p-8 border border-[#E5E7EB] bg-white space-y-4">
            <h2 className="text-xl font-bold text-[#111827]">Événements ({data.totalEvents})</h2>
            {data.events.length > 0 ? (
              <ul className="space-y-2.5">
                {data.events.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-bold text-[#111827]">{ev.title}</span>
                    {ev.year && (
                      <span className="rounded-full bg-white border border-[#E5E7EB] px-2.5 py-0.5 font-semibold text-[#5F6368]">
                        {ev.year}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#5F6368]">Aucun événement listé.</p>
            )}
            {data.missions.length > 0 && (
              <div className="pt-3 border-t border-[#E5E7EB] space-y-2">
                <h3 className="text-sm font-bold text-[#111827]">Missions</h3>
                <ul className="space-y-2">
                  {data.missions.map((m, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-[#374151]">
                      <CheckCircle2 className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* All Certificates */}
        <section className="rounded-[24px] p-6 md:p-8 border border-[#E5E7EB] bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-[#111827]">
              Toutes ses attestations ({data.certificates.length})
            </h2>
          </div>
          {data.certificates.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.certificates.map((cert) => (
                <div
                  key={cert.verificationCode || cert.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-[#111827] truncate">{cert.eventTitle}</p>
                    <p className="text-xs text-[#5F6368]">
                      {cert.recipientType === "volunteer" ? "Bénévole" : "Participant"}
                      {cert.issuedAt ? ` · ${formatIssuedDate(cert.issuedAt)}` : ""}
                      {" · "}
                      <span className="font-mono">{cert.verificationCode}</span>
                    </p>
                  </div>
                  {cert.pdfUrl && (
                    <a
                      href={cert.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#4285F4] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2b6ee0]"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      PDF
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-6 text-center space-y-1">
              <Sparkles className="h-4 w-4 mx-auto text-[#9CA3AF]" />
              <p className="text-xs text-[#5F6368]">
                Aucune attestation officielle délivrée sur la plateforme pour le moment.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
