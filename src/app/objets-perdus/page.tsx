"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  PackageSearch,
  RotateCcw,
  Search,
  X,
  ZoomIn,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { fetchLostFoundItems } from "@/lib/api";
import { useSiteData } from "@/lib/store";
import { CONTACT_EMAIL } from "@/lib/seed-data";
import type { LostFoundItem, LostFoundStatus, LostFoundType } from "@/lib/types";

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

function LostFoundCard({
  item,
  onOpenLightbox,
}: {
  item: LostFoundItem;
  onOpenLightbox: (images: string[], index: number, title: string) => void;
}) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const images = item.images || [];
  const mainImg = images[activeImgIdx] || images[0] || "";
  const isLost = item.type === "lost";
  const isOpen = item.status === "open";
  const dateLabel = formatDateFr(item.createdAt);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922] shadow-sm transition-shadow hover:shadow-md">
      {/* Media area */}
      <div className="relative bg-[#F8FAFC] dark:bg-[#1E2230]">
        {mainImg ? (
          <button
            type="button"
            onClick={() => onOpenLightbox(images, activeImgIdx, item.itemTitle)}
            className="group relative block w-full aspect-[16/10] overflow-hidden text-left focus:outline-none"
            aria-label={`Agrandir la photo de ${item.itemTitle}`}
          >
            <img
              src={mainImg}
              alt={item.itemTitle}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-[#111827]/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <ZoomIn className="h-3.5 w-3.5" />
              {images.length > 1 ? `${activeImgIdx + 1}/${images.length}` : "Agrandir"}
            </span>
          </button>
        ) : (
          <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 text-[#94A3B8]">
            <ImageIcon className="h-9 w-9 opacity-60" />
            <span className="text-xs font-medium">Aucune photo jointe</span>
          </div>
        )}

        {/* Top badges overlay */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white shadow-sm"
            style={{ backgroundColor: isLost ? "#EA4335" : "#34A853" }}
          >
            {isLost ? (
              <>
                <AlertCircle className="h-3 w-3" />
                Objet perdu
              </>
            ) : (
              <>
                <PackageSearch className="h-3 w-3" />
                Objet trouvé
              </>
            )}
          </span>
          <span
            className={
              isOpen
                ? "inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#92400E] shadow-sm border border-[#F9AB00]/40"
                : "inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#166534] shadow-sm border border-[#34A853]/40"
            }
          >
            {!isOpen && <CheckCircle2 className="h-3 w-3 text-[#34A853]" />}
            {isOpen ? "En recherche" : "Restitué"}
          </span>
        </div>
      </div>

      {/* Multi-image thumbnail strip */}
      {images.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1B1F2B] px-3 py-2">
          {images.map((src, idx) => (
            <button
              key={`${item.id}-thumb-${idx}`}
              type="button"
              onClick={() => setActiveImgIdx(idx)}
              className={
                "relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all " +
                (idx === activeImgIdx
                  ? "border-[#4285F4] ring-2 ring-[#4285F4]/25"
                  : "border-transparent opacity-70 hover:opacity-100")
              }
              aria-label={`Voir photo ${idx + 1}`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#4285F4]">
          <span className="truncate">{item.eventTitle}</span>
          {dateLabel && (
            <>
              <span aria-hidden="true" className="text-[#CBD5E1]">•</span>
              <span className="inline-flex items-center gap-1 text-[#64748B] font-normal">
                <Calendar className="h-3.5 w-3.5" />
                {dateLabel}
              </span>
            </>
          )}
        </div>

        <h2 className="text-lg font-bold tracking-tight text-[#111827] dark:text-white leading-snug">
          {item.itemTitle}
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-[#374151] dark:text-slate-300">
          {isLost ? (
            <>
              Lors de <strong className="font-semibold text-[#111827] dark:text-white">{item.eventTitle}</strong>,{" "}
              <strong className="font-semibold text-[#111827] dark:text-white">
                {item.personName || "un participant"}
              </strong>{" "}
              a perdu <strong className="font-semibold text-[#111827] dark:text-white">{item.itemTitle}</strong>.
              Prière de nous envoyer un message si vous l&apos;avez aperçu chez quelqu&apos;un ou si vous-même l&apos;avez pris par erreur.
            </>
          ) : (
            <>
              Objet égaré retrouvé lors de{" "}
              <strong className="font-semibold text-[#111827] dark:text-white">{item.eventTitle}</strong> :{" "}
              <strong className="font-semibold text-[#111827] dark:text-white">{item.itemTitle}</strong>.
              Si cet objet vous appartient ou si vous reconnaissez son propriétaire, prière de nous contacter.
            </>
          )}
        </p>

        {item.description && (
          <p className="mt-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-xs leading-relaxed text-[#4B5563] dark:text-slate-300 border border-[var(--border)]">
            {item.description}
          </p>
        )}

        <div className="mt-3 space-y-1.5 text-xs text-[#64748B] dark:text-slate-400">
          {item.locationHint && (
            <div className="flex items-start gap-1.5">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EA4335]" />
              <span>{item.locationHint}</span>
            </div>
          )}
          {item.contactNote && (
            <div className="flex items-start gap-1.5 text-[#166534] dark:text-emerald-300 font-medium">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34A853]" />
              <span>{item.contactNote}</span>
            </div>
          )}
        </div>

        {/* Contact CTAs on open items */}
        <div className="mt-5 pt-4 border-t border-[var(--border)]">
          {isOpen ? (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildLostFoundWhatsAppUrl(item)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#34A853] px-3.5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-95 whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp GDG Lomé
              </a>
              <a
                href={buildLostFoundMailtoUrl(item)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-white dark:bg-[#1E2230] px-3.5 py-2.5 text-xs font-bold text-[#111827] dark:text-white transition-colors hover:border-[#4285F4] hover:text-[#4285F4] whitespace-nowrap"
              >
                <Mail className="h-3.5 w-3.5" />
                Email
              </a>
            </div>
          ) : (
            <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-bold text-[#166534] dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 text-[#34A853]" />
              Cet objet a été restitué
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ObjetsPerdusPage() {
  const { events } = useSiteData();
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState<"all" | LostFoundType>("all");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | LostFoundStatus>("open");
  const [searchQuery, setSearchQuery] = useState("");

  const [lightbox, setLightbox] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchLostFoundItems().then((rows) => {
      if (!active) return;
      setItems(rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const closeLightbox = useCallback(() => setLightbox(null), []);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
        );
      }
      if (e.key === "ArrowLeft") {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
            : null
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, closeLightbox]);

  const eventOptions = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((it) => {
      if (it.eventTitle) map.set(it.eventTitle, it.eventTitle);
    });
    events.forEach((ev) => {
      if (ev.title && !map.has(ev.title)) map.set(ev.title, ev.title);
    });
    return Array.from(map.values());
  }, [items, events]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (eventFilter !== "all" && item.eventTitle !== eventFilter) return false;
      if (q) {
        const hay = [
          item.itemTitle,
          item.eventTitle,
          item.personName || "",
          item.description || "",
          item.locationHint || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, typeFilter, statusFilter, eventFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      open: items.filter((i) => i.status === "open").length,
      lost: items.filter((i) => i.type === "lost" && i.status === "open").length,
      found: items.filter((i) => i.type === "found" && i.status === "open").length,
      resolved: items.filter((i) => i.status === "resolved").length,
    };
  }, [items]);

  const resetFilters = () => {
    setTypeFilter("all");
    setEventFilter("all");
    setStatusFilter("all");
    setSearchQuery("");
  };

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="GDG LOMÉ · ENTRAIDE COMMUNAUTAIRE"
        breadcrumbLabel="Objets perdus & trouvés"
        title={
          <>
            Objets <span className="text-[#EA4335]">perdus</span> &amp;{" "}
            <span className="text-[#34A853]">trouvés</span>
          </>
        }
        subtitle="Retrouvez les objets signalés perdus ou égarés lors des événements GDG Lomé. Chaque publication alerte automatiquement les abonnés de notre newsletter."
        accent="red"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                "Bonjour GDG Lomé, je souhaite signaler un objet perdu ou trouvé lors d'un événement."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#34A853] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
            >
              <MessageCircle className="h-4 w-4" />
              Signaler un objet sur WhatsApp
            </a>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white dark:bg-[#161922] px-3 py-1.5 text-[#111827] dark:text-white">
                <span className="h-2 w-2 rounded-full bg-[#EA4335]" />
                {counts.lost} perdu{counts.lost > 1 ? "s" : ""}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white dark:bg-[#161922] px-3 py-1.5 text-[#111827] dark:text-white">
                <span className="h-2 w-2 rounded-full bg-[#34A853]" />
                {counts.found} trouvé{counts.found > 1 ? "s" : ""}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white dark:bg-[#161922] px-3 py-1.5 text-[#64748B] dark:text-slate-300">
                {counts.resolved} restitué{counts.resolved > 1 ? "s" : ""}
              </span>
            </div>
          </div>
        }
      />

      <section className="apf-container py-10">
        {/* Filter Bar */}
        <div className="mb-8 rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Type filter */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: "Tous" },
                  { id: "lost", label: "Objets perdus" },
                  { id: "found", label: "Objets trouvés / égarés" },
                ] as const
              ).map((opt) => {
                const active = typeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={
                      "rounded-full px-3.5 py-2 text-xs font-bold transition-colors " +
                      (active
                        ? opt.id === "lost"
                          ? "bg-[#EA4335] text-white"
                          : opt.id === "found"
                          ? "bg-[#34A853] text-white"
                          : "bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
                        : "border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] text-[#374151] dark:text-slate-300 hover:border-[#4285F4]")
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Status filter */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] p-1">
              {(
                [
                  { id: "open", label: "En recherche" },
                  { id: "resolved", label: "Restitués" },
                  { id: "all", label: "Tous" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={
                    "rounded-full px-3 py-1.5 text-xs font-bold transition-colors " +
                    (statusFilter === st.id
                      ? "bg-[#4285F4] text-white shadow-sm"
                      : "text-[#4B5563] dark:text-slate-300 hover:text-[#111827] dark:hover:text-white")
                  }
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Second row: Event dropdown + search */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-7">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un objet, un prénom, un lieu..."
                className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] py-2.5 pl-10 pr-4 text-sm text-[#111827] dark:text-white placeholder:text-[#94A3B8] focus:border-[#4285F4] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-5">
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                aria-label="Filtrer par événement"
                className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-sm font-medium text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
              >
                <option value="all">Tous les événements</option>
                {eventOptions.map((evTitle) => (
                  <option key={evTitle} value={evTitle}>
                    {evTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Grid / Loading / Empty state */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 animate-pulse rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922]"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922] px-6 py-16 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F8FAFC] dark:bg-[#1E2230] text-[#4285F4]">
              <PackageSearch className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-[#111827] dark:text-white">
              Aucun objet ne correspond à ces filtres
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B] dark:text-slate-400">
              {items.length === 0
                ? "Aucun objet perdu ou égaré n'est actuellement publié. Si vous avez perdu ou trouvé un objet lors d'un événement GDG Lomé, contactez-nous sur WhatsApp."
                : "Essayez d'élargir vos critères de recherche ou d'afficher également les objets restitués."}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-4 py-2.5 text-xs font-bold text-[#111827] dark:text-white hover:border-[#4285F4]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser les filtres
                </button>
              )}
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                  "Bonjour GDG Lomé, je souhaite signaler un objet perdu ou trouvé lors d'un événement."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#34A853] px-5 py-2.5 text-xs font-bold text-white hover:opacity-95"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Contacter l&apos;équipe GDG Lomé
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <LostFoundCard
                key={item.id}
                item={item}
                onOpenLightbox={(imgs, idx, title) =>
                  setLightbox({ images: imgs, index: idx, title })
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={closeLightbox}
        >
          <div
            className="relative flex max-h-[90vh] max-w-4xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeLightbox}
              className="absolute -top-11 right-0 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/25"
              aria-label="Fermer l'aperçu"
            >
              <X className="h-4 w-4" />
              Fermer
            </button>

            <img
              src={lightbox.images[lightbox.index]}
              alt={lightbox.title}
              className="max-h-[78vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
            />

            <div className="mt-3 flex items-center gap-4 text-xs font-semibold text-white/90">
              <span>{lightbox.title}</span>
              {lightbox.images.length > 1 && (
                <>
                  <span className="text-white/40">•</span>
                  <span>
                    Photo {lightbox.index + 1} / {lightbox.images.length}
                  </span>
                </>
              )}
            </div>

            {lightbox.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.images.length) % prev.images.length,
                          }
                        : null
                    )
                  }
                  className="absolute left-2 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label="Photo précédente"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? { ...prev, index: (prev.index + 1) % prev.images.length }
                        : null
                    )
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label="Photo suivante"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
