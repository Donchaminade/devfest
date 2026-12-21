export type AdminRole =
  | "super_admin"
  | "organizer"
  | "content_editor"
  | "moderator"
  | "checkin_volunteer"
  | "viewer";

export type AdminPermissionKey =
  | "manage_events"
  | "manage_speakers"
  | "manage_sponsors"
  | "manage_gallery"
  | "manage_volunteers"
  | "manage_checkin"
  | "manage_goodies"
  | "manage_archives"
  | "manage_calls"
  | "manage_newsletter"
  | "manage_settings"
  | "manage_automations"
  | "can_delete"
  | "manage_admins"
  | "view_audit_logs";

export type AdminPermissions = Record<AdminPermissionKey, boolean>;

export interface AdminUserProfile {
  id: number | string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: AdminPermissions;
  active: boolean;
  /** true quand le compte doit modifier son mot de passe temporaire (première connexion). */
  mustChangePassword?: boolean;
  /** true quand la double authentification par code OTP e-mail est exigée pour ce compte. */
  twoFactorEnabled?: boolean;
  /** Nombre d'appareils de confiance (2FA mémorisée 14 jours) encore actifs. */
  trustedDevicesActive?: number;
  lastLoginAt?: string | null;
  createdBy?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export const ADMIN_ROLE_META: Record<
  AdminRole,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  super_admin: {
    label: "Admin Principal",
    shortLabel: "Admin Principal",
    description:
      "Accès complet à toute la console : utilisateurs, rôles, sécurité, CTA, automatisations et suppressions.",
    badgeClass: "bg-[#E8F0FE] text-[#1967D2] border-[#4285F4]/30",
  },
  organizer: {
    label: "Organisateur",
    shortLabel: "Organisateur",
    description:
      "Gère les événements, speakers, sponsors, galerie, bénévoles, goodies, archives, calls et newsletter.",
    badgeClass: "bg-[#E6F4EA] text-[#137333] border-[#34A853]/30",
  },
  content_editor: {
    label: "Éditeur Contenu",
    shortLabel: "Éditeur",
    description:
      "Crée et modifie les événements, speakers, sponsors, galerie et archives sans droits de suppression ni paramètres globaux.",
    badgeClass: "bg-[#FEF7E0] text-[#B06000] border-[#F9AB00]/40",
  },
  moderator: {
    label: "Modérateur Candidatures",
    shortLabel: "Modérateur",
    description:
      "Consulte le tableau de bord, approuve/rejette les candidatures (Calls) et gère les bénévoles.",
    badgeClass: "bg-[#FCE8E6] text-[#C5221F] border-[#EA4335]/30",
  },
  checkin_volunteer: {
    label: "Bénévole Check-in",
    shortLabel: "Check-in",
    description:
      "Accès dédié uniquement à l'onglet Participants & Check-in (scan QR code et pointage multi-jours).",
    badgeClass: "bg-[#E0F2FE] text-[#0369A1] border-[#0EA5E9]/30",
  },
  viewer: {
    label: "Lecteur",
    shortLabel: "Lecteur",
    description:
      "Consultation seule de la vue d'ensemble et des listes ; toutes les actions de modification sont bloquées.",
    badgeClass: "bg-[#F1F3F4] text-[#3C4043] border-[#DADCE0]",
  },
};

export const ADMIN_ROLE_ORDER: AdminRole[] = [
  "super_admin",
  "organizer",
  "content_editor",
  "moderator",
  "checkin_volunteer",
  "viewer",
];

export const ADMIN_PERMISSION_DEFS: {
  key: AdminPermissionKey;
  label: string;
  group: "Contenu" | "Communauté" | "Système";
}[] = [
  { key: "manage_events", label: "Événements & Agenda", group: "Contenu" },
  { key: "manage_speakers", label: "Speakers", group: "Contenu" },
  { key: "manage_sponsors", label: "Sponsors & Partenaires", group: "Contenu" },
  { key: "manage_gallery", label: "Galerie Photos", group: "Contenu" },
  { key: "manage_archives", label: "Archives DevFest", group: "Contenu" },
  { key: "manage_volunteers", label: "Bénévoles", group: "Communauté" },
  { key: "manage_checkin", label: "Participants & Check-in (QR)", group: "Communauté" },
  { key: "manage_goodies", label: "Boutique Goodies", group: "Communauté" },
  { key: "manage_calls", label: "Calls & Candidatures", group: "Communauté" },
  { key: "manage_newsletter", label: "Newsletter & Diffusions", group: "Communauté" },
  { key: "manage_settings", label: "CTA, Liens & Paramètres", group: "Système" },
  { key: "manage_automations", label: "Automatisations & J-", group: "Système" },
  { key: "can_delete", label: "Supprimer des éléments", group: "Système" },
  { key: "manage_admins", label: "Utilisateurs Admin & Rôles", group: "Système" },
  { key: "view_audit_logs", label: "Journal d'activité (logs)", group: "Système" },
];

export function normalizeRole(raw: unknown): AdminRole {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "admin" || s === "superadmin" || s === "super_admin") return "super_admin";
  if (s === "organizer" || s === "content_editor" || s === "moderator" || s === "checkin_volunteer" || s === "viewer") {
    return s;
  }
  return "viewer";
}

