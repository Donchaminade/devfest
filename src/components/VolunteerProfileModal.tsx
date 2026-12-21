"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Award,
  Calendar,
  ExternalLink,
  FileDown,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { buildLocalVolunteerProfile, fetchVolunteerProfile } from "@/lib/api";
import { celluleColors } from "@/lib/format";
import type { EventItem, VolunteerItem, VolunteerProfileData } from "@/lib/types";

export function SocialIcon({
  platform,
  className = "h-3.5 w-3.5",
}: {
  platform: "linkedin" | "x" | "instagram" | "github";
  className?: string;
}) {
  if (platform === "linkedin") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
      </svg>
    );
  }
  if (platform === "x") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  if (platform === "instagram") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
    </svg>
  );
}

export function getVolunteerSocialLinks(v: VolunteerItem): {
  platform: "linkedin" | "x" | "instagram" | "github";
  label: string;
  href: string;
}[] {
  const linkedin = v.linkedinUrl || v.socials?.linkedin || "";
  const x = v.xUrl || v.socials?.x || "";
  const instagram = v.instagramUrl || v.socials?.instagram || "";
  const github = v.githubUrl || v.socials?.github || "";
  return [
    ...(linkedin ? [{ platform: "linkedin" as const, label: "LinkedIn", href: linkedin }] : []),
    ...(x ? [{ platform: "x" as const, label: "X", href: x }] : []),
    ...(instagram ? [{ platform: "instagram" as const, label: "Instagram", href: instagram }] : []),
    ...(github ? [{ platform: "github" as const, label: "GitHub", href: github }] : []),
  ];
}

