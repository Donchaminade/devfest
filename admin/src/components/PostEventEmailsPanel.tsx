"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Loader2,
  MailCheck,
  Play,
  RotateCcw,
  Save,
  Send,
  Users,
} from "lucide-react";

interface PostEventEmailsPanelProps {
  apiUrl: string;
  isReadOnly: boolean;
  onNotify: (msg: string) => void;
}

type WaveKey = "0" | "1" | "2";
const WAVE_KEYS: WaveKey[] = ["0", "1", "2"];

interface WaveConfig {
  enabled: boolean;
  subject: string;
  body: string;
  feedbackUrl: string;
  resourcesUrl: string;
  ctaLabel: string;
  resourcesLabel: string;
}

type WavesMap = Record<WaveKey, WaveConfig>;

interface EventSummary {
  eventId: string;
  title: string;
  eventDate: string;
  endDate: string;
  daysAfter: number;
  participants: number;
  responded: number;
  sentByWave: Record<WaveKey, number>;
  enabled: boolean;
  hasOverride: boolean;
}

interface ParticipantRow {
  id: string;
  name: string;
  email: string;
  feedbackCompleted: boolean;
  feedbackSource: string | null;
  feedbackCompletedAt: string | null;
  waves: Record<string, { status: string; sentAt: string | null }>;
}

interface SelectedEvent extends EventSummary {
  participantList: ParticipantRow[];
  config: { enabled: boolean; hasOverride: boolean; overrideEnabled: boolean | null; waves: WavesMap };
}

interface Overview {
  global: { enabled: boolean; waves: WavesMap };
  defaults: WavesMap;
  events: EventSummary[];
  selectedEvent: SelectedEvent | null;
}

const WAVE_META: Record<WaveKey, { short: string; title: string; hint: string; dot: string }> = {
  "0": {
    short: "J+0",
    title: "J+0 · Merci & Feedback",
    hint: "Le jour de fin de l'événement : merci d'être venu + lien personnel vers le formulaire de feedback et les photos.",
    dot: "#34A853",
  },
  "1": {
    short: "J+1",
    title: "J+1 · Relance non-répondants",
    hint: "Le lendemain : rappel doux uniquement aux participants qui n'ont pas encore répondu au feedback.",
    dot: "#4285F4",
  },
  "2": {
    short: "J+2",
    title: "J+2 · Dernier rappel non-répondants",
    hint: "Deux jours après : dernier appel feedback, ressources et prochain événement, uniquement pour les non-répondants.",
    dot: "#EA4335",
  },
};

function authHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  const headers: Record<string, string> = { Accept: "application/json", "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  return headers;
}

function sourceLabel(src: string | null): string {
  if (src === "link_click") return "lien cliqué";
  if (src === "import") return "import";
  if (src === "admin") return "marqué par l'admin";
  return src || "";
}

function formatDay(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 " +
        (checked ? "border-[#34A853] bg-[#34A853]" : "border-[#D1D5DB] bg-[#E5E7EB]")
      }
    >
      <span
        className={
          "inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform " +
          (checked ? "translate-x-[22px]" : "translate-x-[3px]")
        }
      />
    </button>
  );
}