export function getRoleDefaultPermissions(role: AdminRole): AdminPermissions {
  const base: AdminPermissions = {
    manage_events: false,
    manage_speakers: false,
    manage_sponsors: false,
    manage_gallery: false,
    manage_volunteers: false,
    manage_checkin: false,
    manage_goodies: false,
    manage_archives: false,
    manage_calls: false,
    manage_newsletter: false,
    manage_settings: false,
    manage_automations: false,
    can_delete: false,
    manage_admins: false,
    view_audit_logs: false,
  };
  if (role === "super_admin") {
    return Object.fromEntries(Object.keys(base).map((k) => [k, true])) as AdminPermissions;
  }
  if (role === "organizer") {
    return {
      ...base,
      manage_events: true,
      manage_speakers: true,
      manage_sponsors: true,
      manage_gallery: true,
      manage_volunteers: true,
      manage_checkin: true,
      manage_goodies: true,
      manage_archives: true,
      manage_calls: true,
      manage_newsletter: true,
      can_delete: true,
    };
  }
  if (role === "content_editor") {
    return {
      ...base,
      manage_events: true,
      manage_speakers: true,
      manage_sponsors: true,
      manage_gallery: true,
      manage_archives: true,
    };
  }
  if (role === "moderator") {
    return {
      ...base,
      manage_calls: true,
      manage_volunteers: true,
    };
  }
  if (role === "checkin_volunteer") {
    return {
      ...base,
      manage_checkin: true,
    };
  }
  return base;
}

export function normalizeAdminUser(raw: Record<string, unknown> | null | undefined): AdminUserProfile {
  const role = normalizeRole(raw?.role);
  const defaults = getRoleDefaultPermissions(role);
  const incomingPerms =
    raw?.permissions && typeof raw.permissions === "object"
      ? (raw.permissions as Record<string, unknown>)
      : {};
  const merged = { ...defaults };
  for (const def of ADMIN_PERMISSION_DEFS) {
    if (role === "super_admin") {
      merged[def.key] = true;
    } else if (def.key === "manage_admins") {
      merged[def.key] = false;
    } else if (def.key in incomingPerms) {
      merged[def.key] = Boolean(incomingPerms[def.key]);
    }
  }
  const email = String(raw?.email || "chaminade.don.adjolou@gmail.com");
  const name = String(raw?.name || raw?.full_name || "Chaminade Adjolou");
  return {
    id: (raw?.id as number | string) ?? (raw?.sub as string) ?? "env-admin",
    name,
    email,
    role,
    permissions: merged,
    active: raw?.active === undefined ? true : Boolean(raw.active),
    mustChangePassword:
      raw?.mustChangePassword !== undefined
        ? Boolean(raw.mustChangePassword)
        : raw?.must_change_password !== undefined
        ? Boolean(Number(raw.must_change_password)) || raw.must_change_password === true
        : false,
    twoFactorEnabled:
      raw?.twoFactorEnabled !== undefined
        ? Boolean(raw.twoFactorEnabled)
        : raw?.two_factor_enabled !== undefined
        ? Boolean(Number(raw.two_factor_enabled))
        : true,
    trustedDevicesActive:
      typeof raw?.trustedDevicesActive === "number"
        ? raw.trustedDevicesActive
        : typeof raw?.trusted_devices_active === "number"
        ? raw.trusted_devices_active
        : Number(raw?.trusted_devices_active ?? 0) || 0,
    lastLoginAt: (raw?.lastLoginAt as string | null) ?? (raw?.last_login_at as string | null) ?? null,
    createdBy: typeof raw?.createdBy === "number" ? raw.createdBy : null,
    createdAt: (raw?.createdAt as string | null) ?? (raw?.created_at as string | null) ?? null,
    updatedAt: (raw?.updatedAt as string | null) ?? (raw?.updated_at as string | null) ?? null,
  };
}

export const DEFAULT_SUPER_ADMIN_USER: AdminUserProfile = normalizeAdminUser({
  id: 1,
  name: "Chaminade Adjolou",
  email: "chaminade.don.adjolou@gmail.com",
  role: "super_admin",
  active: true,
});

export function getUserInitials(name: string): string {
  const parts = name
    .trim()
    .split(/s+/)
    .filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function hasPermission(user: AdminUserProfile | null, key: AdminPermissionKey): boolean {
  if (!user || !user.active) return false;
  if (user.role === "super_admin") return true;
  return Boolean(user.permissions?.[key]);
}

export function countEnabledPermissions(perms: AdminPermissions): number {
  return ADMIN_PERMISSION_DEFS.filter((d) => Boolean(perms?.[d.key])).length;
}

const USER_STORAGE_KEY = "gdg-admin-user";

export function getStoredAdminUser(): AdminUserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return normalizeAdminUser(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveStoredAdminUser(user: AdminUserProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore storage quota errors
  }
}

export function clearStoredAdminUser(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isCheckinOnlyUser(user: AdminUserProfile | null): boolean {
  if (!user || !user.active || user.role === "super_admin") return false;
  if (!hasPermission(user, "manage_checkin")) return false;
  return (Object.keys(user.permissions) as AdminPermissionKey[]).every(
    (k) => k === "manage_checkin" || !user.permissions[k]
  );
}
