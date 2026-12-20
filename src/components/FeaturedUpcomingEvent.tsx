"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, MapPin } from "lucide-react";
import type { EventItem } from "@/lib/types";
import { categoryColor, formatShortDateParts } from "@/lib/format";
import { formatRelativeCountdownBadge, isEventOngoing } from "@/lib/upcoming-event";

export function registrationHref(ev: EventItem): { href: string; external: boolean } {
  const internal = ev.registrationMode === "internal" && ev.registrationActive !== false;
  if (internal) return { href: `/agenda/${ev.slug}#inscription-formulaire`, external: false };
  if (ev.registrationUrl && ev.registrationActive !== false && /^https?:\/\//i.test(ev.registrationUrl)) {
    return { href: ev.registrationUrl, external: true };
  }
  return { href: `/agenda/${ev.slug}`, external: false };
}

/**
 * Carte « À la une · Prochain événement » : met en avant le prochain événement
 * (le plus proche ou celui en cours), calculé dynamiquement par la page.
 */
export function FeaturedUpcomingEvent({
  event,
  now,
  label = "À la une · Prochain événement",
}: {
  event: EventItem;
  now: number;
  label?: string;
}) {
  const dt = formatShortDateParts(event.date);
  const endDt = event.endDate && event.endDate !== event.date ? formatShortDateParts(event.endDate) : null;
  const colors = categoryColor(event.category);
  const badge = formatRelativeCountdownBadge(event, now);
  const ongoing = isEventOngoing(event, now);
  const reg = registrationHref(event);

  return (
    <article
      data-featured-upcoming={event.id}
      className="card-surface relative overflow-hidden rounded-3xl"
      aria-label={`${label} : ${event.title}`}
    >
      <div className="flex h-1 w-full" aria-hidden="true">
        <span className="flex-1 bg-[#4285F4]" />
        <span className="flex-1 bg-[#EA4335]" />
        <span className="flex-1 bg-[#F9AB00]" />
        <span className="flex-1 bg-[#34A853]" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Link
          href={`/agenda/${event.slug}`}
          className="group relative block aspect-[16/10] overflow-hidden bg-[#121722] md:aspect-auto md:min-h-[280px]"
          tabIndex={-1}
          aria-hidden="true"
        >
          {event.image ? (
            <img
              src={event.image}
              alt=""
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : null}
        </Link>

        <div className="flex flex-col p-5 sm:p-7 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4285F4] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
              {label}
            </span>
            {badge ? (
              <span
                className={
                  "inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold " +
                  (ongoing
                    ? "border-[#34A853]/40 text-[#34A853]"
                    : "border-[#F9AB00]/60 text-[#B06000]")
                }
                style={{ backgroundColor: "var(--surface-subtle)" }}
              >
                {badge}
              </span>
            ) : null}
            <span
              className="etiquette rounded-full px-2.5 py-1 text-[11px] font-bold"
              style={{ backgroundColor: colors.pillBg, color: colors.pillText }}
            >
              {event.category}
            </span>
          </div>

          <h3 className="mt-4 font-display text-xl font-extrabold leading-tight tracking-tight text-[var(--title)] sm:text-2xl md:text-[1.75rem]">
            <Link href={`/agenda/${event.slug}`} className="transition-colors hover:text-[#4285F4]">
              {event.title}
            </Link>
          </h3>
          {(event.subtitle || event.description) && (
            <p className="mt-2 line-clamp-2 text-sm text-[var(--muted)] sm:line-clamp-3">
              {event.subtitle || event.description}
            </p>
          )}

          <dl className="mt-5 grid grid-cols-1 gap-2 text-sm text-[var(--muted)] sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-[#4285F4]" />
              <span className="capitalize">
                {dt.full}
                {endDt ? ` → ${endDt.full}` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#34A853]" />
              <span>
                {event.startTime}–{event.endTime}
              </span>
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#EA4335]" />
              <span className="truncate">{event.venue}</span>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {reg.external ? (
              <a
                href={reg.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#2b6ee0]"
              >
                S&apos;inscrire
                <ArrowRight className="h-4 w-4" />
              </a>
            ) : (
              <Link
                href={reg.href}
                className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#2b6ee0]"
              >
                {reg.href.includes("#inscription") ? "S'inscrire" : "Voir l'événement"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link
              href={`/agenda/${event.slug}`}
              className="gdg-btn-soft inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold"
            >
              Détails &amp; programme
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