export function PostEventEmailsPanel({ apiUrl, isReadOnly, onNotify }: PostEventEmailsPanelProps) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<"global" | "event">("global");
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [draftWaves, setDraftWaves] = useState<WavesMap | null>(null);
  const [openWave, setOpenWave] = useState<WaveKey | null>("0");
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [runReport, setRunReport] = useState<string | null>(null);
  const [marking, setMarking] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [search, setSearch] = useState("");

  const base = apiUrl.replace(/\/+$/, "");

  const applyOverview = useCallback((ov: Overview, draftScope: "global" | "event", keepDraft = false) => {
    setData(ov);
    if (ov.selectedEvent) setSelectedEventId(ov.selectedEvent.eventId);
    if (keepDraft) return;
    if (draftScope === "event" && ov.selectedEvent) {
      setDraftEnabled(ov.selectedEvent.config.overrideEnabled ?? true);
      setDraftWaves(JSON.parse(JSON.stringify(ov.selectedEvent.config.waves)) as WavesMap);
    } else {
      setDraftEnabled(ov.global.enabled);
      setDraftWaves(JSON.parse(JSON.stringify(ov.global.waves)) as WavesMap);
    }
  }, []);

  const load = useCallback(
    async (eventId: string | undefined, draftScope: "global" | "event", keepDraft = false) => {
      setLoading(true);
      setError(null);
      try {
        const qs = eventId ? "?eventId=" + encodeURIComponent(eventId) : "";
        const res = await fetch(base + "/admin/automations/post-event" + qs, { headers: authHeaders() });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || "Chargement impossible.");
        applyOverview(json.data as Overview, draftScope, keepDraft);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Chargement impossible.");
      } finally {
        setLoading(false);
      }
    },
    [base, applyOverview]
  );

  useEffect(() => {
    void load(undefined, "global");
  }, [load]);

  const selected = data?.selectedEvent ?? null;

  const switchScope = (next: "global" | "event") => {
    setScope(next);
    if (!data) return;
    if (next === "event" && data.selectedEvent) {
      setDraftEnabled(data.selectedEvent.config.overrideEnabled ?? true);
      setDraftWaves(JSON.parse(JSON.stringify(data.selectedEvent.config.waves)) as WavesMap);
    } else {
      setDraftEnabled(data.global.enabled);
      setDraftWaves(JSON.parse(JSON.stringify(data.global.waves)) as WavesMap);
    }
  };

  const onSelectEvent = async (eventId: string) => {
    setSelectedEventId(eventId);
    setRunReport(null);
    await load(eventId, scope, scope === "global");
  };

  const updateWave = (k: WaveKey, patch: Partial<WaveConfig>) => {
    setDraftWaves((prev) => (prev ? { ...prev, [k]: { ...prev[k], ...patch } } : prev));
  };

  const putConfig = async (body: Record<string, unknown>, okMsg: string, keepDraft = false) => {
    setSaving(true);
    try {
      const res = await fetch(base + "/admin/automations/post-event", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Enregistrement impossible.");
      applyOverview(json.data as Overview, scope, keepDraft);
      onNotify(okMsg);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!draftWaves) return;
    const body: Record<string, unknown> = { waves: draftWaves };
    if (scope === "event") {
      body.eventId = selectedEventId;
      body.enabled = draftEnabled;
      await putConfig(body, "Réglages post-événement enregistrés pour cet événement.");
    } else {
      body.selectedEventId = selectedEventId;
      await putConfig(body, "Réglages par défaut des emails post-événement enregistrés.");
    }
  };

  const run = async (wave: WaveKey | null, dryRun: boolean) => {
    if (!selectedEventId) return;
    const key = (dryRun ? "dry" : "run") + (wave ?? "all");
    setRunning(key);
    setRunReport(null);
    try {
      const body: Record<string, unknown> = { eventId: selectedEventId, dryRun, force: true };
      if (wave !== null) body.wave = Number(wave);
      const res = await fetch(base + "/admin/automations/post-event/run", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Exécution impossible.");
      const results = (json.data.results || []) as {
        status: string;
        waves: { wave: number; sent: number; alreadySent: number; excludedResponded: number; failed: number }[];
      }[];
      const lines: string[] = [];
      for (const r of results) {
        if (r.status === "not_ended") lines.push("L'événement n'est pas encore terminé.");
        else if (r.status === "disabled") lines.push("Les emails post-événement sont désactivés pour cet événement.");
        for (const w of r.waves || []) {
          const plural = (n: number) => (n > 1 ? "s" : "");
          lines.push(
            `J+${w.wave} : ${w.sent} ${dryRun ? "à envoyer" : "envoyé" + plural(w.sent)} · ${w.excludedResponded} exclu${plural(w.excludedResponded)} (feedback répondu) · ${w.alreadySent} déjà reçu${plural(w.alreadySent)}${w.failed ? " · " + w.failed + " échec(s)" : ""}`
          );
        }
      }
      if (lines.length === 0) lines.push("Aucune vague active à envoyer.");
      setRunReport((dryRun ? "Simulation — " : "Envoi manuel — ") + lines.join(" | "));
      if (!dryRun) {
        await load(selectedEventId, scope, true);
        onNotify("Envoi manuel des emails post-événement terminé.");
      }
    } catch (e) {
      setRunReport(e instanceof Error ? e.message : "Exécution impossible.");
    } finally {
      setRunning(null);
    }
  };

  const toggleCompleted = async (p: ParticipantRow) => {
    if (!selectedEventId) return;
    setMarking(p.email);
    try {
      const res = await fetch(base + "/admin/events/" + encodeURIComponent(selectedEventId) + "/feedback-completions", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ email: p.email, completed: !p.feedbackCompleted }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Mise à jour impossible.");
      await load(selectedEventId, scope, true);
      onNotify(
        p.feedbackCompleted
          ? `${p.name} n'est plus marqué comme répondant.`
          : `${p.name} est marqué « Feedback complété » et exclu des relances.`
      );
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Mise à jour impossible.");
    } finally {
      setMarking(null);
    }
  };

  const showPreview = async (k: WaveKey) => {
    try {
      const res = await fetch(base + "/admin/automations/post-event/preview", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          eventId: selectedEventId || undefined,
          wave: Number(k),
          waveConfig: draftWaves ? draftWaves[k] : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Aperçu impossible.");
      setPreview(json.data as { subject: string; html: string });
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Aperçu impossible.");
    }
  };

  const filteredParticipants = useMemo(() => {
    const list = selected?.participantList ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q));
  }, [selected, search]);

  const inputCls =
    "w-full min-w-0 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#4285F4] focus:outline-none disabled:bg-[#F8FAFC]";

  return (
    <section
      id="post-event-emails"
      aria-labelledby="post-event-emails-title"
      className="overflow-hidden rounded-2xl border border-[#DFE4ED] bg-white"
    >
      <div className="flex flex-col gap-3 border-b border-[#EEF1F5] p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-start gap-2">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1A73E8]" />
            <h2 id="post-event-emails-title" className="text-base font-bold leading-snug text-[#111827]">
              Emails post-événement (3 temps : J+0, J+1, J+2)
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#5F6368]">
            J+0 : merci &amp; formulaire de feedback · J+1 et J+2 : relances uniquement pour ceux qui n&apos;ont pas
            encore répondu. Un clic sur le lien personnel de feedback exclut automatiquement le participant des relances.
          </p>
        </div>
        {data && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs font-semibold text-[#374151]">Automatisation globale</span>
            <Toggle
              checked={data.global.enabled}
              disabled={isReadOnly || saving}
              label="Activer les emails post-événement"
              onChange={(next) =>
                void putConfig(
                  { enabled: next, selectedEventId },
                  next ? "Emails post-événement activés." : "Emails post-événement mis en pause.",
                  true
                )
              }
            />
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="flex items-center gap-2 p-4 text-xs text-[#5F6368]">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
        </div>
      ) : error ? (
        <div className="p-4 text-xs font-semibold text-[#C5221F]">{error}</div>
      ) : data && draftWaves ? (
        <div className="space-y-5 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex max-w-full flex-wrap gap-1 self-start rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-1">
              {(
                [
                  ["global", "Réglages par défaut"],
                  ["event", "Par événement"],
                ] as ["global" | "event", string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => switchScope(key)}
                  className={
                    "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition " +
                    (scope === key ? "bg-[#111827] text-white" : "text-[#4B5563] hover:bg-white")
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="min-w-0 sm:w-[320px]">
              <label htmlFor="post-event-event" className="sr-only">
                Événement
              </label>
              <select
                id="post-event-event"
                value={selectedEventId}
                onChange={(e) => void onSelectEvent(e.target.value)}
                className={inputCls}
              >
                {data.events.map((ev) => (
                  <option key={ev.eventId} value={ev.eventId}>
                    {ev.title} · {formatDay(ev.eventDate)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scope === "event" && selected && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EEF1F5] bg-[#F8FAFC] px-3 py-2">
              <p className="text-xs text-[#374151]">
                {selected.config.hasOverride
                  ? "Cet événement a ses propres réglages."
                  : "Cet événement suit les réglages par défaut."}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#374151]">Actif pour cet événement</span>
                <Toggle
                  checked={draftEnabled}
                  disabled={isReadOnly}
                  label="Activer pour cet événement"
                  onChange={setDraftEnabled}
                />
                {selected.config.hasOverride && !isReadOnly && (
                  <button
                    type="button"
                    onClick={() =>
                      void putConfig(
                        { eventId: selectedEventId, resetOverride: true },
                        "Cet événement suit de nouveau les réglages par défaut."
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2 py-1 text-[11px] font-semibold text-[#374151] hover:bg-[#F1F3F6]"
                  >
                    <RotateCcw className="h-3 w-3" /> Réinitialiser
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {WAVE_KEYS.map((k) => {
              const meta = WAVE_META[k];
              const w = draftWaves[k];
              const open = openWave === k;
              return (
                <div key={k} className="rounded-xl border border-[#DFE4ED]">
                  <div className="flex items-center gap-3 p-3">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: meta.dot }} />
                    <button
                      type="button"
                      onClick={() => setOpenWave(open ? null : k)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      aria-expanded={open}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-[#111827]">{meta.title}</span>
                        <span className="block truncate text-[11px] text-[#5F6368]">{w.subject}</span>
                      </span>
                      {open ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      )}
                    </button>
                    <Toggle
                      checked={w.enabled}
                      disabled={isReadOnly}
                      label={"Activer la vague " + meta.short}
                      onChange={(next) => updateWave(k, { enabled: next })}
                    />
                  </div>
                  {open && (
                    <div className="space-y-3 border-t border-[#EEF1F5] p-3">
                      <p className="text-[11px] leading-relaxed text-[#5F6368]">{meta.hint}</p>
                      <div className="space-y-1.5">
                        <label htmlFor={`pe-subject-${k}`} className="block text-xs font-bold text-[#111827]">
                          Objet
                        </label>
                        <input
                          id={`pe-subject-${k}`}
                          type="text"
                          value={w.subject}
                          disabled={isReadOnly}
                          onChange={(e) => updateWave(k, { subject: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor={`pe-body-${k}`} className="block text-xs font-bold text-[#111827]">
                          Message
                        </label>
                        <textarea
                          id={`pe-body-${k}`}
                          rows={5}
                          value={w.body}
                          disabled={isReadOnly}
                          onChange={(e) => updateWave(k, { body: e.target.value })}
                          className={inputCls + " resize-y leading-relaxed"}
                        />
                        <p className="text-[11px] text-[#6B7280]">
                          Variables : {"{{prenom}}"}, {"{{event_title}}"}, {"{{event_date}}"}, {"{{event_location}}"}.
                          La salutation « Bonjour … » est ajoutée automatiquement.
                        </p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="min-w-0 space-y-1.5">
                          <label htmlFor={`pe-feedback-${k}`} className="block text-xs font-bold text-[#111827]">
                            Lien du formulaire de feedback
                          </label>
                          <input
                            id={`pe-feedback-${k}`}
                            type="url"
                            inputMode="url"
                            placeholder="https://forms.gle/…"
                            value={w.feedbackUrl}
                            disabled={isReadOnly}
                            onChange={(e) => updateWave(k, { feedbackUrl: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <label htmlFor={`pe-resources-${k}`} className="block text-xs font-bold text-[#111827]">
                            {k === "2" ? "Lien ressources / prochain événement" : "Lien photos (optionnel)"}
                          </label>
                          <input
                            id={`pe-resources-${k}`}
                            type="url"
                            inputMode="url"
                            placeholder="https://…"
                            value={w.resourcesUrl}
                            disabled={isReadOnly}
                            onChange={(e) => updateWave(k, { resourcesUrl: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void showPreview(k)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC]"
                        >
                          <Eye className="h-3.5 w-3.5" /> Aperçu de l&apos;email
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!isReadOnly && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937] disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {scope === "event" ? "Enregistrer pour cet événement" : "Enregistrer les réglages par défaut"}
              </button>
            </div>
          )}

          {selected && (
            <div className="space-y-3 rounded-xl border border-[#DFE4ED] p-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-2">
                  <Users className="h-4 w-4 shrink-0 text-[#5F6368]" />
                  <h3 className="min-w-0 truncate text-sm font-bold text-[#111827]">Suivi · {selected.title}</h3>
                </div>
                <span className="text-[11px] text-[#5F6368]">
                  Fin le {formatDay(selected.endDate)}
                  {selected.daysAfter >= 0 ? ` · J+${selected.daysAfter}` : " · à venir"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
                {[
                  { label: "Participants", value: selected.participants },
                  { label: "Envoyés J+0", value: selected.sentByWave["0"] ?? 0 },
                  { label: "Envoyés J+1", value: selected.sentByWave["1"] ?? 0 },
                  { label: "Envoyés J+2", value: selected.sentByWave["2"] ?? 0 },
                  { label: "Répondants exclus des relances", value: selected.responded },
                ].map((s) => (
                  <div key={s.label} className="min-w-0 rounded-xl border border-[#EEF1F5] bg-[#F8FAFC] px-3 py-2">
                    <div className="text-lg font-bold text-[#111827]">{s.value}</div>
                    <div className="text-[11px] leading-tight text-[#5F6368]">{s.label}</div>
                  </div>
                ))}
              </div>

              {!isReadOnly && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={running !== null}
                    onClick={() => void run(null, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC] disabled:opacity-50"
                  >
                    {running === "dryall" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    Simuler l&apos;envoi
                  </button>
                  {WAVE_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      disabled={running !== null || selected.daysAfter < 0}
                      onClick={() => void run(k, false)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                      {running === "run" + k ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Envoyer {WAVE_META[k].short}
                    </button>
                  ))}
                </div>
              )}
              {runReport && (
                <p className="rounded-lg border border-[#EEF1F5] bg-[#F8FAFC] px-3 py-2 text-[11px] leading-relaxed text-[#374151]">
                  {runReport}
                </p>
              )}

              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#111827]">Participants &amp; feedback</h4>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher…"
                  aria-label="Rechercher un participant"
                  className={inputCls + " max-w-[170px]"}
                />
              </div>
              {filteredParticipants.length === 0 ? (
                <p className="text-xs text-[#6B7280]">Aucun participant inscrit pour cet événement.</p>
              ) : (
                <ul className="divide-y divide-[#EEF1F5] rounded-xl border border-[#EEF1F5]">
                  {filteredParticipants.map((p) => (
                    <li
                      key={p.email}
                      className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#111827]">{p.name}</div>
                        <div className="truncate text-[11px] text-[#5F6368]">{p.email}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {WAVE_KEYS.map((k) => {
                            const st = p.waves && !Array.isArray(p.waves) ? p.waves[k]?.status : undefined;
                            return (
                              <span
                                key={k}
                                className={
                                  "rounded-full px-1.5 py-0.5 text-[10px] font-semibold " +
                                  (st === "sent" ? "bg-[#E6F4EA] text-[#137333]" : "bg-[#F1F3F6] text-[#6B7280]")
                                }
                              >
                                J+{k} {st === "sent" ? "✓" : "—"}
                              </span>
                            );
                          })}
                          {p.feedbackCompleted && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#1967D2]">
                              <CheckCircle2 className="h-3 w-3" /> Feedback complété · {sourceLabel(p.feedbackSource)}
                            </span>
                          )}
                        </div>
                      </div>
                      {!isReadOnly && (
                        <button
                          type="button"
                          disabled={marking === p.email}
                          onClick={() => void toggleCompleted(p)}
                          className={
                            "inline-flex shrink-0 items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-50 sm:self-auto " +
                            (p.feedbackCompleted
                              ? "border-[#DFE4ED] bg-white text-[#5F6368] hover:bg-[#F8FAFC]"
                              : "border-[#1A73E8] bg-white text-[#1967D2] hover:bg-[#F8FAFC]")
                          }
                        >
                          {marking === p.email ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {p.feedbackCompleted ? "Annuler le marquage" : "Marquer feedback complété"}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : null}

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu de l'email post-événement"
          onClick={() => setPreview(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DFE4ED] bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#EEF1F5] px-4 py-3">
              <p className="min-w-0 truncate text-xs font-bold text-[#111827]">Objet : {preview.subject}</p>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#5F6368] hover:bg-[#F1F3F6]"
              >
                Fermer
              </button>
            </div>
            <iframe title="Aperçu email" srcDoc={preview.html} className="h-[70vh] w-full bg-[#F8FAFC]" />
          </div>
        </div>
      )}
    </section>
  );
}
