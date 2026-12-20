import type { CallConfig } from "./types";

export type CallStatusCode = "open" | "upcoming" | "expired" | "closed";

export interface CallStatusInfo {
  status: CallStatusCode;
  label: string;
  color: string;
  softBg: string;
}

export const DEFAULT_CLOSED_NOTICE =
  "Les candidatures pour cet appel sont actuellement fermées. Revenez bientôt pour la prochaine session.";

const HAS_TZ_RE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export function parseCallDateTime(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isoLike = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const normalized = HAS_TZ_RE.test(isoLike) ? isoLike : `${isoLike}Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getCallStatus(call: CallConfig, now = new Date()): CallStatusInfo {
  if (!call.active) {
    return {
      status: "closed",
      label: "Fermé",
      color: "#EA4335",
      softBg: "#FCE8E6",
    };
  }
  const start = call.startsAt ? parseCallDateTime(call.startsAt) : null;
  const end = call.endsAt ? parseCallDateTime(call.endsAt) : null;

  if (start && now < start) {
    return {
      status: "upcoming",
      label: "Bientôt",
      color: "#B06000",
      softBg: "#FEF7E0",
    };
  }
  if (end && now > end) {
    return {
      status: "expired",
      label: "Expiré · Délai atteint",
      color: "#EA4335",
      softBg: "#FCE8E6",
    };
  }
  return {
    status: "open",
    label: "Ouvert",
    color: "#1E8E3E",
    softBg: "#E6F4EA",
  };
}

export function formatCallDateTime(iso: string): string {
  if (!iso) return "Non définie";
  const d = parseCallDateTime(iso);
  if (!d) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lome",
  });
}
