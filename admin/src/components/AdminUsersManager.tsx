"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { API_URL } from "@/lib/admin-store";
import {
  ADMIN_PERMISSION_DEFS,
  ADMIN_ROLE_META,
  ADMIN_ROLE_ORDER,
  AdminPermissionKey,
  AdminPermissions,
  AdminRole,
  AdminUserProfile,
  countEnabledPermissions,
  getRoleDefaultPermissions,
  getUserInitials,
  normalizeAdminUser,
} from "@/lib/rbac";
import { DataTableShell } from "./DataTableShell";
import { confirmAction, confirmDelete } from "@/lib/swal";
import { OnOffRadio, StatusBadge } from "./OnOffRadio";

interface AdminUsersManagerProps {
  currentUser: AdminUserProfile;
  authHeaders: () => Record<string, string>;
  onNotify: (msg: string) => void;
  onUnauthorized: () => void;
}

const LOCAL_USERS_KEY = "gdg-admin-users-local-v1";
const PAGE_SIZE = 6;

const PWD_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const PWD_LOWER = "abcdefghijkmnopqrstuvwxyz";
const PWD_DIGITS = "23456789";
const PWD_SYMBOLS = "!@#$%&*+-_=?";

function secureRandomInt(max: number): number {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    // Rejet des valeurs hors multiple de max pour éviter tout biais.
    const limit = Math.floor(0xffffffff / max) * max;
    do {
      window.crypto.getRandomValues(buf);
    } while (buf[0] >= limit);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/** Mot de passe temporaire fort : 16 caractères, majuscules, minuscules, chiffres et symboles. */
export function generateStrongPassword(length = 16): string {
  const all = PWD_UPPER + PWD_LOWER + PWD_DIGITS + PWD_SYMBOLS;
  const pick = (set: string) => set[secureRandomInt(set.length)];
  const chars = [pick(PWD_UPPER), pick(PWD_LOWER), pick(PWD_DIGITS), pick(PWD_SYMBOLS)];
  while (chars.length < Math.max(14, length)) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fallback ci-dessous
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface CreationResult {
  name: string;
  email: string;
  password: string;
  emailSent: boolean;
  emailError?: string | null;
  local?: boolean;
}

function formatDateTimeFr(raw?: string | null): string {
  if (!raw) return "Jamais connecté";
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T") + "Z";
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminUsersManager({
  currentUser,
  authHeaders,
  onNotify,
  onUnauthorized,
}: AdminUsersManagerProps) {
  const [users, setUsers] = useState<AdminUserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [twoFactorBusyId, setTwoFactorBusyId] = useState<string | null>(null);
  const isSuperAdmin = currentUser.role === "super_admin";
  const [errorMsg, setErrorMsg] = useState("");

  // Form state
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [passwordCopied, setPasswordCopied] = useState(false);
  const [creationResult, setCreationResult] = useState<CreationResult | null>(null);
  const [resultCopied, setResultCopied] = useState<"email" | "password" | "both" | null>(null);
  const [role, setRole] = useState<AdminRole>("organizer");
  const [permissions, setPermissions] = useState<AdminPermissions>(() =>
    getRoleDefaultPermissions("organizer")
  );
  const [active, setActive] = useState(true);
  // Browser autofill guard: inputs stay readOnly until the admin focuses them,
  // so Chrome/Safari/Edge password managers never prefill saved credentials.
  const [inputsUnlocked, setInputsUnlocked] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement | null>(null);
  const unlockInputs = () => setInputsUnlocked(true);

  // Table filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);

  const loadLocalFallback = useCallback((): AdminUserProfile[] => {
    if (typeof window === "undefined") return [currentUser];
    try {
      const raw = localStorage.getItem(LOCAL_USERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((u) => normalizeAdminUser(u));
        }
      }
    } catch {
      // ignore
    }
    return [currentUser];
  }, [currentUser]);

  const saveLocalFallback = (next: AdminUserProfile[]) => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    if (!API_URL) {
      setUsers(loadLocalFallback());
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(API_URL + "/admin/users", {
        headers: authHeaders(),
        cache: "no-store",
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Impossible de charger la liste des administrateurs.");
        setUsers(loadLocalFallback());
      } else if (Array.isArray(json.data)) {
        const normalized = json.data.map((row: Record<string, unknown>) =>
          normalizeAdminUser(row)
        );
        setUsers(normalized);
        saveLocalFallback(normalized);
      }
    } catch {
      setErrorMsg("Erreur réseau lors du chargement des comptes administrateurs.");
      setUsers(loadLocalFallback());
    } finally {
      setLoading(false);
    }
  }, [authHeaders, loadLocalFallback, onUnauthorized]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Pré-remplit un mot de passe fort dès l'ouverture du formulaire de création.
  useEffect(() => {
    if (editingId === null && !password) {
      setPassword(generateStrongPassword());
    }
  }, [editingId, password]);

  const resetForm = () => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    formRef.current?.reset();
    setInputsUnlocked(false);
    setFormResetKey((k) => k + 1);
    setEditingId(null);
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(true);
    setPasswordCopied(false);
    setRole("organizer");
    setPermissions(getRoleDefaultPermissions("organizer"));
    setActive(true);
    setErrorMsg("");
  };

  const handleGeneratePassword = () => {
    setPassword(generateStrongPassword());
    setShowPassword(true);
    setPasswordCopied(false);
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    if (await copyToClipboard(password)) {
      setPasswordCopied(true);
      window.setTimeout(() => setPasswordCopied(false), 1800);
    }
  };

  const handleCopyResult = async (what: "email" | "password" | "both") => {
    if (!creationResult) return;
    const value =
      what === "email"
        ? creationResult.email
        : what === "password"
        ? creationResult.password
        : `Adresse e-mail : ${creationResult.email}\nMot de passe temporaire : ${creationResult.password}`;
    if (await copyToClipboard(value)) {
      setResultCopied(what);
      window.setTimeout(() => setResultCopied(null), 1800);
    }
  };

  const handleRoleChange = (nextRole: AdminRole) => {
    setRole(nextRole);
    setPermissions(getRoleDefaultPermissions(nextRole));
  };

  const togglePermission = (key: AdminPermissionKey) => {
    if (role === "super_admin") return;
    if (key === "manage_admins") return;
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const startEdit = (u: AdminUserProfile) => {
    setEditingId(u.id);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setPermissions({ ...u.permissions });
    setActive(u.active);
    setErrorMsg("");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const activeSuperAdminCount = useMemo(
    () => users.filter((u) => u.role === "super_admin" && u.active).length,
    [users]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !cleanEmail.includes("@")) {
      setErrorMsg("Veuillez renseigner un nom complet et une adresse email valide.");
      return;
    }
    if (!editingId && password.length > 0 && password.length < 8) {
      setErrorMsg("Le mot de passe initial doit contenir au moins 8 caractères (ou laissez-le vide pour une génération automatique).");
      return;
    }
    if (editingId && password.length > 0 && password.length < 8) {
      setErrorMsg("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    const isEditing = Boolean(editingId);
    setSaving(true);
    setCreationResult(null);
    try {
      if (!API_URL) {
        if (editingId) {
          const next = users.map((u) =>
            String(u.id) === String(editingId)
              ? normalizeAdminUser({
                  ...u,
                  name: cleanName,
                  email: cleanEmail,
                  role,
                  permissions,
                  active,
                })
              : u
          );
          setUsers(next);
          saveLocalFallback(next);
          onNotify("Utilisateur administrateur mis à jour (mode local).");
        } else {
          const created = normalizeAdminUser({
            id: Date.now(),
            name: cleanName,
            email: cleanEmail,
            role,
            permissions,
            active,
            createdAt: new Date().toISOString(),
          });
          const next = [...users, created];
          setUsers(next);
          saveLocalFallback(next);
          setCreationResult({
            name: cleanName,
            email: cleanEmail,
            password: password || generateStrongPassword(),
            emailSent: false,
            local: true,
          });
          onNotify("Nouvel administrateur créé (mode local).");
        }
        resetForm();
        return;
      }

      const payload: Record<string, unknown> = {
        name: cleanName,
        email: cleanEmail,
        role,
        permissions,
        active,
      };
      if (password.length > 0) {
        payload.password = password;
      } else if (!isEditing) {
        payload.generate_password = true;
      }

      const url = editingId
        ? API_URL + "/admin/users/" + encodeURIComponent(String(editingId))
        : API_URL + "/admin/users";
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Erreur lors de l'enregistrement de l'utilisateur.");
        return;
      }

      await fetchUsers();
      resetForm();
      if (isEditing) {
        onNotify("Compte administrateur et permissions mis à jour.");
      } else {
        const d = (json?.data || {}) as Record<string, unknown>;
        const tempPwd = typeof d.temporary_password === "string" ? d.temporary_password : password;
        const emailSent = d.email_sent === true;
        setCreationResult({
          name: cleanName,
          email: cleanEmail,
          password: tempPwd,
          emailSent,
          emailError: typeof d.email_error === "string" ? d.email_error : null,
        });
        onNotify(
          emailSent
            ? "Utilisateur créé : l'e-mail avec ses identifiants a été envoyé."
            : "Utilisateur créé, mais l'e-mail d'identifiants n'a pas pu être envoyé."
        );
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la sauvegarde.");
    } finally {
      setSaving(false);
    }
  };

  const updateUserSecurity = async (
    target: AdminUserProfile,
    body: Record<string, unknown>
  ): Promise<boolean> => {
    setErrorMsg("");
    setTwoFactorBusyId(String(target.id));
    try {
      if (!API_URL) {
        const next = users.map((u) =>
          String(u.id) === String(target.id)
            ? {
                ...u,
                ...(typeof body.two_factor_enabled === "boolean"
                  ? { twoFactorEnabled: body.two_factor_enabled as boolean }
                  : {}),
                ...(body.revoke_trusted_devices || body.two_factor_enabled === false
                  ? { trustedDevicesActive: 0 }
                  : {}),
              }
            : u
        );
        setUsers(next);
        saveLocalFallback(next);
        return true;
      }
      const res = await fetch(API_URL + "/admin/users/" + encodeURIComponent(String(target.id)), {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        onUnauthorized();
        return false;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Modification refusée par le serveur.");
        return false;
      }
      await fetchUsers();
      return true;
    } catch {
      setErrorMsg("Erreur réseau lors de la modification.");
      return false;
    } finally {
      setTwoFactorBusyId(null);
    }
  };

  const handleToggleTwoFactor = async (target: AdminUserProfile) => {
    const enabled = target.twoFactorEnabled !== false;
    if (enabled) {
      const confirmed = await confirmAction({
        title: "Désactiver la double authentification ?",
        text: "Le compte de « " + target.name + " » (" + target.email + ") pourra se connecter avec son seul mot de passe, sans code OTP envoyé par e-mail. À n'utiliser qu'en cas de problème de réception des e-mails ; réactivez la 2FA dès que possible.",
        confirmText: "Désactiver la 2FA",
        icon: "warning",
        danger: true,
      });
      if (!confirmed) return;
    }
    const ok = await updateUserSecurity(target, { two_factor_enabled: !enabled });
    if (ok) {
      onNotify(
        enabled
          ? "Double authentification désactivée pour " + target.name + "."
          : "Double authentification réactivée pour " + target.name + "."
      );
    }
  };

  const handleRevokeTrustedDevices = async (target: AdminUserProfile) => {
    const confirmed = await confirmAction({
      title: "Oublier les appareils de confiance ?",
      text: "Les appareils mémorisés du compte de « " + target.name + " » (" + target.email + ") seront oubliés. Un code OTP sera redemandé à la prochaine connexion.",
      confirmText: "Oublier les appareils",
      icon: "question",
    });
    if (!confirmed) return;
    const ok = await updateUserSecurity(target, { revoke_trusted_devices: true });
    if (ok) onNotify("Appareils de confiance oubliés pour " + target.name + ".");
  };

  const handleDelete = async (target: AdminUserProfile) => {
    const isSelf =
      String(target.id) === String(currentUser.id) ||
      target.email.toLowerCase() === currentUser.email.toLowerCase();
    if (isSelf) {
      setErrorMsg("Vous ne pouvez pas supprimer votre propre compte Admin Principal.");
      return;
    }
    if (target.role === "super_admin" && target.active && activeSuperAdminCount <= 1) {
      setErrorMsg("Impossible de supprimer le dernier Admin Principal actif.");
      return;
    }
    const confirmed = await confirmDelete({
      title: "Supprimer le compte administrateur ?",
      text: `Supprimer définitivement le compte administrateur de « ${target.name} » (${target.email}) ? Cette action est irréversible.`,
    });
    if (!confirmed) {
      return;
    }

    setErrorMsg("");
    if (!API_URL) {
      const next = users.filter((u) => String(u.id) !== String(target.id));
      setUsers(next);
      saveLocalFallback(next);
      onNotify("Compte administrateur supprimé.");
      return;
    }

    try {
      const res = await fetch(
        API_URL + "/admin/users/" + encodeURIComponent(String(target.id)),
        {
          method: "DELETE",
          headers: authHeaders(),
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Suppression refusée par le serveur.");
        return;
      }
      await fetchUsers();
      if (String(editingId) === String(target.id)) resetForm();
      onNotify("Compte administrateur supprimé.");
    } catch {
      setErrorMsg("Erreur réseau lors de la suppression.");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = roleFilter === "all" || u.role === roleFilter;
      const matchQ =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        ADMIN_ROLE_META[u.role].label.toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [users, search, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const permissionGroups: ("Contenu" | "Communauté" | "Système")[] = [
    "Contenu",
    "Communauté",
    "Système",
  ];

  return (
    <div className="space-y-6">
      {/* KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#DFE4ED] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5F6368]">Comptes Admin</p>
            <p className="text-xl font-bold text-[#111827]">{users.length}</p>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#DFE4ED] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#34A853]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5F6368]">Admins Principaux actifs</p>
            <p className="text-xl font-bold text-[#111827]">{activeSuperAdminCount}</p>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#DFE4ED] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B06000]">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#5F6368]">Comptes actifs</p>
            <p className="text-xl font-bold text-[#111827]">
              {users.filter((u) => u.active).length} / {users.length}
            </p>
          </div>
        </div>
      </div>

      {/* Creation result */}
      {creationResult && (
        <div
          role="status"
          className={
            "rounded-2xl border bg-white p-5 sm:p-6 " +
            (creationResult.emailSent ? "border-[#CEEAD6]" : "border-[#FEEFC3]")
          }
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " +
                  (creationResult.emailSent ? "bg-[#E6F4EA] text-[#1E8E3E]" : "bg-[#FEF7E0] text-[#B06000]")
                }
              >
                {creationResult.emailSent ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#111827]">
                  Compte créé pour {creationResult.name}
                </h3>
                <p className="text-xs text-[#5F6368] mt-0.5">
                  {creationResult.local
                    ? "Mode démonstration local : aucun e-mail réel n'est envoyé."
                    : creationResult.emailSent
                    ? `L'e-mail avec les identifiants a été envoyé à ${creationResult.email}. La personne devra modifier ce mot de passe dès sa première connexion.`
                    : `L'e-mail d'identifiants n'a pas pu être envoyé.${
                        creationResult.emailError ? " " + creationResult.emailError : ""
                      } Copiez le mot de passe temporaire ci-dessous et transmettez-le à la personne par un canal sûr.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCreationResult(null)}
              aria-label="Fermer"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#5F6368]">Adresse e-mail</p>
                <p className="text-sm font-semibold text-[#111827] truncate">{creationResult.email}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyResult("email")}
                aria-label="Copier l'adresse e-mail"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFE4ED] bg-white text-[#5F6368] hover:text-[#111827]"
              >
                {resultCopied === "email" ? <Check className="h-3.5 w-3.5 text-[#1E8E3E]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#5F6368]">Mot de passe temporaire</p>
                <p className="text-sm font-semibold font-mono text-[#111827] break-all">{creationResult.password}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyResult("password")}
                aria-label="Copier le mot de passe temporaire"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFE4ED] bg-white text-[#5F6368] hover:text-[#111827]"
              >
                {resultCopied === "password" ? <Check className="h-3.5 w-3.5 text-[#1E8E3E]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#B06000]">
              <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
              <span>Mot de passe temporaire : la personne devra le modifier dès sa première connexion.</span>
            </p>
            <button
              type="button"
              onClick={() => handleCopyResult("both")}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F5F7FD] whitespace-nowrap"
            >
              {resultCopied === "both" ? <Check className="h-3.5 w-3.5 text-[#1E8E3E]" /> : <Copy className="h-3.5 w-3.5" />}
              {resultCopied === "both" ? "Identifiants copiés" : "Copier les identifiants"}
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit form */}
      <form
        key={formResetKey}
        ref={formRef}
        onSubmit={handleSubmit}
        autoComplete="off"
        data-lpignore="true"
        data-1p-ignore="true"
        className="rounded-2xl bg-white border border-[#DFE4ED] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EEF1F6]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                {editingId
                  ? "Modifier l'utilisateur administrateur"
                  : "Ajouter un utilisateur administrateur"}
              </h2>
              <p className="text-xs text-[#5F6368]">
                Choisissez un rôle prédéfini puis ajustez finement ses permissions et limites d&apos;actions.
              </p>
            </div>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] px-3 py-1.5 text-xs font-semibold text-[#5F6368] hover:text-[#111827] hover:bg-[#F5F7FD]"
            >
              <X className="h-3.5 w-3.5" />
              Annuler l&apos;édition
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-[#FCE8E6] border border-[#EA4335]/30 px-4 py-2.5 text-xs font-semibold text-[#C5221F]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#111827]">
              Nom complet *
            </label>
            <input
              type="text"
              id="member_display_name"
              name="member_display_name"
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              readOnly={!inputsUnlocked}
              onFocus={unlockInputs}
              onPointerDown={unlockInputs}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Kofi Mensah"
              className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2 text-sm text-[#111827] outline-none read-only:bg-white focus:border-[#4285F4] focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#111827]">
              Adresse email *
            </label>
            <input
              type="text"
              inputMode="email"
              id="member_contact_address"
              name="member_contact_address"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              readOnly={!inputsUnlocked}
              onFocus={unlockInputs}
              onPointerDown={unlockInputs}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="membre@gdglome.org"
              className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2 text-sm text-[#111827] outline-none read-only:bg-white focus:border-[#4285F4] focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="member_initial_secret" className="block text-xs font-semibold text-[#111827]">
              {editingId ? "Nouveau mot de passe (optionnel)" : "Mot de passe temporaire"}
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5F6368]" />
              <input
                type={showPassword && !editingId ? "text" : "password"}
                id="member_initial_secret"
                name="member_initial_secret"
                autoComplete="new-password"
                data-lpignore="true"
                data-1p-ignore="true"
                readOnly={!inputsUnlocked}
                onFocus={unlockInputs}
                onPointerDown={unlockInputs}
                minLength={editingId ? 0 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  editingId ? "Laisser vide pour conserver" : "Généré automatiquement si laissé vide"
                }
                spellCheck={false}
                className={
                  "w-full rounded-xl border border-[#DFE4ED] bg-white pl-9 py-2 text-sm text-[#111827] outline-none read-only:bg-white focus:border-[#4285F4] focus:bg-white " +
                  (editingId ? "pr-3.5" : "pr-[4.25rem] font-mono tracking-tight")
                }
              />
              {!editingId && (
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    title={showPassword ? "Masquer" : "Afficher"}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827]"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPassword}
                    disabled={!password}
                    aria-label="Copier le mot de passe"
                    title="Copier"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827] disabled:opacity-40"
                  >
                    {passwordCopied ? <Check className="h-3.5 w-3.5 text-[#1E8E3E]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              )}
            </div>
            {!editingId && (
              <button
                type="button"
                onClick={handleGeneratePassword}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1A73E8] hover:bg-[#F5F7FD]"
              >
                <RefreshCw className="h-3 w-3" />
                Générer un mot de passe fort
              </button>
            )}
            {!editingId && (
              <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#5F6368]">
                <Mail className="h-3 w-3 mt-0.5 shrink-0" />
                <span>
                  Un e-mail avec l&apos;adresse et ce mot de passe sera envoyé automatiquement à la personne, avec la
                  consigne de le modifier dès sa première connexion.
                </span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#111827]">
              Rôle prédéfini *
            </label>
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as AdminRole)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F5F7FD] px-3.5 py-2 text-sm font-medium text-[#111827] outline-none focus:border-[#4285F4] focus:bg-white"
            >
              {ADMIN_ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {ADMIN_ROLE_META[r].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Role description + status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-[#F5F7FD] border border-[#DFE4ED] px-4 py-3">
          <div className="space-y-0.5">
            <span
              className={
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold " +
                ADMIN_ROLE_META[role].badgeClass
              }
            >
              {ADMIN_ROLE_META[role].label}
            </span>
            <p className="text-xs text-[#5F6368] mt-1">
              {ADMIN_ROLE_META[role].description}
            </p>
          </div>
          <div className="shrink-0 flex items-center gap-3">
            <span className="text-xs font-semibold text-[#111827]">Statut :</span>
            <OnOffRadio
              name="admin-user-active"
              value={active}
              onChange={setActive}
              onLabel="ON · Actif"
              offLabel="OFF · Suspendu"
            />
          </div>
        </div>

        {/* Granular permissions matrix */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
                Permissions &amp; Limites d&apos;actions ({countEnabledPermissions(permissions)} /{" "}
                {ADMIN_PERMISSION_DEFS.length})
              </p>
              {role === "super_admin" && (
                <p className="text-[11px] text-[#1967D2] mt-0.5">
                  L&apos;Admin Principal dispose automatiquement de toutes les permissions.
                </p>
              )}
            </div>
            {role !== "super_admin" && (
              <button
                type="button"
                onClick={() => setPermissions(getRoleDefaultPermissions(role))}
                className="text-xs font-semibold text-[#4285F4] hover:underline"
              >
                Réinitialiser selon le rôle
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {permissionGroups.map((group) => (
              <div
                key={group}
                className="rounded-xl border border-[#DFE4ED] bg-[#FAFBFE] p-3.5 space-y-2"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368] pb-1 border-b border-[#EEF1F6]">
                  {group}
                </p>
                <div className="space-y-1.5">
                  {ADMIN_PERMISSION_DEFS.filter((d) => d.group === group).map((def) => {
                    const checked = Boolean(permissions[def.key]);
                    const locked = role === "super_admin" || def.key === "manage_admins";
                    return (
                      <button
                        key={def.key}
                        type="button"
                        disabled={locked}
                        onClick={() => togglePermission(def.key)}
                        className={
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors " +
                          (locked
                            ? "opacity-60 cursor-not-allowed text-[#5F6368]"
                            : checked
                            ? "bg-[#E8F0FE] text-[#1967D2]"
                            : "text-[#3C4043] hover:bg-white")
                        }
                      >
                        <span className="flex items-center gap-2">
                          {checked ? (
                            <CheckSquare className="h-3.5 w-3.5 text-[#4285F4] shrink-0" />
                          ) : (
                            <Square className="h-3.5 w-3.5 text-[#9AA0A6] shrink-0" />
                          )}
                          <span>{def.label}</span>
                        </span>
                        {locked && <Lock className="h-3 w-3 text-[#9AA0A6]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2B6EE0] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {saving
              ? "Enregistrement…"
              : editingId
              ? "Enregistrer les modifications"
              : "Créer l'utilisateur et envoyer l'e-mail"}
          </button>
        </div>
      </form>

      {/* Users Table */}
      <DataTableShell
        title="Utilisateurs administrateurs & rôles"
        count={filtered.length}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Rechercher par nom, email ou rôle…"
        filters={
          <div className="flex items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#4285F4] focus:bg-white"
            >
              <option value="all">Tous les rôles</option>
              {ADMIN_ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {ADMIN_ROLE_META[r].label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={fetchUsers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F5F7FD]"
            >
              <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
              Actualiser
            </button>
          </div>
        }
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EEF1F6] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                <th className="py-3 px-4">Administrateur</th>
                <th className="py-3 px-4">Rôle</th>
                <th className="py-3 px-4">Permissions</th>
                <th className="py-3 px-4">Dernière connexion</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4">2FA</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6] text-xs">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#5F6368]">
                    {loading
                      ? "Chargement des comptes administrateurs…"
                      : "Aucun utilisateur ne correspond à ce filtre."}
                  </td>
                </tr>
              ) : (
                pageItems.map((u) => {
                  const isSelf =
                    String(u.id) === String(currentUser.id) ||
                    u.email.toLowerCase() === currentUser.email.toLowerCase();
                  const isProtectedSuper =
                    isSelf ||
                    (u.role === "super_admin" && u.active && activeSuperAdminCount <= 1);
                  const permCount = countEnabledPermissions(u.permissions);
                  return (
                    <tr key={String(u.id)} className="hover:bg-[#F8FAFC]/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[11px] font-bold text-[#1967D2]">
                            {getUserInitials(u.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111827] truncate">
                              {u.name}{" "}
                              {isSelf && (
                                <span className="ml-1 rounded-full bg-[#E8F0FE] px-1.5 py-0.5 text-[10px] font-bold text-[#1967D2]">
                                  Vous
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#5F6368] truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={
                            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold " +
                            ADMIN_ROLE_META[u.role].badgeClass
                          }
                        >
                          {ADMIN_ROLE_META[u.role].label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#111827]">
                          {permCount} / {ADMIN_PERMISSION_DEFS.length}
                        </span>
                        <span className="text-[11px] text-[#5F6368] ml-1.5">
                          {u.role === "super_admin"
                            ? "Accès complet"
                            : u.role === "viewer"
                            ? "Lecture seule"
                            : u.permissions.can_delete
                            ? "Avec suppression"
                            : "Sans suppression"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#5F6368]">
                        {formatDateTimeFr(u.lastLoginAt)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge positive={u.active}>{u.active ? "Actif" : "Suspendu"}</StatusBadge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge positive={u.twoFactorEnabled !== false} variant={u.twoFactorEnabled !== false ? "positive" : "warning"}>
                            {u.twoFactorEnabled !== false ? "2FA active" : "2FA désactivée"}
                          </StatusBadge>
                          {isSuperAdmin && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={twoFactorBusyId !== null}
                                onClick={() => handleToggleTwoFactor(u)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#111827] hover:border-[#4285F4] hover:text-[#4285F4] disabled:opacity-60"
                              >
                                {u.twoFactorEnabled !== false ? (
                                  <>
                                    <ShieldAlert className="h-3 w-3" /> Désactiver
                                  </>
                                ) : (
                                  <>
                                    <ShieldCheck className="h-3 w-3" /> Réactiver
                                  </>
                                )}
                              </button>
                              {(u.trustedDevicesActive ?? 0) > 0 && (
                                <button
                                  type="button"
                                  disabled={twoFactorBusyId !== null}
                                  onClick={() => handleRevokeTrustedDevices(u)}
                                  title="Oublier les appareils mémorisés : le code OTP sera redemandé à la prochaine connexion"
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#5F6368] hover:border-[#4285F4] hover:text-[#4285F4] disabled:opacity-60"
                                >
                                  <Smartphone className="h-3 w-3" />
                                  {u.trustedDevicesActive} appareil{(u.trustedDevicesActive ?? 0) > 1 ? "s" : ""}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(u)}
                            title="Modifier"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:border-[#4285F4] hover:text-[#4285F4]"
                          >
                            <Edit3 className="h-3 w-3" />
                            Éditer
                          </button>
                          <button
                            type="button"
                            disabled={isProtectedSuper}
                            onClick={() => handleDelete(u)}
                            title={
                              isProtectedSuper
                                ? "Compte Admin Principal protégé contre la suppression"
                                : "Supprimer"
                            }
                            className={
                              "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold " +
                              (isProtectedSuper
                                ? "border-[#EEF1F6] bg-[#F8FAFC] text-[#9AA0A6] cursor-not-allowed"
                                : "border-[#FCE8E6] bg-[#FCE8E6]/60 text-[#C5221F] hover:bg-[#FCE8E6]")
                            }
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </DataTableShell>
    </div>
  );
}
