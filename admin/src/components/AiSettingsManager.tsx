"use client";

import { confirmDelete } from "@/lib/swal";
import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bot,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";

interface AiSettingsState {
  enabled: boolean;
  chatbotEnabled: boolean;
  autoVaryEmails: boolean;
  monthlyAutoRefresh: boolean;
  lastMonthlyRegenAt: string | null;
  model: string;
  systemPromptExtra: string;
  hasApiKey: boolean;
  apiKeyMasked: string;
  source: "db" | "env" | "none";
}

interface AiSettingsManagerProps {
  apiUrl: string;
  isReadOnly: boolean;
  onNotify: (msg: string) => void;
}

const DEFAULT_SETTINGS: AiSettingsState = {
  enabled: true,
  chatbotEnabled: true,
  autoVaryEmails: false,
  monthlyAutoRefresh: true,
  lastMonthlyRegenAt: null,
  model: "grok-3-mini",
  systemPromptExtra: "",
  hasApiKey: false,
  apiKeyMasked: "",
  source: "none",
};

const MODEL_OPTIONS = [
  {
    value: "grok-3-mini",
    label: "grok-3-mini — Rapide & économique (recommandé)",
  },
  {
    value: "grok-3",
    label: "grok-3 — Rédaction avancée & polyvalent",
  },
  {
    value: "grok-4-fast-non-reasoning",
    label: "grok-4-fast-non-reasoning — Nouvelle génération ultra-rapide",
  },
];

function getAuthHeaders(withJson = true): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  return {
    Accept: "application/json",
    ...(withJson ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: "Bearer " + token } : {}),
  };
}

