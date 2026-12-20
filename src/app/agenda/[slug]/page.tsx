"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  MessageCircle,
  Share2,
  Ticket,
} from "lucide-react";
import { useSiteData } from "@/lib/store";
import { buildWhatsAppUrl } from "@/lib/seed-data";
import { categoryColor, formatShortDateParts } from "@/lib/format";

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const { events } = useSiteData();
  const evt = events.find((e) => e.slug === params.slug);

  if (!evt) {
    return (
      <div className="cadre py-16 text-center space-y-4">
        <h1 className="section-title">Événement introuvable</h1>
        <Link
          href="/agenda"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#4285F4]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à l&apos;agenda
        </Link>
      </div>
    );
  }

  const dt = formatShortDateParts(evt.date);
  const colors = categoryColor(evt.category);
  const waHref = buildWhatsAppUrl(
    evt.whatsappMessage ||
      `Bonjour GDG Lomé, je souhaite confirmer ma présence à ${evt.title} (${dt.full}). Nom : `
  );

  const shareEvent = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({ title: evt.title, url: window.location.href }).catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
  };

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up">
      <Link
        href="/agenda"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4285F4] hover:underline mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à l&apos;agenda
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="overflow-hidden rounded-[24px] card-surface">
            <div className="aspect-[16/9] overflow-hidden">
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
                  style={{
                    borderColor: "var(--border)",
                    color: "var(--muted)",
                  }}
                >
                  {evt.format}
                </span>
              </div>

              <h1
                className="font-display text-4xl md:text-5xl font-extrabold uppercase leading-[0.96]"
                style={{ color: "var(--title)" }}
              >
                {evt.title}
              </h1>

              {evt.subtitle && (
                <p className="text-lg font-medium" style={{ color: "var(--muted)" }}>
                  {evt.subtitle}
                </p>
              )}

              <p className="text-base leading-relaxed pt-2" style={{ color: "var(--ink)" }}>
                {evt.description}
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {evt.themes.map((th) => (
                  <span
                    key={th}
                    className="rounded-full px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--surface-subtle)",
                      color: "var(--muted)",
                    }}
                  >
                    #{th}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {evt.program && evt.program.length > 0 && (
            <div className="rounded-[24px] p-6 md:p-8 card-surface space-y-5">
              <h2 className="text-xl font-bold" style={{ color: "var(--title)" }}>
                Programme détaillé
              </h2>
              <div className="space-y-3">
                {evt.program.map((slot, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-4 rounded-xl border p-3.5"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <span className="etiquette font-bold text-[#4285F4] shrink-0 pt-0.5">
                      {slot.time}
                    </span>
                    <div>
                      <p className="font-semibold text-sm" style={{ color: "var(--title)" }}>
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

        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-[24px] p-6 card-surface space-y-5">
            <h2 className="text-lg font-bold" style={{ color: "var(--title)" }}>
              Infos pratiques
            </h2>

            <div className="space-y-3.5 text-sm">
              <div className="flex items-start gap-3">
                <Calendar className="h-4 w-4 text-[#4285F4] shrink-0 mt-0.5" />
                <p className="font-semibold capitalize" style={{ color: "var(--title)" }}>
                  {dt.full}
                </p>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-[#F9AB00] shrink-0 mt-0.5" />
                <p style={{ color: "var(--ink)" }}>
                  {evt.startTime} – {evt.endTime} (GMT · Lomé)
                </p>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#EA4335] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold" style={{ color: "var(--title)" }}>
                    {evt.venue}
                  </p>
                  {evt.address && (
                    <p className="text-xs" style={{ color: "var(--muted)" }}>
                      {evt.address}
                    </p>
                  )}
                </div>
              </div>

              {evt.priceLabel && (
                <div className="flex items-start gap-3">
                  <Ticket className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
                  <p className="font-semibold text-[#137333]">{evt.priceLabel}</p>
                </div>
              )}
            </div>

            <div className="pt-2 space-y-2.5">
              {evt.status === "upcoming" && (
                <>
                  {evt.registrationActive !== false && evt.registrationUrl ? (
                    <a
                      href={evt.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#4285F4] hover:bg-[#2b6ee0] px-5 py-3 text-sm font-semibold text-white transition-colors"
                    >
                      {evt.registrationLabel || "S'inscrire maintenant"}
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="flex w-full items-center justify-center rounded-full border px-5 py-3 text-sm font-semibold opacity-60 cursor-not-allowed"
                      style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                    >
                      Inscriptions bientôt ouvertes
                    </button>
                  )}

                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Question sur WhatsApp
                  </a>
                </>
              )}

              <div className="grid grid-cols-2 gap-2">
                <a
                  href="/api/agenda.ics"
                  className="flex items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-semibold transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--ink)" }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Ajouter (.ics)
                </a>
                <button
                  type="button"
                  onClick={shareEvent}
                  className="flex items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                  style={{ borderColor: "var(--border)", color: "var(--ink)" }}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Partager
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
