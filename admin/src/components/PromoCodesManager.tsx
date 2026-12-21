"use client";

import { confirmDelete } from "@/lib/swal";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Hash,
  Percent,
  Plus,
  Power,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";

export type PromoDiscountType = "percent" | "fixed";
export type PromoComputedStatus = "active" | "expired" | "exhausted" | "inactive";

export interface AdminPromoCode {
  id: string;
  code: string;
  description: string;
  discountType: PromoDiscountType;
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  remainingUses: number | null;
  expiresAt: string | null;
  active: boolean;
  status: PromoComputedStatus;
  createdAt: string;
  updatedAt?: string;
}

interface PromoCodesManagerProps {
  apiUrl: string;
  canDelete: boolean;
  isReadOnly: boolean;
  onNotify: (msg: string) => void;
}

const LOCAL_STORAGE_KEY = "gdg-admin-promo-codes-cache";

function getAuthHeaders(withJson = true): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (withJson) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = "Bearer " + token;
  return headers;
}

function computeStatus(item: {
  active: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
}): PromoComputedStatus {
  if (!item.active) return "inactive";
  if (item.expiresAt) {
    const ts = Date.parse(item.expiresAt.replace(" ", "T"));
    if (!Number.isNaN(ts) && ts < Date.now()) return "expired";
  }
  if (item.maxUses !== null && item.usedCount >= item.maxUses) return "exhausted";
  return "active";
}

function formatFcfa(amount: number): string {
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " F CFA";
}

function formatFrenchDate(isoOrSql: string | null): string {
  if (!isoOrSql) return "Sans date de fin";
  const d = new Date(isoOrSql.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return isoOrSql;
  const datePart = d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `Expire le ${datePart} à ${hh}h${mm}`;
}

function toDatetimeLocalValue(isoOrSql: string | null): string {
  if (!isoOrSql) return "";
  const normalized = isoOrSql.replace(" ", "T");
  return normalized.slice(0, 16);
}

function generateRandomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const year = new Date().getFullYear();
  return `GDG-${year}-${suffix}`;
}

function statusMeta(status: PromoComputedStatus): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "active":
      return {
        label: "Actif",
        badgeClass: "bg-[#E6F4EA] text-[#137333] border-[#34A853]/25",
        dotClass: "bg-[#34A853]",
      };
    case "expired":
      return {
        label: "Expiré",
        badgeClass: "bg-[#FEF7E0] text-[#B06000] border-[#FBBC04]/40",
        dotClass: "bg-[#F9AB00]",
      };
    case "exhausted":
      return {
        label: "Épuisé",
        badgeClass: "bg-[#FCE8E6] text-[#C5221F] border-[#EA4335]/25",
        dotClass: "bg-[#EA4335]",
      };
    case "inactive":
      return {
        label: "Désactivé",
        badgeClass: "bg-[#F1F3F4] text-[#5F6368] border-[#DFE4ED]",
        dotClass: "bg-[#9AA0A6]",
      };
  }
}

