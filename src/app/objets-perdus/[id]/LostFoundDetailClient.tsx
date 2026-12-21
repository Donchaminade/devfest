"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  MessageCircle,
  PackageSearch,
  User,
  X,
  ZoomIn,
} from "lucide-react";
import { ShareMenu } from "@/components/ShareMenu";
import { CONTACT_EMAIL } from "@/lib/seed-data";
import { getSiteUrl } from "@/lib/site-url";
import type { LostFoundItem } from "@/lib/types";

const WHATSAPP_NUMBER = "22899181625";

function buildLostFoundWhatsAppUrl(item: LostFoundItem): string {
  const text =
    item.type === "lost"
      ? `Bonjour GDG Lomé, j'ai une information concernant l'objet perdu "${item.itemTitle}" lors de ${item.eventTitle}.`
      : `Bonjour GDG Lomé, je vous contacte au sujet de l'objet retrouvé "${item.itemTitle}" lors de ${item.eventTitle}.`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

function buildLostFoundMailtoUrl(item: LostFoundItem): string {
  const subject =
    item.type === "lost"
      ? `[Objet perdu] ${item.itemTitle} — ${item.eventTitle}`
      : `[Objet trouvé] ${item.itemTitle} — ${item.eventTitle}`;
  const body =
    item.type === "lost"
      ? `Bonjour l'équipe GDG Lomé,\n\nJe vous écris au sujet de l'objet perdu "${item.itemTitle}" signalé lors de ${item.eventTitle}.\n\nInformations :\n`
      : `Bonjour l'équipe GDG Lomé,\n\nJe vous écris au sujet de l'objet égaré retrouvé "${item.itemTitle}" lors de ${item.eventTitle}.\n\nInformations :\n`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function formatDateFr(raw?: string): string {
  if (!raw) return "";
  const iso = raw.includes("T") ? raw : raw.replace(" ", "T");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function LostFoundDetailClient({ item }: { item: LostFoundItem }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState(() => `${getSiteUrl()}/objets-perdus/${item.id}`);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setShareUrl(`${window.location.origin}/objets-perdus/${item.id}`);
    }
  }, [item.id]);

  const images = item.images || [];
  const isLost = item.type === "lost";
  const isResolved = item.status === "resolved";
  const safeIdx = images.length > 0 ? Math.min(activeIdx, images.length - 1) : 0;

  const goPrev = useCallback(() => {
    if (images.length <= 1) return;
    setActiveIdx((i) => (i - 1 + images.length) % images.length);
  }, [images.length]);

  const goNext = useCallback(() => {
    if (images.length <= 1) return;
    setActiveIdx((i) => (i + 1) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, goNext, goPrev]);

  const shareText =
    item.type === "lost"
      ? `Objet perdu lors de ${item.eventTitle} (GDG Lomé) : ${item.itemTitle}. Aidez-nous à le retrouver !`
      : `Objet retrouvé lors de ${item.eventTitle} (GDG Lomé) : ${item.itemTitle}. Connaissez-vous son propriétaire ?`;

  return (
    <div className="apf-container py-8 sm:py-12">
      {/* Top breadcrumb / back link */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/objets-perdus"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white dark:bg-[#161922] px-4 py-2 text-xs sm:text-sm font-semibold text-[#111827] dark:text-white transition-colors hover:border-[#4285F4] hover:text-[#4285F4]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux objets perdus
        </Link>

        <nav aria-label="Fil d'Ariane" className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-slate-400">
          <Link href="/" className="hover:text-[#4285F4] transition-colors">
            Accueil
          </Link>
          <span>/</span>
          <Link href="/objets-perdus" className="hover:text-[#4285F4] transition-colors">
            Objets perdus
          </Link>
          <span>/</span>
          <span className="max-w-[220px] truncate text-[#111827] dark:text-white">
            {item.itemTitle}
          </span>
        </nav>
      </div>

      {/* Main 2-column detail surface */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Interactive Multi-Photo Gallery */}
        <div className="lg:col-span-7 space-y-3.5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#161922]">
            {images.length > 0 ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={images[safeIdx]}
                  alt={`${item.itemTitle} — photo ${safeIdx + 1}`}
                  onClick={() => setLightboxOpen(true)}
                  className="h-full w-full cursor-zoom-in object-contain bg-[#F1F5F9] dark:bg-[#11131A]"
                />

                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Agrandir la photo"
                  className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-full bg-[#111827]/80 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-[#111827]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  Agrandir
                </button>

                {images.length > 1 && (
                  <>
                    <span className="absolute top-3.5 right-3.5 rounded-full bg-[#111827]/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                      {safeIdx + 1} / {images.length}
                    </span>

                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Photo précédente"
                      className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#111827] shadow-md transition-colors hover:bg-white"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Photo suivante"
                      className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#111827] shadow-md transition-colors hover:bg-white"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 text-[#94A3B8]">
                <PackageSearch className="h-14 w-14 opacity-45" />
                <span className="text-sm font-medium">Aucune photo disponible pour cette annonce</span>
              </div>
            )}
          </div>

          {/* Thumbnail strip for all images */}
          {images.length > 1 && (
            <div className="flex flex-wrap items-center gap-2.5">
              {images.map((src, idx) => {
                const isActive = idx === safeIdx;
                return (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`Voir la photo ${idx + 1}`}
                    className={
                      "relative h-16 w-16 sm:h-20 sm:w-20 overflow-hidden rounded-2xl border-2 transition-all " +
                      (isActive
                        ? "border-[#4285F4] ring-2 ring-[#4285F4]/25"
                        : "border-[var(--border)] opacity-75 hover:opacity-100")
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Miniature ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Full Details, Contact & Share */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-[var(--border)] bg-white dark:bg-[#161922] p-6 sm:p-7 space-y-5">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold " +
                  (isLost
                    ? "bg-[#FEF2F2] text-[#DC2626] dark:bg-[#EA4335]/15 dark:text-[#FCA5A5]"
                    : "bg-[#ECFDF5] text-[#059669] dark:bg-[#34A853]/15 dark:text-[#6EE7B7]")
                }
              >
                {isLost ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {isLost ? "Objet perdu" : "Objet trouvé"}
              </span>

              <span
                className={
                  "inline-flex items-center rounded-full px-3 py-1 text-xs font-bold " +
                  (isResolved
                    ? "bg-[#F1F5F9] text-[#475569] dark:bg-slate-800 dark:text-slate-300"
                    : "bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#4285F4]/15 dark:text-[#93C5FD]")
                }
              >
                {isResolved ? "Restitué" : "En recherche"}
              </span>
            </div>

            {/* Event & Title */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#4285F4]">
                {item.eventTitle}
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold leading-tight text-[#111827] dark:text-white">
                {item.itemTitle}
              </h1>
            </div>

            {/* Structured Info Card */}
            <div className="rounded-2xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] p-4 space-y-2.5 text-sm">
              {item.locationHint && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4285F4]" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      Lieu / Indice
                    </p>
                    <p className="font-medium text-[#111827] dark:text-white">
                      {item.locationHint}
                    </p>
                  </div>
                </div>
              )}

              {item.createdAt && (
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#4285F4]" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      Date de publication
                    </p>
                    <p className="font-medium text-[#111827] dark:text-white">
                      {formatDateFr(item.createdAt)}
                    </p>
                  </div>
                </div>
              )}

              {item.personName && (
                <div className="flex items-start gap-2.5">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-[#4285F4]" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      Signalé par
                    </p>
                    <p className="font-medium text-[#111827] dark:text-white">
                      {item.personName}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Full Description */}
            {item.description && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-2">
                  Description détaillée
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#374151] dark:text-slate-300">
                  {item.description}
                </p>
              </div>
            )}

            {/* Team Contact Note */}
            {item.contactNote && (
              <div className="rounded-2xl border border-[#4285F4]/25 bg-[#EFF6FF] dark:bg-[#4285F4]/10 p-4 text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
                <p className="text-[11px] font-bold uppercase tracking-wider mb-1 text-[#1D4ED8] dark:text-[#93C5FD]">
                  Note de l&apos;équipe GDG Lomé
                </p>
                <p className="whitespace-pre-line leading-relaxed">{item.contactNote}</p>
              </div>
            )}

            {/* Contact & Share Actions */}
            <div className="border-t border-[var(--border)] pt-5 space-y-3">
              {!isResolved && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <a
                    href={buildLostFoundWhatsAppUrl(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#34A853] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#2B8E44]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>

                  <a
                    href={buildLostFoundMailtoUrl(item)}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-white dark:bg-[#1E2230] px-4 py-3 text-sm font-bold text-[#111827] dark:text-white transition-colors hover:border-[#4285F4] hover:text-[#4285F4]"
                  >
                    <Mail className="h-4 w-4" />
                    Par e-mail
                  </a>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Vous reconnaissez cet objet ? Partagez l&apos;annonce autour de vous.
                </p>
                <ShareMenu
                  url={shareUrl}
                  title={`${item.itemTitle} — Objets perdus GDG Lomé`}
                  text={shareText}
                  align="right"
                  variant="button"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen &&
        images.length > 0 &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={item.itemTitle}
            onClick={() => setLightboxOpen(false)}
          >
            <div
              className="relative flex max-h-[90vh] max-w-4xl flex-col items-center"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="absolute -top-11 right-0 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/25"
                aria-label="Fermer l'aperçu"
              >
                <X className="h-4 w-4" />
                Fermer
              </button>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={images[safeIdx]}
                alt={item.itemTitle}
                className="max-h-[78vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
              />

              <div className="mt-3 flex items-center gap-4 text-xs font-semibold text-white/90">
                <span>{item.itemTitle}</span>
                {images.length > 1 && (
                  <>
                    <span className="text-white/40">•</span>
                    <span>
                      Photo {safeIdx + 1} / {images.length}
                    </span>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    className="absolute left-2 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                    aria-label="Photo précédente"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                    aria-label="Photo suivante"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
