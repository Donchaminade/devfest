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

export function getCallStatus(call: CallConfig, now = new Date()): CallStatusInfo {
  if (!call.active) {
    return {
      status: "closed",
      label: "Fermé",
      color: "#EA4335",
      softBg: "#FCE8E6",
    };
  }
  const start = call.startsAt ? new Date(call.startsAt) : null;
  const end = call.endsAt ? new Date(call.endsAt) : null;

  if (start && !Number.isNaN(start.getTime()) && now < start) {
    return {
      status: "upcoming",
      label: "Bientôt",
      color: "#B06000",
      softBg: "#FEF7E0",
    };
  }
  if (end && !Number.isNaN(end.getTime()) && now > end) {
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
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