export function PromoCodesManager({
  apiUrl,
  canDelete,
  isReadOnly,
  onNotify,
}: PromoCodesManagerProps) {
  const [items, setItems] = useState<AdminPromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PromoComputedStatus>("all");

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<PromoDiscountType>("percent");
  const [discountValue, setDiscountValue] = useState("20");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [description, setDescription] = useState("");
  const [active, setActive] = useState(true);

  const saveCache = useCallback((next: AdminPromoCode[]) => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadPromoCodes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    if (apiUrl) {
      try {
        const res = await fetch(apiUrl.replace(/\/+$/, "") + "/admin/promo-codes", {
          headers: getAuthHeaders(false),
          cache: "no-store",
        });
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.data) ? (json.data as AdminPromoCode[]) : [];
          setItems(list);
          saveCache(list);
          setLoading(false);
          return;
        }
      } catch {
        // Fallback to local cache below
      }
    }
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setItems(
              parsed.map((it: AdminPromoCode) => ({
                ...it,
                status: computeStatus(it),
                remainingUses:
                  it.maxUses !== null ? Math.max(0, it.maxUses - it.usedCount) : null,
              }))
            );
          }
        }
      } catch {
        // ignore
      }
    }
    setLoading(false);
  }, [apiUrl, saveCache]);

  useEffect(() => {
    void loadPromoCodes();
  }, [loadPromoCodes]);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setDiscountType("percent");
    setDiscountValue("20");
    setMaxUses("");
    setExpiresAt("");
    setDescription("");
    setActive(true);
    setErrorMsg(null);
  };

  const startEdit = (item: AdminPromoCode) => {
    setEditingId(item.id);
    setCode(item.code);
    setDiscountType(item.discountType);
    setDiscountValue(String(item.discountValue));
    setMaxUses(item.maxUses !== null ? String(item.maxUses) : "");
    setExpiresAt(toDatetimeLocalValue(item.expiresAt));
    setDescription(item.description || "");
    setActive(item.active);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    setErrorMsg(null);

    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,62}$/.test(cleanCode)) {
      setErrorMsg("Le code promo doit contenir 2 à 63 caractères (lettres, chiffres, - ou _).");
      return;
    }

    const numVal = Number(discountValue);
    if (!Number.isFinite(numVal) || numVal <= 0) {
      setErrorMsg("La valeur de réduction doit être supérieure à 0.");
      return;
    }
    if (discountType === "percent" && numVal > 100) {
      setErrorMsg("Une réduction en pourcentage doit être comprise entre 1 et 100.");
      return;
    }

    let parsedMaxUses: number | null = null;
    if (maxUses.trim() !== "") {
      const m = Number(maxUses);
      if (!Number.isInteger(m) || m < 1) {
        setErrorMsg("La limite d'utilisations doit être un entier positif (ou vide pour illimité).");
        return;
      }
      parsedMaxUses = m;
    }

    const payload = {
      code: cleanCode,
      description: description.trim(),
      discountType,
      discountValue: Math.round(numVal),
      maxUses: parsedMaxUses,
      expiresAt: expiresAt.trim() ? expiresAt.trim() : null,
      active,
    };

    setSubmitting(true);
    try {
      if (apiUrl) {
        const endpoint = editingId
          ? `${apiUrl.replace(/\/+$/, "")}/admin/promo-codes/${encodeURIComponent(editingId)}`
          : `${apiUrl.replace(/\/+$/, "")}/admin/promo-codes`;
        const res = await fetch(endpoint, {
          method: editingId ? "PUT" : "POST",
          headers: getAuthHeaders(true),
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json?.error || "Impossible d'enregistrer le code promo.");
          setSubmitting(false);
          return;
        }
        const saved = json?.data as AdminPromoCode;
        setItems((prev) => {
          const next = editingId
            ? prev.map((x) => (x.id === editingId ? saved : x))
            : [saved, ...prev];
          saveCache(next);
          return next;
        });
        onNotify(editingId ? `Code promo ${saved.code} mis à jour.` : `Code promo ${saved.code} créé.`);
        resetForm();
        setSubmitting(false);
        return;
      }

      // Offline / local fallback
      if (!editingId && items.some((x) => x.code === cleanCode)) {
        setErrorMsg("Ce code promo existe déjà.");
        setSubmitting(false);
        return;
      }
      const existing = editingId ? items.find((x) => x.id === editingId) : null;
      const usedCount = existing ? existing.usedCount : 0;
      const localItem: AdminPromoCode = {
        id: editingId || "prm-" + Date.now().toString(36),
        code: cleanCode,
        description: payload.description,
        discountType: payload.discountType,
        discountValue: payload.discountValue,
        maxUses: payload.maxUses,
        usedCount,
        remainingUses:
          payload.maxUses !== null ? Math.max(0, payload.maxUses - usedCount) : null,
        expiresAt: payload.expiresAt ? payload.expiresAt.replace("T", " ") + ":00" : null,
        active: payload.active,
        status: computeStatus({
          active: payload.active,
          expiresAt: payload.expiresAt,
          maxUses: payload.maxUses,
          usedCount,
        }),
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
      };
      const next = editingId
        ? items.map((x) => (x.id === editingId ? localItem : x))
        : [localItem, ...items];
      setItems(next);
      saveCache(next);
      onNotify(editingId ? `Code promo ${cleanCode} mis à jour.` : `Code promo ${cleanCode} créé.`);
      resetForm();
    } catch {
      setErrorMsg("Erreur de connexion lors de l'enregistrement.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (item: AdminPromoCode) => {
    if (isReadOnly) return;
    const nextActive = !item.active;
    if (apiUrl) {
      try {
        const res = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/admin/promo-codes/${encodeURIComponent(item.id)}`,
          {
            method: "PUT",
            headers: getAuthHeaders(true),
            body: JSON.stringify({ active: nextActive }),
          }
        );
        if (res.ok) {
          const json = await res.json();
          const saved = json?.data as AdminPromoCode;
          const next = items.map((x) => (x.id === item.id ? saved : x));
          setItems(next);
          saveCache(next);
          onNotify(
            nextActive
              ? `Code ${item.code} activé.`
              : `Code ${item.code} désactivé.`
          );
          return;
        }
      } catch {
        // fallback below
      }
    }
    const next = items.map((x) =>
      x.id === item.id
        ? {
            ...x,
            active: nextActive,
            status: computeStatus({
              active: nextActive,
              expiresAt: x.expiresAt,
              maxUses: x.maxUses,
              usedCount: x.usedCount,
            }),
          }
        : x
    );
    setItems(next);
    saveCache(next);
    onNotify(nextActive ? `Code ${item.code} activé.` : `Code ${item.code} désactivé.`);
  };

  const handleDelete = async (item: AdminPromoCode) => {
    if (isReadOnly || !canDelete) return;
    const confirmed = await confirmDelete({
      title: "Supprimer le code promo ?",
      subject: "le code promo",
      itemName: item.code,
    });
    if (!confirmed) return;
    if (apiUrl) {
      try {
        const res = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/admin/promo-codes/${encodeURIComponent(item.id)}`,
          {
            method: "DELETE",
            headers: getAuthHeaders(false),
          }
        );
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          setErrorMsg(json?.error || "Suppression impossible.");
          return;
        }
      } catch {
        // continue local removal
      }
    }
    setItems((prev) => {
      const next = prev.filter((x) => x.id !== item.id);
      saveCache(next);
      return next;
    });
    if (editingId === item.id) resetForm();
    onNotify(`Code promo ${item.code} supprimé.`);
  };

  const handleCopy = (item: AdminPromoCode) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(item.code);
    }
    setCopiedId(item.id);
    onNotify(`Code ${item.code} copié.`);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
  };

  const kpis = useMemo(() => {
    let activeCount = 0;
    let totalUses = 0;
    let expiredOrExhausted = 0;
    for (const it of items) {
      totalUses += it.usedCount;
      if (it.status === "active") activeCount++;
      if (it.status === "expired" || it.status === "exhausted") expiredOrExhausted++;
    }
    return { activeCount, totalUses, expiredOrExhausted };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== "all" && it.status !== statusFilter) return false;
      if (
        q &&
        !it.code.toLowerCase().includes(q) &&
        !(it.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#137333]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5F6368]">
              Codes actifs
            </p>
            <p className="text-2xl font-bold text-[#161519] leading-tight mt-0.5">
              {kpis.activeCount}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1967D2]">
            <Tag className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5F6368]">
              Utilisations totales
            </p>
            <p className="text-2xl font-bold text-[#161519] leading-tight mt-0.5">
              {kpis.totalUses}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B06000]">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5F6368]">
              Expirés / Épuisés
            </p>
            <p className="text-2xl font-bold text-[#161519] leading-tight mt-0.5">
              {kpis.expiredOrExhausted}
            </p>
          </div>
        </div>
      </div>

      {/* Create / Edit Form */}
      {!isReadOnly && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#161519]">
                {editingId ? "Modifier le code promo" : "Nouveau code promo Goodies"}
              </h3>
              <p className="text-xs text-[#5F6368] mt-0.5">
                Définissez la réduction (% ou FCFA), la limite d&apos;utilisations et la date de fin.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#5F6368] hover:text-[#161519]"
              >
                <X className="h-3.5 w-3.5" />
                Annuler
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-medium text-[#C5221F]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Code promo */}
            <div>
              <label className="block text-[11px] font-semibold text-[#5F6368] mb-1">
                Code promo *
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  placeholder="EX: DEVFEST20"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs font-mono font-bold tracking-wider text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCode(generateRandomCode())}
                  title="Générer un code aléatoire"
                  className="inline-flex items-center gap-1 shrink-0 rounded-xl border border-[#DFE4ED] bg-white px-2.5 py-2 text-xs font-semibold text-[#1967D2] hover:bg-[#E8F0FE]/60 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Générer
                </button>
              </div>
            </div>

            {/* Type de réduction */}
            <div>
              <label className="block text-[11px] font-semibold text-[#5F6368] mb-1">
                Type de réduction
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as PromoDiscountType)}
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
              >
                <option value="percent">Pourcentage (%)</option>
                <option value="fixed">Montant fixe (FCFA)</option>
              </select>
            </div>

            {/* Valeur */}
            <div>
              <label className="block text-[11px] font-semibold text-[#5F6368] mb-1">
                Valeur ({discountType === "percent" ? "%" : "F CFA"}) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min={1}
                  max={discountType === "percent" ? 100 : undefined}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 pr-12 text-xs font-semibold text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#5F6368]">
                  {discountType === "percent" ? "%" : "FCFA"}
                </span>
              </div>
            </div>

            {/* Limite d'utilisations */}
            <div>
              <label className="block text-[11px] font-semibold text-[#5F6368] mb-1">
                Limite d&apos;utilisations
              </label>
              <div className="relative">
                <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA0A6]" />
                <input
                  type="number"
                  min={1}
                  placeholder="Illimité si vide"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] pl-8 pr-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Date et heure de fin */}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#5F6368] mb-1">
                Date et heure de fin (optionnel)
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Description */}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#5F6368] mb-1">
                Description (optionnel)
              </label>
              <input
                type="text"
                placeholder="Ex : Offre Early Bird DevFest 2027"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <button
                type="button"
                role="switch"
                aria-checked={active}
                onClick={() => setActive((v) => !v)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  active ? "bg-[#34A853]" : "bg-[#DFE4ED]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    active ? "translate-x-4.5" : "translate-x-1"
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-[#161519]">
                Actif immédiatement
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4285F4] hover:bg-[#3367D6] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting
                ? "Enregistrement..."
                : editingId
                ? "Enregistrer les modifications"
                : "Créer le code promo"}
            </button>
          </div>
        </form>
      )}

      {/* List & Filters */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden">
        <div className="p-4 border-b border-[#DFE4ED] flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA0A6]" />
            <input
              type="text"
              placeholder="Rechercher un code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Tous" },
                { id: "active", label: "Actifs" },
                { id: "expired", label: "Expirés" },
                { id: "exhausted", label: "Épuisés" },
                { id: "inactive", label: "Désactivés" },
              ] as const
            ).map((f) => {
              const isSelected = statusFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                    isSelected
                      ? "bg-[#161519] text-white border-[#161519]"
                      : "bg-white text-[#5F6368] border-[#DFE4ED] hover:text-[#161519]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => void loadPromoCodes()}
              title="Actualiser"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#DFE4ED] bg-white text-[#5F6368] hover:text-[#161519]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#5F6368]">
            Chargement des codes promo...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <Tag className="h-6 w-6 mx-auto text-[#9AA0A6]" />
            <p className="text-sm font-semibold text-[#161519]">Aucun code promo</p>
            <p className="text-xs text-[#5F6368]">
              Créez votre premier code promo ci-dessus pour la Boutique Goodies.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EDF1F7]">
            {filteredItems.map((item) => {
              const meta = statusMeta(item.status);
              const pct =
                item.maxUses !== null && item.maxUses > 0
                  ? Math.min(100, Math.round((item.usedCount / item.maxUses) * 100))
                  : 0;
              const barColor =
                item.status === "exhausted"
                  ? "bg-[#EA4335]"
                  : pct >= 80
                  ? "bg-[#F9AB00]"
                  : "bg-[#34A853]";

              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F8FAFC]/70 transition-colors"
                >
                  {/* Left: Code + Description + Status */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-[#161519]">
                        <Percent className="h-3 w-3 text-[#4285F4]" />
                        {item.code}
                      </span>

                      <span className="inline-flex items-center rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#1967D2]">
                        {item.discountType === "percent"
                          ? `-${item.discountValue}%`
                          : `-${formatFcfa(item.discountValue)}`}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                        {meta.label}
                      </span>
                    </div>

                    {item.description && (
                      <p className="text-xs text-[#5F6368]">{item.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#5F6368]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#9AA0A6]" />
                        {formatFrenchDate(item.expiresAt)}
                      </span>
                    </div>
                  </div>

                  {/* Middle: Usage progress */}
                  <div className="w-full lg:w-52 shrink-0 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-[#161519]">
                        {item.maxUses !== null
                          ? `${item.usedCount} / ${item.maxUses} utilisations`
                          : `${item.usedCount} utilisation${item.usedCount > 1 ? "s" : ""} · Illimité`}
                      </span>
                      {item.maxUses !== null && (
                        <span className="text-[#5F6368]">{pct}%</span>
                      )}
                    </div>
                    {item.maxUses !== null ? (
                      <div className="h-1.5 w-full rounded-full bg-[#EDF1F7] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    ) : (
                      <div className="h-1.5 w-full rounded-full bg-[#E8F0FE]" />
                    )}
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      title="Copier le code"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#161519] hover:bg-[#F8FAFC]"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#34A853]" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-[#5F6368]" />
                          Copier
                        </>
                      )}
                    </button>

                    {!isReadOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(item)}
                          title={item.active ? "Désactiver" : "Activer"}
                          className={`inline-flex items-center justify-center rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                            item.active
                              ? "border-[#DFE4ED] bg-white text-[#5F6368] hover:text-[#B06000]"
                              : "border-[#34A853]/30 bg-[#E6F4EA] text-[#137333]"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Modifier"
                          className="inline-flex items-center justify-center rounded-lg border border-[#DFE4ED] bg-white px-2 py-1.5 text-[#5F6368] hover:text-[#1967D2]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            title="Supprimer"
                            className="inline-flex items-center justify-center rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2 py-1.5 text-[#C5221F] hover:bg-[#FCE8E6]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
