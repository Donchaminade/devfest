"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageCircle,
  PackageSearch,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { ShareMenu } from "@/components/ShareMenu";
import {
  fetchLostFoundItems,
  resolvePublicMediaUrl,
  submitPublicLostFound,
  uploadPublicLostFoundImage,
} from "@/lib/api";
import { getSiteUrl } from "@/lib/site-url";
import { isLostFoundReturned } from "@/lib/lost-found-privacy";
import { useSiteData } from "@/lib/store";
import type { LostFoundItem, LostFoundStatus, LostFoundType } from "@/lib/types";

const WHATSAPP_NUMBER = "22899181625";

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

function LostFoundProductCard({
  item,
  origin,
  onNavigate,
}: {
  item: LostFoundItem;
  origin: string;
  onNavigate: (href: string) => void;
}) {
  const isLost = item.type === "lost";
  const isResolved = isLostFoundReturned(item.status);
  const cover = item.images[0];
  const detailHref = `/objets-perdus/${item.id}`;
  const shareUrl = `${origin}${detailHref}`;
  const shareText =
    item.type === "lost"
      ? `Objet perdu lors de ${item.eventTitle} (GDG Lomé) : ${item.itemTitle}. Aidez-nous à le retrouver !`
      : `Objet retrouvé lors de ${item.eventTitle} (GDG Lomé) : ${item.itemTitle}. Connaissez-vous son propriétaire ?`;

  const interactiveProps = isResolved
    ? {}
    : {
        role: "link",
        tabIndex: 0,
        onClick: () => onNavigate(detailHref),
        onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onNavigate(detailHref);
          }
        },
      };

  return (
    <article
      {...interactiveProps}
      data-returned={isResolved ? "true" : undefined}
      className={
        "group relative flex flex-col rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922] transition-all duration-200 " +
        (isResolved
          ? ""
          : "hover:border-[#4285F4]/60 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4] cursor-pointer")
      }
    >
      {/* Product-style 4:3 image container */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-2xl bg-[#F8FAFC] dark:bg-[#1E2230]">
        {cover ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cover}
            alt={isResolved ? "Photo masquée — objet restitué à son propriétaire" : item.itemTitle}
            loading="lazy"
            draggable={isResolved ? false : undefined}
            aria-hidden={isResolved ? true : undefined}
            className={
              isResolved
                ? "pointer-events-none h-full w-full select-none object-cover scale-110 blur-xl"
                : "h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            }
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#94A3B8]">
            <PackageSearch className="h-10 w-10 opacity-50" />
            <span className="text-xs font-medium">Aucune photo</span>
          </div>
        )}

        {/* Objet restitué : voile + cachet « RESTITUÉ » */}
        {isResolved && (
          <>
            <div className="pointer-events-none absolute inset-0 bg-slate-900/30" aria-hidden="true" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
              <span
                className="inline-flex -rotate-12 items-center gap-2 rounded-lg border-2 border-[#1E8E3E] bg-white/95 px-4 py-2 text-lg font-extrabold uppercase tracking-[0.18em] text-[#1E8E3E] shadow-sm sm:px-5 sm:text-xl"
                style={{ outline: "3px solid rgba(255,255,255,0.85)", outlineOffset: "3px" }}
              >
                <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.4} />
                Restitué
              </span>
            </div>
            <span className="sr-only">Objet restitué à son propriétaire : photos et détails masqués.</span>
          </>
        )}

        {/* Top badges */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span
            className={
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm " +
              (isLost
                ? "bg-[#EA4335] text-white"
                : "bg-[#34A853] text-white")
            }
          >
            {isLost ? (
              <AlertCircle className="h-3 w-3" />
            ) : (
              <CheckCircle2 className="h-3 w-3" />
            )}
            {isLost ? "Objet perdu" : "Objet trouvé"}
          </span>

          <span
            className={
              "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm " +
              (isResolved
                ? "bg-[#111827]/85 text-white"
                : "bg-white/95 text-[#111827]")
            }
          >
            {isResolved ? "Restitué" : "En recherche"}
          </span>
        </div>

        {/* Multi-image badge (masqué pour les objets restitués : galerie verrouillée) */}
        {!isResolved && item.images.length > 1 && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#111827]/80 px-2.5 py-1 text-[11px] font-semibold text-white">
            <ImageIcon className="h-3 w-3" />
            {item.images.length} photos
          </span>
        )}
      </div>

      {/* Compact product-style body */}
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#4285F4] truncate">
          {item.eventTitle}
        </p>

        <h3
          className={
            "mt-1 line-clamp-2 text-base font-bold leading-snug text-[#111827] dark:text-white transition-colors " +
            (isResolved ? "" : "group-hover:text-[#4285F4]")
          }
        >
          {isResolved ? (
            <span>{item.itemTitle}</span>
          ) : (
            <Link
              href={detailHref}
              onClick={(e) => e.stopPropagation()}
              className="hover:text-[#4285F4]"
            >
              {item.itemTitle}
            </Link>
          )}
        </h3>

        <div className="mt-2.5 space-y-1 text-xs text-[#64748B] dark:text-slate-400">
          {item.locationHint && (
            <p className="flex items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
              <span className="truncate">{item.locationHint}</span>
            </p>
          )}
          {item.createdAt && (
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
              <span>Publié le {formatDateFr(item.createdAt)}</span>
            </p>
          )}
        </div>

        {/* Card footer */}
        {isResolved ? (
          <div className="mt-auto mt-4 flex items-center gap-1.5 border-t border-[var(--border)] pt-3.5 text-xs font-semibold text-[#64748B] dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#1E8E3E]" />
            <span>Restitué à son propriétaire · Photos et détails masqués</span>
          </div>
        ) : (
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5 mt-4">
            <Link
              href={detailHref}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#4285F4]"
            >
              Voir les détails
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <ShareMenu
              url={shareUrl}
              title={`${item.itemTitle} — Objets perdus GDG Lomé`}
              text={shareText}
              align="right"
              variant="compact"
            />
          </div>
        )}
      </div>
    </article>
  );
}

