"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { confirmAction } from "@/lib/swal";

interface CertEventItem {
  id: string;
  slug: string;
  title: string;
  eventDate: string;
  endDate: string | null;
  venue: string;
  status: string;
  certificatesEnabled?: boolean;
}

interface CertRecipient {
  recipientId: string;
  recipientType: "participant" | "volunteer";
  fullName: string;
  email: string;
  roleLabel: string;
  sent: boolean;
  sentAt: string | null;
  triggerMode: "manual" | "auto_j3" | null;
  verificationCode: string | null;
}

interface CertStatusPayload {
  autoCertificatesJ3: boolean;
  event: CertEventItem | null;
  events: CertEventItem[];
  sponsorsCount: number;
  participants: CertRecipient[];
  volunteers: CertRecipient[];
}

interface CertificatesManagerProps {
  apiUrl: string;
  readOnly?: boolean;
  onNotify?: (msg: string) => void;
  onEventCertificatesChanged?: (eventId: string, enabled: boolean) => void;
}

function getToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("gdg-admin-token") || "";
}

function formatDateFr(raw: string | null | undefined): string {
  if (!raw) return "—";
  const d = new Date(raw.includes("T") ? raw : raw.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CertificatesManager({
  apiUrl,
  readOnly = false,
  onNotify,
  onEventCertificatesChanged,
}: CertificatesManagerProps) {
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [certType, setCertType] = useState<"participant" | "volunteer">("volunteer");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [bulkSending, setBulkSending] = useState(false);
  const [savingAuto, setSavingAuto] = useState(false);
  const [savingParticipation, setSavingParticipation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CertStatusPayload | null>(null);

  const authHeaders = useCallback(() => {
    const token = getToken();
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    };
  }, []);

  const loadStatus = useCallback(
    async (eventIdOverride?: string) => {
      if (!apiUrl) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const eid = eventIdOverride ?? selectedEventId;
        const qs = eid ? "?eventId=" + encodeURIComponent(eid) : "";
        const res = await fetch(apiUrl + "/admin/certificates/status" + qs, {
          headers: authHeaders(),
        });
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          throw new Error(json?.error || "Impossible de charger les attestations.");
        }
        const payload: CertStatusPayload = json.data;
        setData(payload);
        if (!eid && payload.event?.id) {
          setSelectedEventId(payload.event.id);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur de chargement.");
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, authHeaders, selectedEventId]
  );

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const currentList = useMemo(() => {
    if (!data) return [];
    const base = certType === "volunteer" ? data.volunteers : data.participants;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.roleLabel || "").toLowerCase().includes(q) ||
        (r.verificationCode || "").toLowerCase().includes(q)
    );
  }, [data, certType, search]);

  const allOfType = useMemo(() => {
    if (!data) return [];
    return certType === "volunteer" ? data.volunteers : data.participants;
  }, [data, certType]);

  const participationDisabled = Boolean(data?.event) && data?.event?.certificatesEnabled === false;
  const participantActionsBlocked = participationDisabled && certType === "participant";

  const handleEnableParticipation = async () => {
    if (readOnly || !data?.event || savingParticipation) return;
    setSavingParticipation(true);
    try {
      const eventId = data.event.id;
      const res = await fetch(apiUrl + "/admin/certificates/settings", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ eventId, certificatesEnabled: true }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Impossible d'activer les attestations de participation.");
      }
      onEventCertificatesChanged?.(eventId, true);
      onNotify?.("Attestations de participation activées pour « " + data.event.title + " ».");
      await loadStatus(eventId);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : "Erreur lors de l'activation.");
    } finally {
      setSavingParticipation(false);
    }
  };

  const sentCount = useMemo(() => allOfType.filter((r) => r.sent).length, [allOfType]);
  const pendingCount = useMemo(() => allOfType.filter((r) => !r.sent).length, [allOfType]);

  const buildPreviewUrl = (opts?: {
    recipientId?: string;
    recipientName?: string;
    role?: string;
    code?: string | null;
    download?: boolean;
  }) => {
    const params = new URLSearchParams();
    params.set("type", certType);
    if (data?.event?.id) params.set("eventId", data.event.id);
    if (opts?.recipientId) params.set("recipientId", opts.recipientId);
    if (opts?.recipientName) params.set("recipientName", opts.recipientName);
    if (opts?.role) params.set("role", opts.role);
    if (opts?.code) params.set("code", opts.code);
    if (opts?.download) params.set("download", "1");
    const token = getToken();
    if (token) params.set("token", token);
    return apiUrl + "/certificates/preview?" + params.toString();
  };

  const handleToggleAutoJ3 = async () => {
    if (readOnly || !data || savingAuto) return;
    const next = !data.autoCertificatesJ3;
    setSavingAuto(true);
    try {
      const res = await fetch(apiUrl + "/admin/certificates/settings", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ autoCertificatesJ3: next }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Échec de la mise à jour.");
      }
      setData((prev) => (prev ? { ...prev, autoCertificatesJ3: next } : prev));
      onNotify?.(
        next
          ? "Envoi automatique J+3 aux bénévoles activé."
          : "Envoi automatique J+3 aux bénévoles désactivé."
      );
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : "Erreur lors de la sauvegarde.");
    } finally {
      setSavingAuto(false);
    }
  };

  const handleSendSingle = async (person: CertRecipient) => {
    if (readOnly || !data?.event) return;
    const ok = await confirmAction({
      title: person.sent ? "Renvoyer l'attestation PDF ?" : "Envoyer l'attestation PDF ?",
      text:
        person.fullName +
        " (" +
        person.email +
        ") recevra son " +
        (certType === "volunteer" ? "attestation de bénévolat" : "attestation de participation") +
        " en pièce jointe PDF pour « " +
        data.event.title +
        " ».",
      confirmText: person.sent ? "Renvoyer par email" : "Envoyer par email",
      icon: "question",
    });
    if (!ok) return;

    setSendingId(person.recipientId);
    try {
      const res = await fetch(apiUrl + "/admin/certificates/send", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          eventId: data.event.id,
          type: certType,
          recipientIds: [person.recipientId],
          force: person.sent,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Échec de l'envoi.");
      }
      const s = json.data;
      if (s.sent > 0) {
        onNotify?.("Attestation PDF envoyée à " + person.fullName + ".");
      } else if (s.failed > 0) {
        onNotify?.("Échec d'envoi SMTP pour " + person.email + ".");
      } else {
        onNotify?.("Attestation déjà envoyée à " + person.fullName + ".");
      }
      await loadStatus(data.event.id);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : "Erreur lors de l'envoi.");
    } finally {
      setSendingId(null);
    }
  };

  const handleBulkSendPending = async () => {
    if (readOnly || !data?.event || pendingCount === 0) return;
    const labelType = certType === "volunteer" ? "bénévole(s)" : "participant(s)";
    const ok = await confirmAction({
      title: "Envoyer " + pendingCount + " attestation(s) en attente ?",
      text:
        "Chaque " +
        labelType +
        " en attente pour « " +
        data.event.title +
        " » recevra son attestation PDF A4 personnalisée par email. Les personnes déjà notifiées seront automatiquement ignorées (zéro doublon).",
      confirmText: "Envoyer (" + pendingCount + ")",
      icon: "question",
    });
    if (!ok) return;

    setBulkSending(true);
    try {
      const res = await fetch(apiUrl + "/admin/certificates/send", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          eventId: data.event.id,
          type: certType,
          force: false,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Échec de l'envoi groupé.");
      }
      const { sent, skipped, failed } = json.data;
      onNotify?.(
        "Envoi terminé : " +
          sent +
          " envoyée(s), " +
          skipped +
          " déjà reçue(s), " +
          failed +
          " échec(s)."
      );
      await loadStatus(data.event.id);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : "Erreur lors de l'envoi groupé.");
    } finally {
      setBulkSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <Award className="h-3.5 w-3.5" />
              Générateur PDF A4 Paysage · Charte GDG Lomé
            </div>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[#111827]">
              Attestations de Participation &amp; de Bénévolat
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              Nom, rôle, événement et bandeau Sponsors auto-ajusté générés 100% dynamiquement depuis la base.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {data?.event && (
              <a
                href={buildPreviewUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:bg-[#F9FAFB]"
              >
                <Eye className="h-4 w-4 text-[#4285F4]" />
                Aperçu PDF
              </a>
            )}
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-sm font-medium text-[#374151] transition hover:bg-[#F9FAFB] disabled:opacity-50"
            >
              <RefreshCw className={"h-4 w-4 " + (loading ? "animate-spin" : "")} />
              Actualiser
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#F3F4F6] pt-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label
              htmlFor="cert-event-select"
              className="block text-xs font-semibold uppercase tracking-wide text-[#6B7280]"
            >
              Événement / Édition
            </label>
            <select
              id="cert-event-select"
              value={selectedEventId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedEventId(nextId);
                void loadStatus(nextId);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm font-medium text-[#111827] outline-none transition focus:border-[#4285F4] focus:bg-white"
            >
              {(data?.events ?? []).map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} — {formatDateFr(ev.eventDate)}
                </option>
              ))}
              {(!data?.events || data.events.length === 0) && (
                <option value="">Aucun événement disponible</option>
              )}
            </select>
          </div>

          <div className="lg:col-span-6">
            <div className="flex h-full items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#34A853]" />
                  <span>Envoi automatique J+3 aux bénévoles</span>
                </div>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  3 jours après la fin d&apos;un événement, les bénévoles acceptés reçoivent automatiquement leur PDF (zéro doublon).
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(data?.autoCertificatesJ3)}
                disabled={readOnly || savingAuto || !data}
                onClick={() => void handleToggleAutoJ3()}
                className={
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 " +
                  (data?.autoCertificatesJ3 ? "bg-[#34A853]" : "bg-[#D1D5DB]")
                }
              >
                <span
                  className={
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 " +
                    (data?.autoCertificatesJ3 ? "translate-x-5" : "translate-x-0")
                  }
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {participationDisabled && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280]">
              <Award className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <span className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-xs font-semibold text-[#374151]">
                Attestations de participation désactivées pour cet événement
              </span>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
                Les attestations de participation ne peuvent être ni générées ni envoyées tant que l&apos;option est désactivée dans la fiche événement. Les attestations de bénévolat restent disponibles.
              </p>
            </div>
          </div>
          {!readOnly && (
            <button
              type="button"
              disabled={savingParticipation}
              onClick={() => void handleEnableParticipation()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#4285F4] bg-white px-4 py-2 text-sm font-semibold text-[#1A56DB] transition hover:bg-[#EFF6FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingParticipation ? "Activation..." : "Activer les attestations de participation"}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">Éligibles</p>
          <p className="mt-1.5 text-2xl font-bold text-[#111827]">{allOfType.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">Envoyées</p>
          <p className="mt-1.5 text-2xl font-bold text-[#15803D]">{sentCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">En attente</p>
          <p className="mt-1.5 text-2xl font-bold text-[#1D4ED8]">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">Logos sponsors inclus</p>
          <p className="mt-1.5 text-2xl font-bold text-[#111827]">{data?.sponsorsCount ?? 0}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] p-1">
            <button
              type="button"
              onClick={() => setCertType("volunteer")}
              className={
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm " +
                (certType === "volunteer"
                  ? "bg-white text-[#111827] shadow-xs"
                  : "text-[#6B7280] hover:text-[#111827]")
              }
            >
              <Users className="h-4 w-4 text-[#34A853]" />
              Bénévoles
              <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-xs text-[#15803D]">
                {data?.volunteers.length ?? 0}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCertType("participant")}
              className={
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm " +
                (certType === "participant"
                  ? "bg-white text-[#111827] shadow-xs"
                  : "text-[#6B7280] hover:text-[#111827]")
              }
            >
              <Award className="h-4 w-4 text-[#4285F4]" />
              Participants
              <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-xs text-[#1D4ED8]">
                {data?.participants.length ?? 0}
              </span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher nom, email, code..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] py-2 pl-9 pr-3 text-sm text-[#111827] outline-none transition focus:border-[#4285F4] focus:bg-white sm:w-64"
              />
            </div>

            {!readOnly && (
              <button
                type="button"
                disabled={bulkSending || pendingCount === 0 || participantActionsBlocked}
                title={participantActionsBlocked ? "Attestations de participation désactivées pour cet événement" : undefined}
                onClick={() => void handleBulkSendPending()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4285F4] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#3367D6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {bulkSending
                  ? "Envoi en cours..."
                  : "Envoyer toutes les attestations en attente (" + pendingCount + ")"}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="m-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                <th className="px-5 py-3">Titulaire</th>
                <th className="px-5 py-3">
                  {certType === "volunteer" ? "Rôle / Pôle" : "Organisation"}
                </th>
                <th className="px-5 py-3">Statut &amp; Code</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {loading && (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-sm text-[#6B7280]">
                    Chargement des attestations...
                  </td>
                </tr>
              )}
              {!loading && currentList.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-sm text-[#6B7280]">
                    Aucun {certType === "volunteer" ? "bénévole accepté" : "participant approuvé"} trouvé pour cet événement.
                  </td>
                </tr>
              )}
              {!loading &&
                currentList.map((person) => (
                  <tr
                    key={person.recipientType + "-" + person.recipientId + "-" + person.email}
                    className="transition hover:bg-[#F9FAFB]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#111827]">{person.fullName}</div>
                      <div className="text-xs text-[#6B7280]">{person.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-[#374151]">
                      {person.roleLabel ? (
                        <span className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#374151]">
                          {person.roleLabel}
                        </span>
                      ) : (
                        <span className="text-xs text-[#9CA3AF]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {person.sent ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {person.triggerMode === "auto_j3"
                              ? "Envoyée (auto J+3)"
                              : "Envoyée (manuel)"}
                          </span>
                          {person.verificationCode && (
                            <div className="flex items-center gap-1 font-mono text-[11px] text-[#6B7280]">
                              <ShieldCheck className="h-3 w-3 text-[#4285F4]" />
                              {person.verificationCode}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-xs font-medium text-[#6B7280]">
                          <Clock className="h-3.5 w-3.5" />
                          En attente
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {participantActionsBlocked ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#6B7280]">
                          Participation désactivée
                        </span>
                      ) : (
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={buildPreviewUrl({
                            recipientId: person.recipientId,
                            recipientName: person.fullName,
                            role: person.roleLabel,
                            code: person.verificationCode,
                            download: true,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] transition hover:bg-[#F9FAFB]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Télécharger PDF
                        </a>
                        {!readOnly && (
                          <button
                            type="button"
                            disabled={sendingId === person.recipientId}
                            onClick={() => void handleSendSingle(person)}
                            className={
                              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 " +
                              (person.sent
                                ? "border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]"
                                : "bg-[#111827] text-white hover:bg-[#1F2937]")
                            }
                          >
                            <Mail className="h-3.5 w-3.5" />
                            {sendingId === person.recipientId
                              ? "Envoi..."
                              : person.sent
                              ? "Renvoyer"
                              : "Envoyer par email"}
                          </button>
                        )}
                      </div>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
