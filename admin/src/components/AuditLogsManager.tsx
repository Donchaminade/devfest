"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  LogIn,
  Monitor,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { API_URL } from "@/lib/admin-store";
import { ADMIN_ROLE_META, AdminRole, normalizeRole } from "@/lib/rbac";

interface AuditLogItem {
  id: number;
  adminId: string | null;
  adminName: string | null;
  adminEmail: string | null;
  adminRole: string | null;
  adminRoleLabel: string | null;
  action: string;
  actionLabel: string;
  category: string;
  categoryLabel: string;
  resourceType: string | null;
  resourceId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string | null;
}

interface Facet {
  key: string;
  label: string;
  count: number;
}

interface AuditUserFacet {
  id: string | null;
  name: string | null;
  email: string;
  role: string | null;
  count: number;
}

interface AuditResponse {
  items: AuditLogItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  facets: { users: AuditUserFacet[]; categories: Facet[]; actions: Facet[] };
  stats: { total: number; logins: number; failedLogins: number; last24h: number };
}

interface Props {
  authHeaders: () => Record<string, string>;
  onUnauthorized?: () => void;
}

const PAGE_SIZE = 20;

const CATEGORY_STYLES: Record<string, string> = {
  auth: "bg-[#E8F0FE] text-[#1967D2] border-[#4285F4]/30",
  users: "bg-[#E8F0FE] text-[#1967D2] border-[#4285F4]/30",
  newsletter: "bg-[#FEF7E0] text-[#B06000] border-[#F9AB00]/40",
  automations: "bg-[#FEF7E0] text-[#B06000] border-[#F9AB00]/40",
  settings: "bg-[#F1F3F4] text-[#3C4043] border-[#DADCE0]",
  ai: "bg-[#F1F3F4] text-[#3C4043] border-[#DADCE0]",
};

function categoryClass(cat: string): string {
  return CATEGORY_STYLES[cat] ?? "bg-[#E6F4EA] text-[#137333] border-[#34A853]/30";
}

function actionDotClass(action: string): string {
  if (action === "login_failed" || action === "password_change_failed" || action === "delete") return "bg-[#EA4335]";
  if (action === "login_success" || action === "create") return "bg-[#34A853]";
  if (action === "password_changed") return "bg-[#FBBC05]";
  return "bg-[#4285F4]";
}

/** Les horodatages API sont en UTC ; Lomé est à GMT toute l'année. */
function formatLome(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: "" };
  const date = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  const time = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(d);
  return { date, time };
}

function describeDevice(ua: string | null): string {
  if (!ua) return "Appareil inconnu";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
    ? "Opera"
    : /Chrome\//.test(ua)
    ? "Chrome"
    : /Firefox\//.test(ua)
    ? "Firefox"
    : /Safari\//.test(ua)
    ? "Safari"
    : "Navigateur";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Windows/.test(ua)
    ? "Windows"
    : /Mac OS X|Macintosh/.test(ua)
    ? "macOS"
    : /Linux/.test(ua)
    ? "Linux"
    : "";
  return os ? browser + " · " + os : browser;
}

function initials(name: string | null, email: string | null): string {
  const src = (name || email || "?").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function csvEscape(v: unknown): string {
  const raw = v === null || v === undefined ? "" : typeof v === "string" ? v : JSON.stringify(v);
  const safe = /^[\t\r]|^[ \t\r\n]*[=+\-@]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
}

const FIELD_LABELS: Record<string, string> = {
  method: "Méthode",
  path: "Route API",
  status: "Statut HTTP",
  resource_label: "Élément concerné",
  request: "Données envoyées",
  response: "Résultat",
  file: "Fichier",
  reason: "Motif",
  attempted_email: "Email saisi",
  known_account: "Compte existant",
  must_change_password: "Devait changer son mot de passe",
  first_login_change: "Changement de première connexion",
  password_reset: "Mot de passe réinitialisé",
};

const REASON_LABELS: Record<string, string> = {
  invalid_credentials: "Identifiants invalides",
  missing_credentials: "Email ou mot de passe manquant",
  account_suspended: "Compte suspendu",
  wrong_current_password: "Mot de passe actuel incorrect",
};

function renderValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "Oui" : "Non";
  if (typeof v === "object") return JSON.stringify(v, null, 2);
  return String(v);
}

