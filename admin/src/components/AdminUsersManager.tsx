"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSquare,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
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
import { OnOffRadio, StatusBadge } from "./OnOffRadio";

interface AdminUsersManagerProps {
  currentUser: AdminUserProfile;
  authHeaders: () => Record<string, string>;
  onNotify: (msg: string) => void;
  onUnauthorized: () => void;
}

const LOCAL_USERS_KEY = "gdg-admin-users-local-v1";
const PAGE_SIZE = 6;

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
  const [errorMsg, setErrorMsg] = useState("");

  // Form state
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    setRole("organizer");
    setPermissions(getRoleDefaultPermissions("organizer"));
    setActive(true);
    setErrorMsg("");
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
    if (!editingId && password.length < 8) {
      setErrorMsg("Le mot de passe initial doit contenir au moins 8 caractères.");
      return;
    }
    if (editingId && password.length > 0 && password.length < 8) {
      setErrorMsg("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    setSaving(true);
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
      onNotify(
        editingId
          ? "Compte administrateur et permissions mis à jour."
          : "Nouvel utilisateur administrateur créé avec succès."
      );
    } catch {
      setErrorMsg("Erreur réseau lors de la sauvegarde.");
    } finally {
      setSaving(false);
    }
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
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Supprimer définitivement le compte administrateur de "${target.name}" (${target.email}) ?`
      )
    ) {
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
            <label className="block text-xs font-semibold text-[#111827]">
              {editingId ? "Nouveau mot de passe (optionnel)" : "Mot de passe initial *"}
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5F6368]" />
              <input
                type="password"
                id="member_initial_secret"
                name="member_initial_secret"
                autoComplete="new-password"
                data-lpignore="true"
                data-1p-ignore="true"
                readOnly={!inputsUnlocked}
                onFocus={unlockInputs}
                onPointerDown={unlockInputs}
                required={!editingId}
                minLength={editingId ? 0 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingId ? "Laisser vide pour conserver" : "Minimum 8 caractères"}
                className="w-full rounded-xl border border-[#DFE4ED] bg-white pl-9 pr-3.5 py-2 text-sm text-[#111827] outline-none read-only:bg-white focus:border-[#4285F4] focus:bg-white"
              />
            </div>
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
              : "Créer l'utilisateur admin"}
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
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6] text-xs">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5F6368]">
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