export function AiSettingsManager({
  apiUrl,
  isReadOnly,
  onNotify,
}: AiSettingsManagerProps) {
  const [settings, setSettings] = useState<AiSettingsState>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenNotice, setRegenNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [keyUnlocked, setKeyUnlocked] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
    model?: string;
  } | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/ai/settings`, {
        headers: getAuthHeaders(false),
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Chargement impossible");
      }
      const json = await res.json();
      const d = json?.data ?? json;
      if (d && typeof d === "object") {
        setSettings({
          enabled: d.enabled !== false,
          chatbotEnabled: d.chatbotEnabled !== false,
          autoVaryEmails: Boolean(d.autoVaryEmails),
          monthlyAutoRefresh: d.monthlyAutoRefresh !== false,
          lastMonthlyRegenAt:
            typeof d.lastMonthlyRegenAt === "string" && d.lastMonthlyRegenAt
              ? d.lastMonthlyRegenAt
              : null,
          model: typeof d.model === "string" && d.model ? d.model : "grok-3-mini",
          systemPromptExtra:
            typeof d.systemPromptExtra === "string" ? d.systemPromptExtra : "",
          hasApiKey: Boolean(d.hasApiKey),
          apiKeyMasked: typeof d.apiKeyMasked === "string" ? d.apiKeyMasked : "",
          source:
            d.source === "db" || d.source === "env" ? d.source : "none",
        });
      }
    } catch {
      // Conserve l'état par défaut en mode hors-ligne
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (clearKey = false) => {
    if (isReadOnly || saving) return;
    setSaving(true);
    setTestResult(null);
    try {
      const payload: Record<string, unknown> = {
        enabled: settings.enabled,
        chatbotEnabled: settings.chatbotEnabled,
        autoVaryEmails: settings.autoVaryEmails,
        monthlyAutoRefresh: settings.monthlyAutoRefresh,
        model: settings.model,
        systemPromptExtra: settings.systemPromptExtra,
      };
      if (clearKey) {
        payload.clearApiKey = true;
      } else if (apiKeyInput.trim() !== "") {
        payload.apiKey = apiKeyInput.trim();
      }

      const res = await fetch(`${apiUrl}/admin/ai/settings`, {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok === false) {
        throw new Error(json?.error || "Impossible d'enregistrer la configuration IA.");
      }
      const d = json?.data ?? json;
      setSettings({
        enabled: d.enabled !== false,
        chatbotEnabled: d.chatbotEnabled !== false,
        autoVaryEmails: Boolean(d.autoVaryEmails),
        monthlyAutoRefresh: d.monthlyAutoRefresh !== false,
        lastMonthlyRegenAt:
          typeof d.lastMonthlyRegenAt === "string" && d.lastMonthlyRegenAt
            ? d.lastMonthlyRegenAt
            : settings.lastMonthlyRegenAt,
        model: typeof d.model === "string" && d.model ? d.model : settings.model,
        systemPromptExtra:
          typeof d.systemPromptExtra === "string"
            ? d.systemPromptExtra
            : settings.systemPromptExtra,
        hasApiKey: Boolean(d.hasApiKey),
        apiKeyMasked: typeof d.apiKeyMasked === "string" ? d.apiKeyMasked : "",
        source: d.source === "db" || d.source === "env" ? d.source : "none",
      });
      setApiKeyInput("");
      setShowKey(false);
      onNotify(
        clearKey
          ? "Clé API xAI supprimée de la base."
          : "Configuration IA (Grok) enregistrée."
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : "Erreur lors de l'enregistrement de la configuration IA."
      );
    } finally {
      setSaving(false);
    }
  };

  const formatRegenDate = (iso: string | null): string => {
    if (!iso) return "Jamais effectuée";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return (
      parsed.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Lome",
      }) + " (GMT)"
    );
  };

  const handleRegenerateAll = async () => {
    if (isReadOnly || regenerating) return;
    setRegenerating(true);
    setRegenNotice(null);
    try {
      const res = await fetch(`${apiUrl}/admin/ai/regenerate-all-emails`, {
        method: "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ tone: "variante" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok === false) {
        throw new Error(json?.error || "Impossible de régénérer les automatisations.");
      }
      const d = json?.data ?? json;
      const updatedCount = Number(d?.updatedCount ?? 0);
      const lastRegen =
        typeof d?.lastMonthlyRegenAt === "string" ? d.lastMonthlyRegenAt : new Date().toISOString();
      setSettings((prev) => ({ ...prev, lastMonthlyRegenAt: lastRegen }));
      const msg = `${updatedCount} automatisation${updatedCount > 1 ? "s" : ""} rafraîchie${updatedCount > 1 ? "s" : ""} avec succès.`;
      setRegenNotice({ kind: "ok", text: msg });
      onNotify(msg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Erreur lors de la régénération des automatisations.";
      setRegenNotice({ kind: "err", text: msg });
      onNotify(msg);
    } finally {
      setRegenerating(false);
    }
  };

  const handleTestConnection = async () => {
    if (testing) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(`${apiUrl}/admin/ai/test`, {
        method: "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          model: settings.model,
        }),
      });
      const json = await res.json().catch(() => ({}));
      const d = json?.data ?? json;
      if (!res.ok || d?.ok === false) {
        setTestResult({
          ok: false,
          message:
            d?.error ||
            json?.error ||
            "Échec du test de connexion. Vérifiez votre clé API xAI.",
          latencyMs: typeof d?.latencyMs === "number" ? d.latencyMs : undefined,
          model: typeof d?.model === "string" ? d.model : settings.model,
        });
        return;
      }
      setTestResult({
        ok: true,
        message: d?.reply || "Connexion xAI Grok validée avec succès.",
        latencyMs: typeof d?.latencyMs === "number" ? d.latencyMs : undefined,
        model: typeof d?.model === "string" ? d.model : settings.model,
      });
    } catch {
      setTestResult({
        ok: false,
        message: "Impossible de joindre le service pour le test xAI.",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Carte de statut connexion xAI */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111827] text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[#111827]">
                  Assistant IA · xAI Grok
                </h2>
                {settings.hasApiKey ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Connecté ({settings.apiKeyMasked})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-bold text-[#B06000]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Clé xAI à renseigner
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#5F6368]">
                Alimente le chatbot public GDG Lomé, la réécriture d&apos;emails dans l&apos;éditeur d&apos;automatisations et le résumé IA des commandes goodies. Chaque appel est facturé directement sur votre compte xAI / Ultra.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadSettings()}
            disabled={loading}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC]"
          >
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
            Actualiser
          </button>
        </div>
      </div>

      {/* Formulaire principal */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Colonne gauche : Clé API & Modèle */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#111827]">
                Clé API &amp; Modèle Grok
              </h3>
              <a
                href="https://console.x.ai"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1967D2] hover:underline"
              >
                Ouvrir console.x.ai
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="xai-api-key-input"
                className="block text-xs font-bold text-[#111827]"
              >
                Clé API xAI (facturée sur votre compte xAI / Ultra)
              </label>
              <div className="relative flex items-center">
                <KeyRound className="pointer-events-none absolute left-3 h-4 w-4 text-[#6B7280]" />
                <input
                  id="xai-api-key-input"
                  name="xai_key_input"
                  type={showKey ? "text" : "password"}
                  value={apiKeyInput}
                  readOnly={!keyUnlocked}
                  onFocus={() => setKeyUnlocked(true)}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  autoComplete="new-password"
                  spellCheck={false}
                  disabled={isReadOnly}
                  placeholder={
                    settings.hasApiKey
                      ? `Clé enregistrée (${settings.apiKeyMasked}) — saisir pour remplacer`
                      : "xai-..."
                  }
                  className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] py-2.5 pl-9 pr-10 font-mono text-xs text-[#111827] placeholder:font-sans placeholder:text-[#6B7280] focus:border-[#4285F4] focus:bg-white focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Masquer la clé" : "Afficher la clé"}
                  className="absolute right-2.5 rounded-lg p-1 text-[#5F6368] hover:bg-[#E5E7EB] hover:text-[#111827]"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5F6368]">
                <span>
                  La clé n&apos;est jamais exposée au site public ni renvoyée en clair par le serveur.
                </span>
                {settings.hasApiKey && settings.source === "db" && !isReadOnly && (
                  <button
                    type="button"
                    onClick={async () => {
                      const confirmed = await confirmDelete({
                        title: "Effacer la clé API ?",
                        text: "Effacer définitivement la clé API xAI enregistrée ? Les fonctions IA seront indisponibles tant qu'une nouvelle clé n'est pas fournie.",
                        confirmText: "Effacer la clé",
                      });
                      if (!confirmed) return;
                      void handleSave(true);
                    }}
                    disabled={saving}
                    className="inline-flex items-center gap-1 font-semibold text-[#C5221F] hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    Effacer la clé enregistrée
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="xai-model-select"
                className="block text-xs font-bold text-[#111827]"
              >
                Modèle Grok
              </label>
              <select
                id="xai-model-select"
                value={settings.model}
                disabled={isReadOnly}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, model: e.target.value }))
                }
                className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2.5 text-xs font-medium text-[#111827] focus:border-[#4285F4] focus:outline-none disabled:opacity-60"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Consignes supplémentaires */}
            <div className="space-y-1.5">
              <label
                htmlFor="xai-extra-prompt"
                className="block text-xs font-bold text-[#111827]"
              >
                Consignes supplémentaires pour l&apos;assistant GDG Lomé (optionnel)
              </label>
              <textarea
                id="xai-extra-prompt"
                rows={4}
                disabled={isReadOnly}
                value={settings.systemPromptExtra}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    systemPromptExtra: e.target.value,
                  }))
                }
                placeholder="Ex. Mentionner que le DevFest Lomé 2027 aura lieu à la Blue Zone Canal Olympia et que l'entrée est gratuite sur inscription..."
                className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2.5 text-xs leading-relaxed text-[#111827] placeholder:text-[#6B7280] focus:border-[#4285F4] focus:outline-none disabled:opacity-60"
              />
            </div>

            {/* Actions Test & Enregistrer */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSave(false)}
                disabled={isReadOnly || saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1F2937] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Enregistrer la configuration IA
              </button>

              <button
                type="button"
                onClick={() => void handleTestConnection()}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4285F4] bg-[#E8F0FE] px-4 py-2.5 text-xs font-bold text-[#1967D2] transition hover:bg-[#D2E3FC] disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
                Tester la connexion Grok
              </button>
            </div>

            {testResult && (
              <div
                className={
                  "rounded-xl border px-3.5 py-3 text-xs " +
                  (testResult.ok
                    ? "border-[#A8DAB5] bg-[#E6F4EA] text-[#137333]"
                    : "border-[#F6AEA9] bg-[#FCE8E6] text-[#C5221F]")
                }
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>
                    {testResult.ok ? "Connexion Grok réussie" : "Échec du test Grok"}
                  </span>
                  {typeof testResult.latencyMs === "number" && (
                    <span className="font-mono text-[11px]">
                      {testResult.model} · {testResult.latencyMs} ms
                    </span>
                  )}
                </div>
                <p className="mt-1 leading-relaxed">{testResult.message}</p>
              </div>
            )}
          </div>
        </div>

        {/* Colonne droite : Régénération mensuelle + Activations */}
        <div className="space-y-4 lg:col-span-5">
          {/* Carte dédiée : Régénération mensuelle des automatisations (1x / mois) */}
          <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1967D2]">
                <CalendarClock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#111827]">
                  Régénération mensuelle des automatisations (1× / mois)
                </h3>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#5F6368]">
                  Rafraîchit automatiquement les textes de vos emails actifs une seule fois par mois pour éviter la répétition tout en économisant vos tokens API.
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3.5">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#111827]">
                  Régénération automatique mensuelle (le 1er du mois — économie de tokens)
                </p>
                <p className="text-[11px] leading-relaxed text-[#5F6368]">
                  Exécutée automatiquement 1 fois par mois par la routine planifiée, en conservant 100 % des variables dynamiques.
                </p>
              </div>
              <input
                type="checkbox"
                disabled={isReadOnly}
                checked={settings.monthlyAutoRefresh}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    monthlyAutoRefresh: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#34A853]"
              />
            </label>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#5F6368]">Dernière régénération</span>
              <span className="font-bold text-[#111827]">
                {formatRegenDate(settings.lastMonthlyRegenAt)}
              </span>
            </div>

            <button
              type="button"
              disabled={isReadOnly || regenerating}
              onClick={() => void handleRegenerateAll()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#4285F4] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1967D2] disabled:opacity-50"
            >
              {regenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {regenerating
                ? "Régénération des automatisations en cours..."
                : "Forcer une régénération maintenant"}
            </button>

            {regenNotice && (
              <div
                className={
                  "rounded-xl border px-3 py-2 text-xs font-semibold " +
                  (regenNotice.kind === "ok"
                    ? "border-[#A8DAB5] bg-[#E6F4EA] text-[#137333]"
                    : "border-[#F6AEA9] bg-[#FCE8E6] text-[#C5221F]")
                }
              >
                {regenNotice.text}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#111827]">
              Modules IA actifs
            </h3>

            {/* Toggle 1 : Chatbot public */}
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3.5">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#111827]">
                  Chatbot public activé
                </p>
                <p className="text-[11px] leading-relaxed text-[#5F6368]">
                  Répond aux visiteurs sur le site public avec les données en temps réel du GDG Lomé (agenda, boutique goodies, candidatures, objets perdus).
                </p>
              </div>
              <input
                type="checkbox"
                disabled={isReadOnly}
                checked={settings.chatbotEnabled}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    chatbotEnabled: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#4285F4]"
              />
            </label>

            {/* Toggle 2 : Variation à chaque envoi (optionnel, off par défaut) */}
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3.5">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#111827]">
                  Variation à chaque envoi (optionnel — consomme plus de tokens)
                </p>
                <p className="text-[11px] leading-relaxed text-[#5F6368]">
                  Désactivé par défaut au profit du mode mensuel économique. Si activé, reformule chaque email individuellement juste avant l&apos;envoi (fallback silencieux en cas d&apos;erreur).
                </p>
              </div>
              <input
                type="checkbox"
                disabled={isReadOnly}
                checked={settings.autoVaryEmails}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    autoVaryEmails: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#34A853]"
              />
            </label>

            {/* Info facturation & sécurité */}
            <div className="rounded-xl border border-[#DFE4ED] bg-white p-3.5 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Sécurité &amp; continuité de service
              </p>
              <ul className="space-y-1 text-[11px] leading-relaxed text-[#4B5563]">
                <li>• Aucune clé xAI n&apos;est transmise au navigateur public.</li>
                <li>• Sans clé configurée, le chatbot public reste opérationnel en mode secours local.</li>
                <li>• Les emails d&apos;automatisation ne sont jamais bloqués si l&apos;API IA met trop de temps à répondre.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
