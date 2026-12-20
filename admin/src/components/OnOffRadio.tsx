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
    "inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors select-none focus-within:ring-2 focus-within:ring-offset-1";
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl sm:rounded-full border border-[#DFE4ED] bg-[#F8FAFC] p-1"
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
          className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#34A853]"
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
          className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#EA4335]"
        />
        {offLabel}
      </label>
    </div>
  );
}

export interface CallStatusBadgeInfo {
  open: boolean;
  label: string;
  detail?: string;
}

/** Statut réel d'un Call : interrupteur ON/OFF + fenêtre de dates début/fin. */
export function computeCallStatus(
  call: { active: boolean; startsAt: string; endsAt: string },
  now: Date = new Date()
): CallStatusBadgeInfo {
  if (!call.active) return { open: false, label: "Fermé", detail: "désactivé (OFF)" };
  const start = call.startsAt ? new Date(call.startsAt) : null;
  const end = call.endsAt ? new Date(call.endsAt) : null;
  if (start && !Number.isNaN(start.getTime()) && now < start) {
    return { open: false, label: "Fermé", detail: "ouverture programmée" };
  }
  if (end && !Number.isNaN(end.getTime()) && now > end) {
    return { open: false, label: "Fermé", detail: "date de clôture dépassée" };
  }
  return { open: true, label: "Ouvert" };
}

export function StatusBadge({
  positive,
  children,
}: {
  positive: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold " +
        (positive ? "bg-[#E6F4EA] text-[#137333]" : "bg-[#FCE8E6] text-[#C5221F]")
      }
    >
      <span
        className={"h-1.5 w-1.5 rounded-full " + (positive ? "bg-[#34A853]" : "bg-[#EA4335]")}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}
