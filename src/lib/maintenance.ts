export interface MaintenanceState {
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta: string;
}

export const DEFAULT_MAINTENANCE_TITLE = "On peaufine, reviens vite";
export const DEFAULT_MAINTENANCE_MESSAGE =
  "Nous préparons des améliorations sur la plateforme GDG Lomé. Tout revient très bientôt — merci pour ta patience !";

export const MAINTENANCE_OFF: MaintenanceState = {
  maintenanceMode: false,
  maintenanceTitle: DEFAULT_MAINTENANCE_TITLE,
  maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  maintenanceEta: "",
};

function asBool(v: unknown): boolean {
  return v === true || v === 1 || v === "1" || v === "true";
}

/** Normalise la réponse de GET /settings (accepte aussi les noms de colonnes SQL). */
export function normalizeMaintenance(raw: unknown): MaintenanceState {
  if (!raw || typeof raw !== "object") return MAINTENANCE_OFF;
  const d = raw as Record<string, unknown>;
  const pick = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);
  return {
    maintenanceMode: asBool(d.maintenanceMode ?? d.maintenance_mode),
    maintenanceTitle: pick(d.maintenanceTitle ?? d.maintenance_title, DEFAULT_MAINTENANCE_TITLE),
    maintenanceMessage: pick(d.maintenanceMessage ?? d.maintenance_message, DEFAULT_MAINTENANCE_MESSAGE),
    maintenanceEta: pick(d.maintenanceEta ?? d.maintenance_eta, ""),
  };
}