function formatIssuedDate(raw?: string): string {
  if (!raw) return "";
  const d = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

interface VolunteerProfileModalProps {
  volunteer: VolunteerItem | null;
  allEvents: EventItem[];
  onClose: () => void;
}

export function VolunteerProfileModal({
  volunteer,
  allEvents,
  onClose,
}: VolunteerProfileModalProps) {
  const [profile, setProfile] = useState<VolunteerProfileData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!volunteer) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    // Instant local preview while fetching full profile + certificates from API
    setProfile(buildLocalVolunteerProfile(volunteer, allEvents));
    setLoading(true);
    void fetchVolunteerProfile(volunteer.id || volunteer.slug, {
      volunteer,
      events: allEvents,
    })
      .then((res) => {
        if (!cancelled && res) setProfile(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [volunteer, allEvents]);

  useEffect(() => {
    if (!volunteer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [volunteer, onClose]);

  if (!volunteer || !profile || typeof document === "undefined") return null;

  const socials = getVolunteerSocialLinks(profile);
  const cellules = profile.cellules?.length ? profile.cellules : [profile.cellule];
  const isCore = Boolean(profile.isCoreTeam);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Profil de ${profile.name}`}
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-white border border-[#E5E7EB] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top GDG 4-colour hairline */}
        <div className="grid grid-cols-4 h-1 w-full sticky top-0 z-20">
          <div className="bg-[#4285F4]" />
          <div className="bg-[#EA4335]" />
          <div className="bg-[#FBBC04]" />
          <div className="bg-[#34A853]" />
        </div>

        {/* Sticky header bar */}
        <div className="sticky top-1 z-10 flex items-center justify-between gap-3 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB] px-5 sm:px-7 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isCore
                  ? "bg-[#E8F0FE] text-[#1A56DB]"
                  : "bg-[#E6F4EA] text-[#137333]"
              }`}
            >
              {isCore ? (
                <>
                  <ShieldCheck className="h-3 w-3" />
                  Core Team · Organisateur
                </>
              ) : (
                <>
                  <Users className="h-3 w-3" />
                  Bénévole GDG Lomé
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche bénévole"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#5F6368] hover:bg-[#F8FAFC] hover:text-[#111827] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* Identity header */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC]">
              {profile.photo ? (
                <img
                  src={profile.photo}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-[#4285F4]">
                  {profile.name.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827]">
                {profile.name}
              </h2>
              <p className="text-sm font-medium text-[#5F6368]">{profile.role}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {cellules.map((cel) => {
                  const col = celluleColors(cel);
                  return (
                    <span
                      key={cel}
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: col.bg, color: col.text }}
                    >
                      {cel}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Stat pills */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
                <Calendar className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold text-[#111827] leading-tight">
                  {profile.totalEvents}
                </p>
                <p className="text-[11px] font-medium text-[#5F6368]">
                  {profile.totalEvents > 1 ? "Événements contribués" : "Événement contribué"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#34A853]">
                <Award className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold text-[#111827] leading-tight">
                  {profile.certificates.length}
                </p>
                <p className="text-[11px] font-medium text-[#5F6368]">
                  {profile.certificates.length > 1 ? "Attestations obtenues" : "Attestation obtenue"}
                </p>
              </div>
            </div>
          </div>

          {/* Social Contact Buttons */}
          {socials.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Contacter sur les réseaux
              </p>
              <div className="flex flex-wrap gap-2">
                {socials.map((s) => (
                  <a
                    key={s.platform}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
                  >
                    <SocialIcon platform={s.platform} className="h-3.5 w-3.5" />
                    <span>{s.label}</span>
                    <ExternalLink className="h-3 w-3 opacity-55" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Bio & Contribution */}
          {(profile.bio || profile.contribution) && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-2">
              {profile.bio && (
                <p className="text-sm leading-relaxed text-[#374151]">{profile.bio}</p>
              )}
              {profile.contribution && profile.contribution !== profile.bio && (
                <p className="text-xs leading-relaxed text-[#5F6368] pt-1 border-t border-[#F1F3F6]">
                  <strong className="text-[#111827]">Contribution :</strong> {profile.contribution}
                </p>
              )}
            </div>
          )}

          {/* Events contributed */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
                Événements &amp; éditions ({profile.totalEvents})
              </h3>
            </div>
            {profile.events.length > 0 ? (
              <div className="space-y-2">
                {profile.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111827] truncate">{ev.title}</p>
                      <p className="text-[11px] text-[#5F6368]">
                        {ev.role || profile.role}
                        {ev.cellule ? ` · ${ev.cellule}` : ""}
                      </p>
                    </div>
                    {ev.year && (
                      <span className="rounded-full bg-white border border-[#E5E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#111827]">
                        {ev.year}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-xs text-[#5F6368]">
                Aucun événement associé pour le moment.
              </p>
            )}
          </div>

          {/* All earned certificates across all events */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
                Toutes ses attestations ({profile.certificates.length})
              </h3>
              {loading && (
                <span className="text-[11px] text-[#5F6368]">Chargement…</span>
              )}
            </div>

            {profile.certificates.length > 0 ? (
              <div className="space-y-2">
                {profile.certificates.map((cert) => (
                  <div
                    key={cert.verificationCode || cert.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#111827]">
                          {cert.eventTitle}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            cert.recipientType === "volunteer"
                              ? "bg-[#E6F4EA] text-[#137333]"
                              : "bg-[#E8F0FE] text-[#1A56DB]"
                          }`}
                        >
                          {cert.recipientType === "volunteer" ? "Bénévole" : "Participant"}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5F6368]">
                        {cert.roleLabel ? `${cert.roleLabel} · ` : ""}
                        {cert.issuedAt ? `Délivrée le ${formatIssuedDate(cert.issuedAt)} · ` : ""}
                        Code : <span className="font-mono text-[#111827]">{cert.verificationCode}</span>
                      </p>
                    </div>
                    {cert.pdfUrl && (
                      <a
                        href={cert.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#4285F4] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#2b6ee0] transition-colors"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        PDF
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#F8FAFC] px-4 py-4 text-center space-y-1">
                <Sparkles className="h-4 w-4 mx-auto text-[#9CA3AF]" />
                <p className="text-xs text-[#5F6368]">
                  Aucune attestation officielle délivrée sur la plateforme pour le moment.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB]">
            <Link
              href={`/benevoles/${profile.slug}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4285F4] hover:underline"
            >
              Ouvrir la page dédiée
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#E5E7EB] bg-white px-4 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC]"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
