"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, CalendarDays, Clock, MapPin, X } from "lucide-react";
import { useSiteData } from "@/lib/store";
import { formatShortDateParts } from "@/lib/format";
import { formatRelativeCountdownBadge, getNextUpcomingEvent } from "@/lib/upcoming-event";
import { registrationHref } from "@/components/FeaturedUpcomingEvent";
import { useNow } from "@/lib/use-now";
import { editionAsUpcomingEvent, isEditionEventId } from "@/lib/editions";
import type { EventItem } from "@/lib/types";

const POPUP_DELAY_MS = 5000;
const DISMISS_PREFIX = "gdg_event_popup_dismissed_";

function isDismissed(id: string): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_PREFIX + id) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed(id: string) {
  try {
    window.sessionStorage.setItem(DISMISS_PREFIX + id, "1");
  } catch {
    /* stockage indisponible : on ferme simplement */
  }
}

/**
 * Pop-up « Prochain événement » : s'ouvre 5 secondes après l'arrivée du
 * visiteur sur n'importe quelle page publique et présente l'événement à venir
 * le plus proche (calculé en direct, bascule automatique vers le suivant dès
 * que l'événement courant se termine).
 */
export function UpcomingEventPopup() {
  const { events, loaded, currentEdition } = useSiteData();
  // Candidats : événements à venir + édition publiée (active / prochaine) depuis l'Admin.
  const candidates = useMemo<EventItem[]>(() => {
    const editionEvent = editionAsUpcomingEvent(currentEdition);
    return editionEvent ? [...events, editionEvent] : events;
  }, [events, currentEdition]);
  const now = useNow(30_000);
  const pathname = usePathname();
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Minuteur : exactement 5 s après le montage (arrivée sur le site).
  useEffect(() => {
    const id = window.setTimeout(() => setDelayElapsed(true), POPUP_DELAY_MS);
    return () => window.clearTimeout(id);
  }, []);

  const nextEvent = useMemo(() => {
    if (now === null) return null;
    return getNextUpcomingEvent(candidates, now);
  }, [candidates, now]);

  const nextId = nextEvent ? String(nextEvent.id) : null;

  // Ouverture : délai écoulé + premier chargement terminé + non fermé dans la session.
  useEffect(() => {
    if (!delayElapsed || !nextId || !loaded) return;
    if (isDismissed(nextId)) {
      setOpenId((cur) => (cur && cur !== nextId ? null : cur));
      return;
    }
    setOpenId(nextId);
  }, [delayElapsed, nextId, loaded]);

  const close = useCallback(() => {
    if (openId) rememberDismissed(openId);
    setOpenId(null);
  }, [openId]);

  const isOpen = Boolean(openId && nextEvent && openId === nextId);

  // Échap, verrouillage du défilement et focus.
  useEffect(() => {
    if (!isOpen) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => closeBtnRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
      previouslyFocused.current?.focus?.({ preventScroll: true });
    };
  }, [isOpen, close]);

  if (pathname && pathname.startsWith("/api")) return null;
  if (!isOpen || !nextEvent || now === null) return null;

  const ev = nextEvent;
  const dt = formatShortDateParts(ev.date);
  const endDt = ev.endDate && ev.endDate !== ev.date ? formatShortDateParts(ev.endDate) : null;
  const badge = formatRelativeCountdownBadge(ev, now);
  const description = ev.description || ev.subtitle || "";
  const reg = registrationHref(ev);
  // Inscription fermée : on propose simplement la fiche de l'événement.
  const isEdition = isEditionEventId(ev.id);
  const registrationClosed = ev.registrationActive === false;
  const ctaHref = isEdition
    ? ev.registrationUrl && ev.registrationActive !== false
      ? ev.registrationUrl
      : "/agenda"
    : registrationClosed
      ? "/agenda/" + ev.slug
      : reg.href;
  const ctaExternal = isEdition ? /^https?:\/\//i.test(ctaHref) : !registrationClosed && reg.external;
  const ctaLabel = isEdition
    ? ctaExternal
      ? "S'inscrire maintenant"
      : "Voir l'agenda"
    : registrationClosed
      ? "Voir l'événement"
      : "S'inscrire maintenant";

  const ctaClass =
    "inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4285F4] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#2b6ee0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4285F4] sm:w-auto";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:items-center sm:p-6 animate-event-popup-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      data-upcoming-event-popup={ev.id}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upcoming-event-popup-title"
        className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border shadow-[0_24px_60px_rgba(0,0,0,0.28)] animate-event-popup-card"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex h-1 w-full shrink-0" aria-hidden="true">
          <span className="flex-1 bg-[#4285F4]" />
          <span className="flex-1 bg-[#EA4335]" />
          <span className="flex-1 bg-[#F9AB00]" />
          <span className="flex-1 bg-[#34A853]" />
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={close}
          aria-label="Fermer la fenêtre du prochain événement"
          className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto overscroll-contain">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#121722]">
            {ev.image ? (
              <img src={ev.image} alt={"Affiche " + ev.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#1D1D1B] px-6 text-center">
                <span className="flex items-end gap-1" aria-hidden="true">
                  <i className="block h-5 w-1.5 -skew-x-[18deg] rounded-[2px] bg-[#4285F4]" />
                  <i className="block h-7 w-1.5 -skew-x-[18deg] rounded-[2px] bg-[#EA4335]" />
                  <i className="block h-6 w-1.5 -skew-x-[18deg] rounded-[2px] bg-[#F9AB00]" />
                  <i className="block h-4 w-1.5 -skew-x-[18deg] rounded-[2px] bg-[#34A853]" />
                </span>
                <span className="font-display text-lg font-extrabold text-white">GDG Lomé</span>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#4285F4] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white sm:text-[11px]">
                {isEditionEventId(ev.id) ? "Édition DevFest" : "Prochain événement"}
              </span>
              {badge ? (
                <span
                  className="inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold text-[var(--title)]"
                  style={{
                    borderColor: badge === "En cours" ? "#34A853" : "#F9AB00",
                    backgroundColor: "var(--surface-subtle)",
                  }}
                >
                  {badge}
                </span>
              ) : null}
            </div>

            <h2
              id="upcoming-event-popup-title"
              className="mt-3 font-display text-xl font-extrabold leading-tight tracking-tight text-[var(--title)] sm:text-2xl"
            >
              {ev.title}
            </h2>

            <ul className="mt-4 space-y-2 text-sm text-[var(--muted)]">
              <li className="flex items-start gap-2">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#4285F4]" />
                <span className="capitalize">
                  {dt.full}
                  {endDt ? " → " + endDt.full : ""}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#34A853]" />
                <span>
                  {ev.startTime === "À confirmer" ? "Horaires à confirmer" : ev.startTime + " – " + ev.endTime + " (heure de Lomé)"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#EA4335]" />
                <span>
                  {ev.venue}
                  {ev.address && ev.address !== ev.venue ? " · " + ev.address : ""}
                </span>
              </li>
            </ul>

            {description ? (
              <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={close}
                className="gdg-btn-soft inline-flex w-full items-center justify-center rounded-full border px-5 py-3 text-sm font-bold sm:w-auto"
              >
                Plus tard
              </button>
              {ctaExternal ? (
                <a href={ctaHref} target="_blank" rel="noopener noreferrer" onClick={close} className={ctaClass}>
                  {ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </a>
              ) : (
                <Link href={ctaHref} onClick={close} className={ctaClass}>
                  {ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