export function AuditLogsManager({ authHeaders, onUnauthorized }: Props) {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [facets, setFacets] = useState<AuditResponse["facets"]>({ users: [], categories: [], actions: [] });
  const [stats, setStats] = useState<AuditResponse["stats"]>({ total: 0, logins: 0, failedLogins: 0, last24h: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [category, setCategory] = useState("");
  const [action, setAction] = useState("");
  const [period, setPeriod] = useState<"all" | "today" | "7d" | "30d" | "custom">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const periodRange = useMemo(() => {
    const today = new Date();
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    if (period === "today") return { from: iso(today), to: iso(today) };
    if (period === "7d" || period === "30d") {
      const start = new Date(today.getTime() - (period === "7d" ? 6 : 29) * 86400000);
      return { from: iso(start), to: iso(today) };
    }
    if (period === "custom") return { from: dateFrom, to: dateTo };
    return { from: "", to: "" };
  }, [period, dateFrom, dateTo]);

  const buildQuery = useCallback(
    (p: number, limit: number) => {
      const params = new URLSearchParams();
      params.set("page", String(p));
      params.set("limit", String(limit));
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (userFilter) params.set("admin_id", userFilter);
      if (category) params.set("category", category);
      if (action) params.set("action", action);
      if (periodRange.from) params.set("date_from", periodRange.from);
      if (periodRange.to) params.set("date_to", periodRange.to);
      return params.toString();
    },
    [debouncedSearch, userFilter, category, action, periodRange]
  );

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    if (!API_URL) {
      setLoading(false);
      setError("Le journal d'activité nécessite une connexion à l'API.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(API_URL + "/admin/audit-logs?" + buildQuery(page, PAGE_SIZE), {
        headers: authHeaders(),
        cache: "no-store",
        signal: controller.signal,
      });
      if (reqId !== requestSeqRef.current) return;
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const json = await res.json().catch(() => null);
      if (reqId !== requestSeqRef.current) return;
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Impossible de charger le journal d'activité.");
        return;
      }
      const data = json.data as AuditResponse;
      setItems(Array.isArray(data.items) ? data.items : []);
      setPagination(data.pagination);
      setFacets(data.facets);
      setStats(data.stats);
    } catch {
      if (controller.signal.aborted || reqId !== requestSeqRef.current) return;
      setError("Connexion à l'API impossible. Vérifiez votre réseau puis réessayez.");
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [API_URL, authHeaders, buildQuery, page, onUnauthorized]);

  useEffect(() => {
    void load();
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, userFilter, category, action, periodRange.from, periodRange.to]);

  const resetFilters = () => {
    setSearch("");
    setUserFilter("");
    setCategory("");
    setAction("");
    setPeriod("all");
    setDateFrom("");
    setDateTo("");
  };

  const hasFilters = Boolean(search || userFilter || category || action || period !== "all");

  const exportCsv = async () => {
    if (!API_URL) return;
    setExporting(true);
    try {
      const rows: AuditLogItem[] = [];
      let p = 1;
      let totalPages = 1;
      let fetchedCount = 0;
      do {
        const res = await fetch(API_URL + "/admin/audit-logs?" + buildQuery(p, 1000), {
          headers: authHeaders(),
          cache: "no-store",
        });
        if (!res.ok) throw new Error("export");
        const json = await res.json();
        const data = json.data as AuditResponse;
        const batch = Array.isArray(data.items) ? data.items : [];
        rows.push(...batch);
        fetchedCount = batch.length;
        totalPages = data.pagination.totalPages;
        p += 1;
      } while (p <= totalPages && fetchedCount > 0);

      const header = [
        "Date (GMT, Lomé)",
        "Heure (GMT)",
        "Utilisateur",
        "Email",
        "Rôle",
        "Catégorie",
        "Action",
        "Résumé",
        "Type de ressource",
        "ID ressource",
        "Adresse IP",
        "Appareil",
        "Détails",
      ];
      const lines = [header.map(csvEscape).join(";")];
      for (const r of rows) {
        const t = formatLome(r.createdAt);
        lines.push(
          [
            t.date,
            t.time,
            r.adminName ?? "",
            r.adminEmail ?? "",
            r.adminRoleLabel ?? r.adminRole ?? "",
            r.categoryLabel,
            r.actionLabel,
            r.summary,
            r.resourceType ?? "",
            r.resourceId ?? "",
            r.ipAddress ?? "",
            r.userAgent ?? "",
            r.metadata ?? "",
          ]
            .map(csvEscape)
            .join(";")
        );
      }
      const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "journal-activite-gdg-lome-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("L'export CSV a échoué. Réessayez.");
    } finally {
      setExporting(false);
    }
  };

  if (forbidden) {
    return (
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FCE8E6] text-[#C5221F]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h2 className="mt-3 text-base font-semibold text-[#161519]">Accès réservé</h2>
        <p className="mt-1 text-sm text-[#5F6368]">
          Vous n&apos;avez pas la permission de consulter le journal d&apos;activité.
        </p>
      </div>
    );
  }

  const selectCls =
    "h-9 w-full min-w-0 rounded-lg border border-[#DFE4ED] bg-white px-2.5 text-[12.5px] text-[#161519] outline-none focus:border-[#4285F4]";

  const statCards = [
    { label: "Entrées enregistrées", value: stats.total, icon: Activity },
    { label: "Connexions réussies", value: stats.logins, icon: LogIn },
    { label: "Échecs de connexion", value: stats.failedLogins, icon: ShieldAlert },
    { label: "Activité (24 h)", value: stats.last24h, icon: ShieldCheck },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-[#161519]">Journal d&apos;activité</h2>
          <p className="mt-0.5 text-[13px] text-[#5F6368]">
            Connexions et actions des administrateurs, horodatées en heure de Lomé (GMT).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="adm-btn-soft inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4ED] bg-white px-3 text-[12.5px] font-medium text-[#161519] hover:bg-[#F8FAFC]"
          >
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
            Actualiser
          </button>
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting || pagination.total === 0}
            className="adm-btn-soft inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1A73E8] px-3 text-[12.5px] font-medium text-white hover:bg-[#1967D2] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? "Export…" : "Exporter CSV"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-xl border border-[#DFE4ED] bg-white p-3.5">
              <div className="flex items-center gap-2 text-[12px] text-[#5F6368]">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{s.label}</span>
              </div>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-[#161519]">{s.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filtres */}
      <div className="rounded-xl border border-[#DFE4ED] bg-white p-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6368]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher…"
              aria-label="Rechercher dans le journal"
              className="h-9 w-full rounded-lg border border-[#DFE4ED] bg-white pl-8 pr-2.5 text-[12.5px] text-[#161519] outline-none placeholder:text-[#80868B] focus:border-[#4285F4]"
            />
          </div>
          <select aria-label="Filtrer par utilisateur" value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className={selectCls}>
            <option value="">Tous les utilisateurs</option>
            {facets.users.map((u) => (
              <option key={(u.id ?? "") + u.email} value={u.id ?? u.email}>
                {(u.name || u.email) + " (" + u.count + ")"}
              </option>
            ))}
          </select>
          <select aria-label="Filtrer par catégorie" value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
            <option value="">Toutes les catégories</option>
            {facets.categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label + " (" + c.count + ")"}
              </option>
            ))}
          </select>
          <select aria-label="Filtrer par action" value={action} onChange={(e) => setAction(e.target.value)} className={selectCls}>
            <option value="">Toutes les actions</option>
            {facets.actions.map((a) => (
              <option key={a.key} value={a.key}>
                {a.label + " (" + a.count + ")"}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrer par période"
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className={selectCls}
          >
            <option value="all">Toute la période</option>
            <option value="today">Aujourd&apos;hui</option>
            <option value="7d">7 derniers jours</option>
            <option value="30d">30 derniers jours</option>
            <option value="custom">Période personnalisée</option>
          </select>
        </div>
        {(period === "custom" || hasFilters) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {period === "custom" && (
              <>
                <label className="flex items-center gap-1.5 text-[12px] text-[#5F6368]">
                  Du
                  <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 rounded-lg border border-[#DFE4ED] px-2 text-[12px] text-[#161519]" />
                </label>
                <label className="flex items-center gap-1.5 text-[12px] text-[#5F6368]">
                  au
                  <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 rounded-lg border border-[#DFE4ED] px-2 text-[12px] text-[#161519]" />
                </label>
              </>
            )}
            {hasFilters && (
              <button type="button" onClick={resetFilters} className="ml-auto text-[12px] font-medium text-[#1A73E8] hover:underline">
                Réinitialiser les filtres
              </button>
            )}
          </div>
        )}
      </div>

      {/* Liste */}
      <div className="overflow-hidden rounded-xl border border-[#DFE4ED] bg-white">
        <div className="hidden grid-cols-[150px_minmax(0,1.1fr)_150px_minmax(0,2fr)_32px] gap-3 border-b border-[#DFE4ED] bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#5F6368] lg:grid">
          <span>Date & heure (GMT)</span>
          <span>Utilisateur</span>
          <span>Catégorie</span>
          <span>Action</span>
          <span />
        </div>

        {error && <div className="px-4 py-6 text-center text-sm text-[#C5221F]">{error}</div>}
        {!error && loading && items.length === 0 && (
          <div className="px-4 py-10 text-center text-sm text-[#5F6368]">Chargement du journal…</div>
        )}
        {!error && !loading && items.length === 0 && (
          <div className="px-4 py-10 text-center text-sm text-[#5F6368]">
            {hasFilters ? "Aucune entrée ne correspond à ces filtres." : "Aucune activité enregistrée pour le moment."}
          </div>
        )}

        <ul className="divide-y divide-[#EEF1F6]">
          {items.map((it) => {
            const t = formatLome(it.createdAt);
            const open = expanded === it.id;
            const failed = it.action === "login_failed" || it.action === "password_change_failed";
            const role = it.adminRole ? normalizeRole(it.adminRole) : null;
            return (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : it.id)}
                  aria-expanded={open}
                  className="grid w-full grid-cols-1 gap-2 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] lg:grid-cols-[150px_minmax(0,1.1fr)_150px_minmax(0,2fr)_32px] lg:items-center lg:gap-3"
                >
                  <div className="flex items-center justify-between gap-2 lg:block">
                    <div>
                      <p className="text-[12.5px] font-medium text-[#161519]">{t.date}</p>
                      <p className="text-[11.5px] tabular-nums text-[#5F6368]">{t.time} GMT</p>
                    </div>
                    <span className={"inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium lg:hidden " + categoryClass(it.category)}>
                      {it.categoryLabel}
                    </span>
                  </div>

                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold " +
                        (failed ? "border-[#EA4335]/30 bg-[#FCE8E6] text-[#C5221F]" : "border-[#4285F4]/30 bg-[#E8F0FE] text-[#1967D2]")
                      }
                    >
                      {initials(it.adminName, it.adminEmail)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-[#161519]">
                        {it.adminName || (it.adminEmail ? "Compte inconnu" : "Visiteur")}
                      </p>
                      <p className="truncate text-[11.5px] text-[#5F6368]">
                        {it.adminEmail || "—"}
                        {role ? " · " + ADMIN_ROLE_META[role as AdminRole].shortLabel : ""}
                      </p>
                    </div>
                  </div>

                  <div className="hidden lg:block">
                    <span className={"inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium " + categoryClass(it.category)}>
                      {it.categoryLabel}
                    </span>
                  </div>

                  <div className="flex min-w-0 items-start gap-2">
                    <span className={"mt-[7px] h-2 w-2 shrink-0 rounded-full " + actionDotClass(it.action)} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-[13px] leading-snug text-[#161519] break-words">{it.summary}</p>
                      <p className="text-[11.5px] text-[#5F6368]">{it.actionLabel}</p>
                    </div>
                  </div>

                  <div className="hidden justify-end lg:flex">
                    <ChevronDown className={"h-4 w-4 text-[#5F6368] transition-transform " + (open ? "rotate-180" : "")} />
                  </div>
                </button>

                {open && (
                  <div className="border-t border-[#EEF1F6] bg-[#F8FAFC] px-4 py-3">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                          <Globe className="h-3 w-3" /> Adresse IP
                        </p>
                        <p className="mt-1 break-all text-[12.5px] text-[#161519]">{it.ipAddress || "—"}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                          <Monitor className="h-3 w-3" /> Appareil
                        </p>
                        <p className="mt-1 text-[12.5px] text-[#161519]">{describeDevice(it.userAgent)}</p>
                        {it.userAgent && <p className="mt-0.5 break-all text-[11px] text-[#5F6368]">{it.userAgent}</p>}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">Ressource</p>
                        <p className="mt-1 break-all text-[12.5px] text-[#161519]">
                          {it.resourceType || "—"}
                          {it.resourceId ? " · " + it.resourceId : ""}
                        </p>
                      </div>
                    </div>
                    {it.metadata && Object.keys(it.metadata).length > 0 && (
                      <div className="mt-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">Détails</p>
                        <dl className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
                          {Object.entries(it.metadata).map(([k, v]) => (
                            <div key={k} className="min-w-0 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1.5">
                              <dt className="text-[11px] text-[#5F6368]">{FIELD_LABELS[k] ?? k}</dt>
                              <dd className="whitespace-pre-wrap break-all text-[12px] text-[#161519]">
                                {k === "reason" && typeof v === "string" ? REASON_LABELS[v] ?? v : renderValue(v)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                        <p className="mt-2 text-[11px] text-[#80868B]">
                          Les mots de passe, jetons et secrets ne sont jamais enregistrés dans le journal.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE4ED] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#5F6368]">
          <span>
            Page <strong className="text-[#161519]">{pagination.page}</strong> sur{" "}
            <strong className="text-[#161519]">{Math.max(1, pagination.totalPages)}</strong> · {pagination.total} entrée
            {pagination.total > 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 font-semibold text-[#161519] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Précédent
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 font-semibold text-[#161519] disabled:opacity-40"
            >
              Suivant
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuditAccessDenied() {
  return (
    <div className="rounded-2xl border border-[#DFE4ED] bg-white p-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FCE8E6] text-[#C5221F]">
        <ShieldAlert className="h-5 w-5" />
      </div>
      <h2 className="mt-3 text-base font-semibold text-[#161519]">Accès réservé</h2>
      <p className="mt-1 text-sm text-[#5F6368]">
        Le journal d&apos;activité est réservé à l&apos;Admin Principal et aux comptes disposant de la permission
        « Journal d&apos;activité ».
      </p>
    </div>
  );
}
