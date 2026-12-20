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
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { EventSponsorsSection } from "@/components/SponsorsShowcase";
import { useSiteData } from "@/lib/store";
import { submitEventRegistration } from "@/lib/api";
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
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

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

  const handleInternalRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setSubmitting(true);
    const res = await submitEventRegistration(evt.id, {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      organization: organization.trim(),
      notes: notes.trim(),
    });
    setSubmitting(false);
    if (res.ok) setConfirmedRef(res.reference);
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
                    {evt.capacity && (
                      <span
                        className="etiquette rounded-full border px-3 py-1 inline-flex items-center gap-1"
                        style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                      >
                        <Users className="h-3 w-3 text-[#34A853]" />
                        {evt.capacity} places
                      </span>
                    )}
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
                <div className="apf-surface-card p-6 md:p-8 space-y-5">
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
                <div id="inscription-formulaire" className="apf-surface-card p-6 md:p-8 border-t-4 border-t-[#4285F4]">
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
                          Nous avons bien enregistré votre inscription à <strong>{evt.title}</strong> ({dt.full}, {evt.startTime} – {evt.endTime}) à <strong>{evt.venue}</strong>.
                        </p>
                      </div>

                      <div
                        className="rounded-xl border px-4 py-3 text-xs font-mono-badge flex items-center justify-between"
                        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)" }}
                      >
                        <span style={{ color: "var(--muted)" }}>Code de confirmation</span>
                        <span className="font-bold text-[#4285F4]">{confirmedRef}</span>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <a
                          href="/api/agenda.ics"
                          className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2b6ee0]"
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
                          Partager / Confirmer sur WhatsApp
                        </a>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleInternalRegister} className="space-y-4">
                      <div>
                        <span className="etiquette font-bold text-[#4285F4]">Inscription intégrée</span>
                        <h2 className="font-apf text-xl md:text-2xl font-bold mt-1" style={{ color: "var(--title)" }}>
                          Réservez votre place directement
                        </h2>
                        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                          Confirmation instantanée avec récapitulatif et fichier calendrier .ics.
                        </p>
                      </div>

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
                        {submitting ? "Validation..." : "Confirmer mon inscription"}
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

      <EventSponsorsSection eventId={evt.id} eventTitle={evt.title} />
    </div>
  );
}
