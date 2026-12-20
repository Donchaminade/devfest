"use client";

import React from "react";

interface OnOffRadioProps {
  /** Nom unique du groupe radio (un par carte). */
  name: string;
  value: boolean;
  onChange: (next: boolean) => void;
  onLabel?: string;
  offLabel?: string;
  ariaLabel?: string;
}

/**
 * Paire de boutons radio ON / OFF dans une pilule segmentée.
 * ON sélectionné : accent vert Google (#34A853). OFF sélectionné : accent rouge Google (#EA4335).
 */
export function OnOffRadio({
  name,
  value,
  onChange,
  onLabel = "ON · Activé (Visible)",
  offLabel = "OFF · Désactivé (Masqué)",
  ariaLabel,
}: OnOffRadioProps) {
  const base =
    "inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors select-none focus-within:ring-2 focus-within:ring-offset-1";
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex max-w-full flex-nowrap items-center gap-1 rounded-full border border-[#DFE4ED] bg-[#F8FAFC] p-1"
    >
      <label
        className={
          base +
          " focus-within:ring-[#34A853] " +
          (value
            ? "border-[#34A853] bg-[#E6F4EA] text-[#137333]"
            : "border-transparent bg-transparent text-[#5F6368] hover:bg-white")
        }
      >
        <input
          type="radio"
          name={name}
          value="on"
          checked={value}
          onChange={() => {
            if (!value) onChange(true);
          }}
          className="h-3.5 w-3.5 cursor-pointer accent-[#34A853]"
        />
        {onLabel}
      </label>
      <label
        className={
          base +
          " focus-within:ring-[#EA4335] " +
          (value
            ? "border-transparent bg-transparent text-[#5F6368] hover:bg-white"
            : "border-[#EA4335] bg-[#FCE8E6] text-[#C5221F]")
        }
      >
        <input
          type="radio"
          name={name}
          value="off"
          checked={!value}
          onChange={() => {
            if (value) onChange(false);
          }}
          className="h-3.5 w-3.5 cursor-pointer accent-[#EA4335]"
        />
        {offLabel}
      </label>
    </div>
  );
}

export type AdminCallStatusState = "open" | "upcoming" | "expired" | "closed";

export interface CallStatusBadgeInfo {
  state: AdminCallStatusState;
  open: boolean;
  label: string;
  detail?: string;
}

const HAS_TZ_RE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

function parseCallDateTime(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isoLike = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const normalized = HAS_TZ_RE.test(isoLike) ? isoLike : `${isoLike}Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Statut réel d'un Call : interrupteur ON/OFF + fenêtre de dates début/fin. */
export function computeCallStatus(
  call: { active: boolean; startsAt: string; endsAt: string },
  now: Date = new Date()
): CallStatusBadgeInfo {
  if (!call.active) {
    return { state: "closed", open: false, label: "Fermé", detail: "désactivé (OFF)" };
  }
  const start = call.startsAt ? parseCallDateTime(call.startsAt) : null;
  const end = call.endsAt ? parseCallDateTime(call.endsAt) : null;
  if (start && now < start) {
    return { state: "upcoming", open: false, label: "Bientôt", detail: "ouverture programmée" };
  }
  if (end && now > end) {
    return {
      state: "expired",
      open: false,
      label: "Expiré · Délai atteint",
      detail: "date de clôture dépassée",
    };
  }
  return { state: "open", open: true, label: "Ouvert" };
}

export function StatusBadge({
  positive,
  variant,
  children,
}: {
  positive?: boolean;
  variant?: "positive" | "warning" | "negative";
  children: React.ReactNode;
}) {
  const tone = variant ?? (positive ? "positive" : "negative");
  const styles =
    tone === "positive"
      ? { pill: "bg-[#E6F4EA] text-[#137333]", dot: "bg-[#34A853]" }
      : tone === "warning"
      ? { pill: "bg-[#FEF7E0] text-[#B06000]", dot: "bg-[#F9AB00]" }
      : { pill: "bg-[#FCE8E6] text-[#C5221F]", dot: "bg-[#EA4335]" };

  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold " +
        styles.pill
      }
    >
      <span className={"h-1.5 w-1.5 rounded-full " + styles.dot} aria-hidden="true" />
      {children}
    </span>
  );
}