function PublicDeclarationModal({
  events,
  onClose,
}: {
  events: { slug: string; title: string }[];
  onClose: () => void;
}) {
  const [type, setType] = useState<LostFoundType>("lost");
  const [selectedEventSlug, setSelectedEventSlug] = useState<string>(
    events[0]?.slug || "__custom__"
  );
  const [customEventTitle, setCustomEventTitle] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationHint, setLocationHint] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [reporterName, setReporterName] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setError(null);
    const remaining = Math.max(0, 3 - images.length);
    if (remaining === 0) {
      setError("Vous pouvez ajouter au maximum 3 photos.");
      return;
    }
    const toUpload = files.slice(0, remaining);
    setUploading(true);
    try {
      for (const file of toUpload) {
        if (file.size > 5 * 1024 * 1024) {
          setError(`Le fichier "${file.name}" dépasse 5 Mo.`);
          continue;
        }
        const res = await uploadPublicLostFoundImage(file);
        if (res.ok) {
          setImages((prev) => [...prev, res.url].slice(0, 3));
        } else {
          setError(res.error);
        }
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const matchedEvent = events.find((ev) => ev.slug === selectedEventSlug);
    const resolvedEventTitle =
      selectedEventSlug === "__custom__"
        ? customEventTitle.trim()
        : matchedEvent?.title || customEventTitle.trim();

    if (!resolvedEventTitle) {
      setError("Veuillez indiquer l'événement concerné.");
      return;
    }
    if (!itemTitle.trim()) {
      setError("Veuillez indiquer le nom de l'objet.");
      return;
    }
    if (!reporterName.trim()) {
      setError("Veuillez saisir votre nom complet.");
      return;
    }
    if (!reporterEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail.trim())) {
      setError("Veuillez saisir une adresse e-mail valide pour recevoir la décision.");
      return;
    }

    setSubmitting(true);
    const res = await submitPublicLostFound({
      type,
      eventSlug: selectedEventSlug === "__custom__" ? "" : selectedEventSlug,
      eventTitle: resolvedEventTitle,
      itemTitle: itemTitle.trim(),
      description: description.trim(),
      locationHint: locationHint.trim(),
      images,
      reporterName: reporterName.trim(),
      reporterEmail: reporterEmail.trim(),
      reporterPhone: reporterPhone.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSuccessMsg(res.message);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3 sm:p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Déclarer un objet perdu ou trouvé"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-white dark:bg-[#161922] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-[#111827] dark:text-white">
              Déclarer un objet perdu ou retrouvé
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Votre déclaration sera vérifiée par l&apos;équipe GDG Lomé avant mise en ligne.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le formulaire"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] text-[#4B5563] dark:text-slate-300 hover:border-[#4285F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {successMsg ? (
          <div className="p-6 sm:p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#34A853]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#111827] dark:text-white">
              Déclaration envoyée avec succès
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#4B5563] dark:text-slate-300">
              {successMsg}
            </p>
            <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
              Un e-mail de confirmation ou de suivi vous sera envoyé à{" "}
              <span className="font-semibold text-[#111827] dark:text-white">{reporterEmail}</span>.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-[#4285F4] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#3367D6]"
            >
              Retour aux objets perdus
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Type */}
            <div>
              <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-2">
                Type de déclaration *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setType("lost")}
                  className={
                    "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors " +
                    (type === "lost"
                      ? "border-[#EA4335] bg-[#FEF2F2] text-[#DC2626] dark:bg-[#EA4335]/15 dark:text-[#FCA5A5]"
                      : "border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] text-[#4B5563] dark:text-slate-300")
                  }
                >
                  <AlertCircle className="h-4 w-4" />
                  J&apos;ai perdu un objet
                </button>
                <button
                  type="button"
                  onClick={() => setType("found")}
                  className={
                    "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors " +
                    (type === "found"
                      ? "border-[#34A853] bg-[#ECFDF5] text-[#059669] dark:bg-[#34A853]/15 dark:text-[#6EE7B7]"
                      : "border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] text-[#4B5563] dark:text-slate-300")
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  J&apos;ai retrouvé un objet
                </button>
              </div>
            </div>

            {/* Event + Item title */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1.5">
                  Événement concerné *
                </label>
                <select
                  value={selectedEventSlug}
                  onChange={(e) => setSelectedEventSlug(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
                >
                  {events.map((ev) => (
                    <option key={ev.slug} value={ev.slug}>
                      {ev.title}
                    </option>
                  ))}
                  <option value="__custom__">Autre événement…</option>
                </select>
                {selectedEventSlug === "__custom__" && (
                  <input
                    type="text"
                    value={customEventTitle}
                    onChange={(e) => setCustomEventTitle(e.target.value)}
                    placeholder="Ex: DevFest Lomé 2026"
                    required
                    className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1.5">
                  Nom de l&apos;objet *
                </label>
                <input
                  type="text"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Ex: Chargeur USB-C MacBook 65W"
                  required
                  className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
                />
              </div>
            </div>

            {/* Location & Description */}
            <div>
              <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1.5">
                Lieu / indice (optionnel)
              </label>
              <input
                type="text"
                value={locationHint}
                onChange={(e) => setLocationHint(e.target.value)}
                placeholder="Ex: Salle principale, rangée 3 ou stand accueil"
                className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1.5">
                Description détaillée (optionnel)
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Couleur, marque, signe distinctif, heure approximative..."
                className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
              />
            </div>

            {/* Optional Photos (max 3) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#374151] dark:text-slate-200">
                  Photos de l&apos;objet (optionnel, 3 max)
                </label>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  JPG, PNG, WebP · 5 Mo max
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {images.map((url, idx) => (
                  <div
                    key={url + idx}
                    className="relative h-20 w-24 overflow-hidden rounded-xl border border-[var(--border)] bg-[#F8FAFC]"
                  >
                    <img
                      src={resolvePublicMediaUrl(url)}
                      alt={`Photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Retirer cette photo"
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {images.length < 3 && (
                  <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#1E2230] text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:border-[#4285F4] hover:text-[#4285F4]">
                    <Upload className="h-4 w-4" />
                    <span>{uploading ? "Envoi…" : "Ajouter"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={uploading}
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Private Reporter Details */}
            <div className="rounded-2xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] p-4 space-y-3.5">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] dark:bg-[#4285F4]/20 text-[#4285F4]">
                  <Lock className="h-3.5 w-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-[#111827] dark:text-white">
                    Vos coordonnées privées (non publiées)
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
                    Visibles uniquement par l&apos;équipe GDG Lomé pour vous notifier par e-mail lors de la validation ou d&apos;un refus. Jamais affichées publiquement.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1">
                    Nom complet *
                  </label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Ex: Kofi Mensah"
                    required
                    className="w-full rounded-xl border border-[var(--border)] bg-white dark:bg-[#161922] px-3 py-2 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1">
                    Adresse e-mail *
                  </label>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    required
                    className="w-full rounded-xl border border-[var(--border)] bg-white dark:bg-[#161922] px-3 py-2 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#374151] dark:text-slate-200 mb-1">
                  Téléphone / WhatsApp (optionnel)
                </label>
                <input
                  type="tel"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="Ex: +228 90 00 00 00"
                  className="w-full rounded-xl border border-[var(--border)] bg-white dark:bg-[#161922] px-3 py-2 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:outline-none"
                />
              </div>
            </div>

            {/* Submit bar */}
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--border)] bg-white dark:bg-[#1E2230] px-4 py-2.5 text-xs font-bold text-[#374151] dark:text-slate-200 hover:bg-[#F8FAFC]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting || uploading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#3367D6] disabled:opacity-60"
              >
                {submitting ? "Envoi en cours…" : "Envoyer ma déclaration"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}


export default function ObjetsPerdusPage() {
  const router = useRouter();
  const { events } = useSiteData();
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<"all" | LostFoundType>("all");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | LostFoundStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [declareOpen, setDeclareOpen] = useState(false);
  const [origin, setOrigin] = useState(() => getSiteUrl());

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOrigin(window.location.origin);

    // Backward compatibility: /objets-perdus?item=<id> -> /objets-perdus/<id>
    const params = new URLSearchParams(window.location.search);
    const itemIdParam = Number(params.get("item"));
    if (Number.isFinite(itemIdParam) && itemIdParam > 0) {
      router.replace(`/objets-perdus/${itemIdParam}`);
      return;
    }

    let mounted = true;
    setLoading(true);
    fetchLostFoundItems().then((rows) => {
      if (!mounted) return;
      setItems(rows);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [router]);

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

  const recentlyReturned = useMemo(() => {
    const ts = (it: LostFoundItem) => {
      const raw = it.returnedAt || it.updatedAt || it.createdAt || "";
      const t = new Date(raw.includes("T") ? raw : raw.replace(" ", "T")).getTime();
      return Number.isNaN(t) ? 0 : t;
    };
    return items
      .filter((it) => isLostFoundReturned(it.status))
      .sort((a, b) => ts(b) - ts(a))
      .slice(0, 3);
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
        subtitle="Consultez les objets signalés lors des événements GDG Lomé ou déclarez directement un objet perdu ou retrouvé. Chaque annonce est vérifiée par notre équipe avant publication."
        accent="red"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setDeclareOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#3367D6]"
            >
              <Plus className="h-4 w-4" />
              Déclarer un objet perdu ou trouvé
            </button>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                "Bonjour GDG Lomé, je souhaite signaler un objet perdu ou trouvé lors d'un événement."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white dark:bg-[#161922] px-4 py-2.5 text-xs font-bold text-[#111827] dark:text-white transition-colors hover:border-[#34A853] hover:text-[#34A853]"
            >
              <MessageCircle className="h-4 w-4 text-[#34A853]" />
              WhatsApp GDG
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

      {/* Annonce publique des restitutions récentes */}
      {recentlyReturned.length > 0 && (
        <section className="apf-container pt-8" aria-labelledby="lf-returned-announcement">
          <div className="flex items-start gap-3.5 rounded-2xl border border-[#E5E7EB] bg-[#F0FDF4] p-4 sm:items-center sm:gap-4 sm:p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#1E8E3E] ring-1 ring-[#E5E7EB]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p
                id="lf-returned-announcement"
                className="text-[11px] font-bold uppercase tracking-wider text-[#1E8E3E]"
              >
                Bonne nouvelle
              </p>
              {recentlyReturned.length === 1 ? (
                <p className="mt-0.5 text-sm leading-relaxed text-[#111827] sm:text-[15px]">
                  « <span className="font-bold">{recentlyReturned[0].itemTitle}</span> » a bien été
                  restitué à son propriétaire. Merci à toute la communauté GDG Lomé pour sa vigilance !
                </p>
              ) : (
                <>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#111827] sm:text-[15px]">
                    Ces objets ont bien été restitués à leurs propriétaires. Merci à toute la
                    communauté GDG Lomé pour sa vigilance !
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {recentlyReturned.map((it) => (
                      <li
                        key={it.id}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#111827]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1E8E3E]" />
                        <span className="truncate">{it.itemTitle}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>
      )}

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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922]"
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
                ? "Aucun objet perdu ou égaré n'est actuellement publié. Si vous avez perdu ou retrouvé un objet lors d'un événement GDG Lomé, déclarez-le en quelques secondes."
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
              <button
                type="button"
                onClick={() => setDeclareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#3367D6]"
              >
                <Plus className="h-3.5 w-3.5" />
                Déclarer un objet perdu ou trouvé
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <LostFoundProductCard
                key={item.id}
                item={item}
                origin={origin}
                onNavigate={(href) => router.push(href)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Public Declaration Modal (portaled to body above fixed navbar) */}
      {declareOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <PublicDeclarationModal
            events={events}
            onClose={() => setDeclareOpen(false)}
          />,
          document.body
        )}

    </div>
  );
}
