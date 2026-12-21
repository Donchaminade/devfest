"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, ExternalLink, Eye, RefreshCw, Save, Wrench } from "lucide-react";
import { confirmAction } from "@/lib/swal";

export interface MaintenanceFields {
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta: string;
}

export const DEFAULT_MAINTENANCE_TITLE = "On peaufine, reviens vite";
export const DEFAULT_MAINTENANCE_MESSAGE =
  "Nous préparons des améliorations sur la plateforme GDG Lomé. Tout revient très bientôt — merci pour ta patience !";

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://gdglome.org").replace(/\/+$/, "");

export function normalizeMaintenance(d: Record<string, unknown> | undefined | null): MaintenanceFields {
  const pick = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v : fallback);
  const m = d?.maintenanceMode;
  return {
    maintenanceMode: m === true || m === 1 || m === "1",
    maintenanceTitle: pick(d?.maintenanceTitle, DEFAULT_MAINTENANCE_TITLE),
    maintenanceMessage: pick(d?.maintenanceMessage, DEFAULT_MAINTENANCE_MESSAGE),
    maintenanceEta: typeof d?.maintenanceEta === "string" ? d.maintenanceEta : "",
  };
}

/** Lit l'état du mode maintenance (GET /settings public, sans cache). */
export async function fetchMaintenance(apiUrl: string): Promise<MaintenanceFields | null> {
  if (!apiUrl) return null;
  try {
    const res = await fetch(apiUrl + "/settings?_=" + Date.now(), { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    return normalizeMaintenance((json?.data ?? json) as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Bandeau d'avertissement affiché en haut de la console tant que le mode maintenance est actif. */
export function MaintenanceWarningBanner({
  active,
  eta,
  canManage,
  onOpen,
  onDisable,
  disabling,
}: {
  active: boolean;
  eta?: string;
  canManage: boolean;
  onOpen: () => void;
  onDisable: () => void;
  disabling?: boolean;
}) {
  if (!active) return null;
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-xl border border-[#F9AB00]/50 bg-[#FEF7E0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B06000]" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-[#7A4B00]">
          <p className="text-sm font-bold text-[#7A4B00]">Mode maintenance actif</p>
          <p>
            Le site public affiche actuellement la page « On peaufine, reviens vite ». La console d&apos;administration reste utilisable.
            {eta ? " " + eta + "." : ""} Pensez à désactiver le mode maintenance dès la réouverture.
          </p>
        </div>
      </div>
      {canManage && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pl-3">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#F9AB00]/60 bg-white px-3 py-1.5 text-xs font-semibold text-[#7A4B00] hover:bg-[#FFFBF0] cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            Gérer
          </button>
          <button
            type="button"
            onClick={onDisable}
            disabled={disabling}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E8E3E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#188038] cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {disabling ? "Désactivation…" : "Remettre le site en ligne"}
          </button>
        </div>
      )}
    </div>
  );
}

export interface MaintenanceManagerProps {
  apiUrl: string;
  authHeaders: () => Record<string, string>;
  canEdit: boolean;
  onNotify: (msg: string) => void;
  onUnauthorized?: () => void;
  /** Prévient la console quand l'état change (bandeau d'avertissement). */
  onStateChange?: (state: MaintenanceFields) => void;
}

export function MaintenanceManager({ apiUrl, authHeaders, canEdit, onNotify, onUnauthorized, onStateChange }: MaintenanceManagerProps) {
  const [saved, setSaved] = useState<MaintenanceFields | null>(null);
  const [draft, setDraft] = useState<MaintenanceFields>(normalizeMaintenance(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"toggle" | "texts" | null>(null);
  const [error, setError] = useState("");

  const apply = useCallback(
    (next: MaintenanceFields, keepTexts: boolean) => {
      setSaved(next);
      setDraft((prev) => (keepTexts ? { ...prev, maintenanceMode: next.maintenanceMode } : next));
      onStateChange?.(next);
    },
    [onStateChange]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const data = await fetchMaintenance(apiUrl);
    if (data) apply(data, false);
    else setError("Impossible de lire l'état du mode maintenance. Vérifiez la connexion à l'API.");
    setLoading(false);
  }, [apiUrl, apply]);

  useEffect(() => {
    void load();
  }, [load]);

  const put = async (body: Record<string, unknown>): Promise<MaintenanceFields | null> => {
    if (!apiUrl) {
      onNotify("Mode démonstration : aucune API configurée.");
      return null;
    }
    const res = await fetch(apiUrl + "/settings", {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ ...body, maintenanceOnly: true }),
    });
    if (res.status === 401) {
      onUnauthorized?.();
      return null;
    }
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      const msg =
        (typeof json?.error === "string" && json.error) ||
        (typeof json?.message === "string" && json.message) ||
        (res.status === 403 ? "Accès refusé : permission « Gérer les paramètres » requise." : "L'enregistrement a échoué.");
      throw new Error(msg);
    }
    return normalizeMaintenance((json.data ?? json) as Record<string, unknown>);
  };

  const toggle = async () => {
    if (!saved || !canEdit) return;
    const next = !saved.maintenanceMode;
    const ok = await confirmAction(
      next
        ? {
            title: "Activer le mode maintenance ?",
            text: "Le site public affichera immédiatement la page « " + (draft.maintenanceTitle || DEFAULT_MAINTENANCE_TITLE) + " ». La console d'administration reste utilisable.",
            confirmText: "Activer la maintenance",
            icon: "warning",
          }
        : {
            title: "Remettre le site en ligne ?",
            text: "Le site public redeviendra visible par tous les visiteurs.",
            confirmText: "Remettre en ligne",
          }
    );
    if (!ok) return;
    setSaving("toggle");
    setError("");
    try {
      const body: Record<string, unknown> = { maintenanceMode: next };
      // À l'activation, enregistre aussi les textes en cours de saisie s'ils ont changé.
      if (next) {
        body.maintenanceTitle = draft.maintenanceTitle;
        body.maintenanceMessage = draft.maintenanceMessage;
        body.maintenanceEta = draft.maintenanceEta;
      }
      const res = await put(body);
      if (res) {
        apply(res, false);
        onNotify(res.maintenanceMode ? "Mode maintenance activé : le site public affiche la page de maintenance." : "Site remis en ligne.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setSaving(null);
    }
  };

  const saveTexts = async () => {
    if (!canEdit) return;
    setSaving("texts");
    setError("");
    try {
      const res = await put({
        maintenanceTitle: draft.maintenanceTitle,
        maintenanceMessage: draft.maintenanceMessage,
        maintenanceEta: draft.maintenanceEta,
      });
      if (res) {
        apply(res, false);
        onNotify("Textes de la page de maintenance enregistrés.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setSaving(null);
    }
  };

  const on = saved?.maintenanceMode === true;
  const dirty =
    !!saved &&
    (draft.maintenanceTitle !== saved.maintenanceTitle ||
      draft.maintenanceMessage !== saved.maintenanceMessage ||
      draft.maintenanceEta !== saved.maintenanceEta);

  const inputCls =
    "w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-sm text-[#161519] placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/20 disabled:bg-slate-50 disabled:text-slate-500";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Mode maintenance</h1>
        <p className="mt-1 text-sm text-slate-500">
          Affichez une page « On peaufine, reviens vite » sur le site public pendant une mise à jour. La console d&apos;administration reste accessible.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-4 py-2.5 text-xs font-semibold text-[#C5221F]">{error}</div>
      )}

      {/* Carte principale : statut + interrupteur */}
      <section
        aria-labelledby="maintenance-status-title"
        className={"rounded-2xl border bg-white p-5 sm:p-6 " + (on ? "border-[#F9AB00]/60" : "border-[#E5E7EB]")}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              className={
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border " +
                (on ? "border-[#F9AB00]/40 bg-[#FEF7E0] text-[#B06000]" : "border-[#34A853]/30 bg-[#E6F4EA] text-[#1E8E3E]")
              }
            >
              {on ? <Wrench className="h-5 w-5" aria-hidden="true" /> : <CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">État du site public</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h2 id="maintenance-status-title" className="text-lg font-bold text-[#161519]">
                  {loading ? "Chargement…" : on ? "Mode maintenance actif" : "Site en ligne"}
                </h2>
                {!loading && (
                  <span
                    className={
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold " +
                      (on ? "border-[#F9AB00]/50 bg-[#FEF7E0] text-[#B06000]" : "border-[#34A853]/40 bg-[#E6F4EA] text-[#137333]")
                    }
                  >
                    <span className={"h-1.5 w-1.5 rounded-full " + (on ? "bg-[#F9AB00]" : "bg-[#34A853]")} aria-hidden="true" />
                    {on ? "Visiteurs redirigés vers la page de maintenance" : "Visible par tous les visiteurs"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Les pages Mentions légales et Confidentialité restent consultables pendant la maintenance.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:shrink-0">
            <span className="text-xs font-semibold text-slate-600">{on ? "Maintenance activée" : "Maintenance désactivée"}</span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label="Activer ou désactiver le mode maintenance"
              disabled={!canEdit || loading || !saved || saving !== null}
              onClick={() => void toggle()}
              className={
                "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4285F4] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer " +
                (on ? "border-[#F9AB00] bg-[#F9AB00]" : "border-[#DADCE0] bg-[#E8EAED]")
              }
            >
              <span
                className={
                  "inline-block h-5 w-5 rounded-full border border-[#DADCE0] bg-white transition-transform " +
                  (on ? "translate-x-[24px]" : "translate-x-[3px]")
                }
              />
            </button>
          </div>
        </div>
        {!canEdit && (
          <p className="mt-4 text-xs font-semibold text-[#B06000]">Lecture seule : la permission « Gérer les paramètres » est requise pour modifier le mode maintenance.</p>
        )}
      </section>

      {/* Textes de la page publique */}
      <section aria-labelledby="maintenance-texts-title" className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="maintenance-texts-title" className="text-sm font-bold text-[#161519]">
              Contenu de la page de maintenance
            </h2>
            <p className="mt-1 text-xs text-slate-500">Laissez le titre ou le message vide pour rétablir le texte GDG Lomé par défaut.</p>
          </div>
          <a
            href={PUBLIC_SITE_URL + "/?preview=1"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#161519] hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5 text-[#4285F4]" aria-hidden="true" />
            Voir le site (aperçu)
            <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label htmlFor="maintenance-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Titre
              </label>
              <input
                id="maintenance-title"
                type="text"
                maxLength={200}
                value={draft.maintenanceTitle}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, maintenanceTitle: e.target.value })}
                placeholder={DEFAULT_MAINTENANCE_TITLE}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="maintenance-message" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Message
              </label>
              <textarea
                id="maintenance-message"
                rows={4}
                maxLength={2000}
                value={draft.maintenanceMessage}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, maintenanceMessage: e.target.value })}
                placeholder={DEFAULT_MAINTENANCE_MESSAGE}
                className={inputCls + " resize-y leading-relaxed"}
              />
            </div>
            <div>
              <label htmlFor="maintenance-eta" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Retour estimé <span className="font-normal text-slate-400">(optionnel)</span>
              </label>
              <input
                id="maintenance-eta"
                type="text"
                maxLength={120}
                value={draft.maintenanceEta}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, maintenanceEta: e.target.value })}
                placeholder="Ex. Retour prévu vers 18h00 GMT"
                className={inputCls}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void saveTexts()}
                disabled={!canEdit || !dirty || saving !== null}
                className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2b6ee0] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {saving === "texts" ? "Enregistrement…" : "Enregistrer les textes"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    maintenanceTitle: DEFAULT_MAINTENANCE_TITLE,
                    maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
                  })
                }
                disabled={!canEdit}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DFE4ED] bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Textes par défaut
              </button>
            </div>
          </div>

          {/* Aperçu fidèle de la page publique */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">Aperçu de la page publique</p>
            <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
              <div className="flex h-1 w-full" aria-hidden="true">
                <span className="flex-1 bg-[#4285F4]" />
                <span className="flex-1 bg-[#EA4335]" />
                <span className="flex-1 bg-[#FBBC04]" />
                <span className="flex-1 bg-[#34A853]" />
              </div>
              <div className="flex flex-col items-center px-5 py-5 text-center">
                <div className="flex items-center gap-2">
                  <img src="/images/logos/gdg-mark.png" alt="" className="h-6 w-auto" />
                  <span className="text-sm font-bold text-[#202124]">GDG Lomé</span>
                </div>
                <img
                  src="/images/maintenance-gdg-lome.jpg"
                  alt="Illustration de la page de maintenance GDG Lomé"
                  className="mt-2 h-auto w-full max-w-[220px] bg-white"
                />
                <p className="mt-2 text-lg font-bold tracking-tight text-[#202124]">{draft.maintenanceTitle || DEFAULT_MAINTENANCE_TITLE}</p>
                <p className="mt-1.5 max-w-sm whitespace-pre-line text-xs leading-relaxed text-[#5F6368]">
                  {draft.maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE}
                </p>
                {draft.maintenanceEta.trim() && (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-3 py-1 text-[11px] font-semibold text-[#202124]">
                    <Clock3 className="h-3.5 w-3.5 text-[#4285F4]" aria-hidden="true" />
                    {draft.maintenanceEta}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
