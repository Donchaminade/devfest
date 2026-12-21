"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  MessageCircle,
  Mic,
  Send,
  Share2,
  Ticket,
  Users,
  Bell,
  QrCode,
  AlertCircle,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { EventSponsorsSection } from "@/components/SponsorsShowcase";
import { VolunteersTeamSection } from "@/components/VolunteersTeamSection";
import { useSiteData } from "@/lib/store";
import { submitEventRegistration, submitEventWaitlist } from "@/lib/api";
import { buildWhatsAppUrl } from "@/lib/seed-data";
import { categoryColor, formatShortDateParts } from "@/lib/format";

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const { events, speakers } = useSiteData();
  const evt = events.find((e) => e.slug === params.slug);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);
  const [ticketPdfUrl, setTicketPdfUrl] = useState<string | null>(null);
  const [localRemaining, setLocalRemaining] = useState<number | null | undefined>(undefined);
  const [forcedFull, setForcedFull] = useState(false);

  // Waitlist state
  const [wlName, setWlName] = useState("");
  const [wlEmail, setWlEmail] = useState("");
  const [wlPhone, setWlPhone] = useState("");
  const [wlSubmitting, setWlSubmitting] = useState(false);
  const [wlConfirmed, setWlConfirmed] = useState<string | null>(null);
  const [wlError, setWlError] = useState<string | null>(null);

  const eventSpeakers = useMemo(() => {
    if (!evt) return [];
    const fromGlobal = speakers.filter((s) => s.eventId === evt.id);
    const inline = evt.speakers || [];
    const seen = new Set<string>();
    return [...fromGlobal, ...inline].filter((s) => {
      const k = s.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [evt, speakers]);

  if (!evt) {
    return (
      <div className="apf-container py-20 text-center space-y-4">
        <h1 className="section-title">Événement introuvable</h1>
        <Link
          href="/agenda"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#4285F4]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à l&apos;agenda
        </Link>
      </div>
    );
  }

  const dt = formatShortDateParts(evt.date);
  const colors = categoryColor(evt.category);
  const isInternalReg =
    evt.registrationMode === "internal" &&
    evt.status === "upcoming" &&
    evt.registrationActive !== false;
  const waHref = buildWhatsAppUrl(
    evt.whatsappMessage ||
      "Bonjour GDG Lomé, je confirme ma participation à " + evt.title + " (" + dt.full + ")."
  );

  const shareEvent = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({ title: evt.title, url: window.location.href }).catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
  };

  const maxCapacity = evt.maxCapacity ?? null;
  const daysCount = Math.max(1, evt.daysCount ?? 1);
  const remainingSpots =
    localRemaining !== undefined
      ? localRemaining
      : evt.remainingSpots !== undefined
      ? evt.remainingSpots
      : maxCapacity !== null
      ? Math.max(0, maxCapacity - (evt.registered ?? 0))
      : null;
  const isEventFull = forcedFull || Boolean(evt.isFull) || (maxCapacity !== null && (remainingSpots ?? 0) <= 0);

  const handleInternalRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setSubmitting(true);
    setRegError(null);
    const res = await submitEventRegistration(evt.id, {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      organization: organization.trim(),
      notes: notes.trim(),
    });
    setSubmitting(false);
    if (res.full) {
      setForcedFull(true);
      setLocalRemaining(0);
      return;
    }
    if (res.ok) {
      setConfirmedRef(res.reference);
      setTicketCode(res.ticketCode || res.reference);
      setTicketPdfUrl(res.ticketPdfUrl || null);
      if (res.remaining !== undefined) {
        setLocalRemaining(res.remaining);
      }
    } else if (res.message) {
      setRegError(res.message);
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wlName.trim() || !wlEmail.trim()) return;
    setWlSubmitting(true);
    setWlError(null);
    const res = await submitEventWaitlist(evt.id, {
      fullName: wlName.trim(),
      email: wlEmail.trim(),
      phone: wlPhone.trim() || undefined,
    });
    setWlSubmitting(false);
    if (res.ok) {
      setWlConfirmed(
        res.message ||
          "Vous êtes inscrit(e) sur la liste d'attente. Nous vous écrirons dès que des places se libèrent."
      );
    } else {
      setWlError(res.message || "Erreur lors de l'inscription sur la liste d'attente.");
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle={evt.category + " · " + evt.format}
        parentBreadcrumb={{ label: "Agenda", href: "/agenda" }}
        breadcrumbLabel={evt.title}
        title={evt.title}
        subtitle={evt.subtitle || evt.description}
        accent="blue"
      />

      <section className="apf-section">
        <div className="apf-container">
          <Link
            href="/agenda"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4285F4] hover:underline mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à l&apos;agenda
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-6">
              <div className="overflow-hidden apf-surface-card">
                <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                  <img
                    src={evt.image}
                    alt={evt.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6 md:p-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="etiquette rounded-full px-3 py-1 font-semibold"
                      style={{
                        backgroundColor: colors.pillBg,
                        color: colors.pillText,
                      }}
                    >
                      {evt.category}
                    </span>
                    <span
                      className="etiquette rounded-full border px-3 py-1"
                      style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                    >
                      {evt.format}
                    </span>
                    <span
                      className="etiquette rounded-full border px-3 py-1 inline-flex items-center gap-1"
                      style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                    >
                      <Calendar className="h-3 w-3 text-[#4285F4]" />
                      {daysCount > 1 ? `${daysCount} jours` : "1 jour"}
                    </span>
                    {maxCapacity !== null ? (
                      isEventFull ? (
                        <span className="etiquette rounded-full bg-[#FCE8E6] text-[#C5221F] border border-[#EA4335]/30 px-3 py-1 inline-flex items-center gap-1 font-bold">
                          <AlertCircle className="h-3 w-3" />
                          Complet — Places terminées
                        </span>
                      ) : (
                        <span
                          className={`etiquette rounded-full border px-3 py-1 inline-flex items-center gap-1 font-semibold ${
                            (remainingSpots ?? 0) <= 10
                              ? "bg-[#FEF7E0] text-[#B06000] border-[#F9AB00]/40"
                              : "bg-[#E6F4EA] text-[#137333] border-[#34A853]/30"
                          }`}
                        >
                          <Users className="h-3 w-3" />
                          {remainingSpots} {remainingSpots === 1 ? "place restante" : "places restantes"}
                        </span>
                      )
                    ) : evt.capacity ? (
                      <span
                        className="etiquette rounded-full border px-3 py-1 inline-flex items-center gap-1"
                        style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                      >
                        <Users className="h-3 w-3 text-[#34A853]" />
                        {evt.capacity} places
                      </span>
                    ) : null}
                  </div>

                  <p className="text-base leading-relaxed" style={{ color: "var(--ink)" }}>
                    {evt.description}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {evt.themes.map((th) => (
                      <span
                        key={th}
                        className="rounded-full px-3 py-1 text-xs font-semibold"
                        style={{
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--ink)",
                        }}
                      >
                        #{th}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {eventSpeakers.length > 0 && (
                <div id="intervenants" className="apf-surface-card p-6 md:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="etiquette font-bold text-[#4285F4]">Intervenants</span>
                      <h2 className="font-apf text-xl md:text-2xl font-bold mt-1" style={{ color: "var(--title)" }}>
                        Speakers de l&apos;événement
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#1A56DB]">
                      <Mic className="h-3.5 w-3.5" />
                      {eventSpeakers.length} speaker{eventSpeakers.length > 1 ? "s" : ""}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {eventSpeakers.map((spk, idx) => (
                      <div
                        key={spk.id || spk.name + idx}
                        className="rounded-2xl border p-4 flex items-start gap-3.5"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor: "var(--surface-subtle)",
                        }}
                      >
                        {spk.photo ? (
                          <img
                            src={spk.photo}
                            alt={spk.name}
                            className="h-14 w-14 rounded-2xl object-cover shrink-0 border"
                            style={{ borderColor: "var(--border)" }}
                          />
                        ) : (
                          <div className="h-14 w-14 rounded-2xl bg-[#4285F4] text-white font-apf font-bold flex items-center justify-center shrink-0">
                            {spk.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="font-apf text-sm font-bold truncate" style={{ color: "var(--title)" }}>
                            {spk.name}
                          </h3>
                          <p className="text-xs font-semibold text-[#4285F4]">
                            {spk.role}
                            {spk.company ? " · " + spk.company : ""}
                          </p>
                          {spk.topic && (
                            <p className="mt-1.5 text-xs font-semibold leading-snug" style={{ color: "var(--ink)" }}>
                              « {spk.topic} »
                            </p>
                          )}
                          {spk.timeSlot && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono-badge" style={{ color: "var(--muted)" }}>
                              <Clock className="h-3 w-3 text-[#F9AB00]" />
                              {spk.timeSlot}
                            </p>
                          )}
                          {spk.bio && (
                            <p className="mt-1.5 text-xs leading-relaxed line-clamp-2" style={{ color: "var(--muted)" }}>
                              {spk.bio}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isInternalReg && (
                <div
                  id="inscription-formulaire"
                  className={`apf-surface-card p-6 md:p-8 border-t-4 ${
                    isEventFull && !confirmedRef ? "border-t-[#EA4335]" : "border-t-[#4285F4]"
                  }`}
                >
                  {confirmedRef ? (
                    <div className="space-y-5">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F4EA] text-[#1E8E3E]">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="etiquette font-bold text-[#1E8E3E]">Inscription confirmée</p>
                        <h2 className="font-apf text-2xl font-bold mt-1" style={{ color: "var(--title)" }}>
                          Votre place est réservée, {fullName} !
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                          Votre billet personnel avec QR code pour <strong>{evt.title}</strong> ({dt.full}, {evt.startTime} – {evt.endTime}) à <strong>{evt.venue}</strong> est prêt et vous a également été envoyé par email.
                        </p>
                      </div>

                      <div
                        className="rounded-xl border px-4 py-3 text-xs font-mono-badge flex items-center justify-between gap-2"
                        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)" }}
                      >
                        <span style={{ color: "var(--muted)" }}>Code Ticket QR</span>
                        <span className="font-bold text-[#1967D2] text-sm tracking-wide">
                          {ticketCode || confirmedRef}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        {ticketPdfUrl && (
                          <a
                            href={ticketPdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2b6ee0]"
                          >
                            <QrCode className="h-4 w-4" />
                            Télécharger mon ticket PDF (QR Code)
                          </a>
                        )}
                        <a
                          href="/api/agenda.ics"
                          className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold hover:bg-slate-50"
                          style={{ borderColor: "var(--border)", color: "var(--title)" }}
                        >
                          <Download className="h-4 w-4" />
                          Ajouter au calendrier (.ics)
                        </a>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full bg-[#34A853] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2a8f46]"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Partager sur WhatsApp
                        </a>
                      </div>
                    </div>
                  ) : isEventFull ? (
                    <div className="space-y-5">
                      <div className="rounded-2xl border border-[#EA4335]/25 bg-[#FCE8E6]/60 p-4 flex items-start gap-3">
                        <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#C5221F] border border-[#EA4335]/20">
                          <AlertCircle className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#C5221F]">
                            Complet — Places terminées
                          </p>
                          <p className="text-xs mt-1 leading-relaxed text-[#5F6368]">
                            Toutes les {maxCapacity} places pour <strong>{evt.title}</strong> sont actuellement réservées. Inscrivez-vous sur la liste d&apos;attente : si de nouvelles places s&apos;ouvrent, vous recevrez un email en priorité.
                          </p>
                        </div>
                      </div>

                      {wlConfirmed ? (
                        <div className="rounded-2xl border border-[#34A853]/30 bg-[#E6F4EA]/70 p-5 space-y-2">
                          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#137333]">
                            <CheckCircle2 className="h-4 w-4" />
                            Inscription sur la liste d&apos;attente confirmée
                          </div>
                          <p className="text-xs leading-relaxed text-[#137333]/90">{wlConfirmed}</p>
                        </div>
                      ) : (
                        <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                          <div>
                            <span className="etiquette font-bold text-[#4285F4]">Liste d&apos;attente</span>
                            <h2 className="font-apf text-xl font-bold mt-1" style={{ color: "var(--title)" }}>
                              Prévenez-moi si des places se libèrent
                            </h2>
                          </div>

                          {wlError && (
                            <div className="rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-semibold text-[#C5221F]">
                              {wlError}
                            </div>
                          )}

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                                Nom complet *
                              </label>
                              <input
                                type="text"
                                required
                                value={wlName}
                                onChange={(e) => setWlName(e.target.value)}
                                placeholder="Ex. Yao Komlan"
                                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                                Adresse email *
                              </label>
                              <input
                                type="email"
                                required
                                value={wlEmail}
                                onChange={(e) => setWlEmail(e.target.value)}
                                placeholder="yao@exemple.com"
                                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                              Téléphone / WhatsApp (optionnel)
                            </label>
                            <input
                              type="tel"
                              value={wlPhone}
                              onChange={(e) => setWlPhone(e.target.value)}
                              placeholder="+228 90 00 00 00"
                              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={wlSubmitting}
                            className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-3 text-sm font-bold text-white hover:bg-[#1f2937] disabled:opacity-60"
                          >
                            <Bell className="h-4 w-4" />
                            {wlSubmitting ? "Enregistrement..." : "Rejoindre la liste d'attente"}
                          </button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleInternalRegister} className="space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className="etiquette font-bold text-[#4285F4]">Inscription directe</span>
                          <h2 className="font-apf text-xl md:text-2xl font-bold mt-1" style={{ color: "var(--title)" }}>
                            Réservez votre place directement
                          </h2>
                          <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                            Confirmation immédiate avec ticket PDF personnel (QR code) envoyé par email.
                          </p>
                        </div>
                        {maxCapacity !== null && remainingSpots !== null && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] text-[#1967D2] px-3 py-1 text-xs font-bold">
                            <Users className="h-3.5 w-3.5" />
                            {remainingSpots} / {maxCapacity} places restantes
                          </span>
                        )}
                      </div>

                      {regError && (
                        <div className="rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-semibold text-[#C5221F]">
                          {regError}
                        </div>
                      )}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                            Nom complet *
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Ex. Ama Mensah"
                            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                            Adresse email *
                          </label>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="ama@exemple.com"
                            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                            Téléphone / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+228 90 00 00 00"
                            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                            Organisation / Rôle
                          </label>
                          <input
                            type="text"
                            value={organization}
                            onChange={(e) => setOrganization(e.target.value)}
                            placeholder="Ex. Étudiant, Développeur Web..."
                            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                          Notes / Attentes (optionnel)
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Questions, niveau technique ou besoins particuliers..."
                          className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)", color: "var(--ink)" }}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-6 py-3 text-sm font-bold text-white hover:bg-[#2b6ee0] disabled:opacity-60"
                      >
                        <Send className="h-4 w-4" />
                        {submitting ? "Validation..." : "Confirmer mon inscription & obtenir mon ticket QR"}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {evt.program && evt.program.length > 0 && (
                <div className="apf-surface-card p-6 md:p-8 space-y-4">
                  <h2 className="font-apf text-xl font-bold" style={{ color: "var(--title)" }}>
                    Programme de la session
                  </h2>
                  <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                    {evt.program.map((slot, idx) => (
                      <div key={idx} className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
                        <span className="font-mono-badge text-xs font-bold text-[#4285F4] sm:w-32 shrink-0">
                          {slot.time}
                        </span>
                        <div className="flex-1">
                          <p className="text-sm font-bold" style={{ color: "var(--title)" }}>
                            {slot.title}
                          </p>
                          {slot.speaker && (
                            <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                              {slot.speaker}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
              <div className="apf-surface-card p-6 space-y-4">
                <h2 className="font-apf text-lg font-bold" style={{ color: "var(--title)" }}>
                  Informations pratiques
                </h2>
                <ul className="space-y-3 text-sm">
                  <li className="flex items-start gap-3">
                    <Calendar className="h-4 w-4 text-[#4285F4] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold" style={{ color: "var(--title)" }}>{dt.full}</p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>Date de l&apos;événement</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Clock className="h-4 w-4 text-[#F9AB00] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold" style={{ color: "var(--title)" }}>
                        {evt.startTime} – {evt.endTime}
                      </p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>Heure locale (UTC+0 · Lomé)</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-[#EA4335] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold" style={{ color: "var(--title)" }}>{evt.venue}</p>
                      {evt.address && (
                        <p className="text-xs" style={{ color: "var(--muted)" }}>{evt.address}</p>
                      )}
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Ticket className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold" style={{ color: "var(--title)" }}>
                        {evt.priceLabel || "Gratuit sur inscription"}
                      </p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        {isInternalReg ? "Formulaire intégré sur cette page" : "Inscription externe"}
                      </p>
                    </div>
                  </li>
                </ul>

                <div className="pt-3 border-t space-y-2.5" style={{ borderColor: "var(--border)" }}>
                  {isInternalReg ? (
                    <a
                      href="#inscription-formulaire"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4285F4] px-5 py-3 text-sm font-bold text-white hover:bg-[#2b6ee0]"
                    >
                      S&apos;inscrire sur cette page
                    </a>
                  ) : evt.registrationUrl && evt.status === "upcoming" ? (
                    <a
                      href={evt.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4285F4] px-5 py-3 text-sm font-bold text-white hover:bg-[#2b6ee0]"
                    >
                      {evt.registrationLabel || "S'inscrire (Externe)"}
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : null}

                  <a
                    href="/api/agenda.ics"
                    className="gdg-btn-soft inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Télécharger .ics
                  </a>

                  <button
                    type="button"
                    onClick={shareEvent}
                    className="gdg-btn-soft inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Partager cet événement
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <VolunteersTeamSection eventId={evt.id} editionTitle={evt.title} />

      <EventSponsorsSection eventId={evt.id} eventTitle={evt.title} />
    </div>
  );
}
