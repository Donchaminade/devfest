"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  Mail,
  QrCode,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import type { AdminEvent } from "@/lib/admin-store";

interface CheckinDayEntry {
  checkedInAt: string;
  by: string;
  welcomeEmailSent?: boolean;
}

interface CheckinParticipant {
  id: string;
  ticketCode: string;
  fullName: string;
  email: string;
  phone?: string;
  organization?: string;
  registeredAt?: string;
  checkins: Record<string, CheckinDayEntry>;
}

interface CheckinEventMeta {
  id: string;
  slug: string;
  title: string;
  date: string;
  endDate?: string | null;
  venue: string;
  daysCount: number;
  maxCapacity: number | null;
  registeredCount: number;
  remainingSpots: number | null;
  waitlistCount: number;
}

interface CheckinDayStat {
  dayNumber: number;
  checkedInCount: number;
}

interface CheckinManagerProps {
  apiUrl: string;
  events: AdminEvent[];
  authHeaders: () => Record<string, string>;
  onToast?: (msg: string) => void;
}

function formatTimeUtc(isoOrMysql?: string | null): string {
  if (!isoOrMysql) return "";
  const m = String(isoOrMysql).match(/(\d{2}:\d{2})/);
  return m ? m[1] + " UTC" : "";
}

export function CheckinManager({
  apiUrl,
  events,
  authHeaders,
  onToast,
}: CheckinManagerProps) {
  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      if (a.status !== b.status) return a.status === "upcoming" ? -1 : 1;
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
  }, [events]);

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => sortedEvents[0]?.id || ""
  );
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eventMeta, setEventMeta] = useState<CheckinEventMeta | null>(null);
  const [dayStats, setDayStats] = useState<CheckinDayStat[]>([]);
  const [participants, setParticipants] = useState<CheckinParticipant[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [localToast, setLocalToast] = useState<string | null>(null);

  // QR Scanner Modal state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanDay, setScanDay] = useState(1);
  const [manualCode, setManualCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string>("");

  const notify = useCallback(
    (msg: string) => {
      setLocalToast(msg);
      onToast?.(msg);
      window.setTimeout(() => {
        setLocalToast((curr) => (curr === msg ? null : curr));
      }, 4500);
    },
    [onToast]
  );

  useEffect(() => {
    if (sortedEvents.length === 0) return;
    const stillExists = sortedEvents.some((ev) => ev.id === selectedEventId);
    if (!selectedEventId || !stillExists) {
      setSelectedEventId(sortedEvents[0].id);
    }
  }, [selectedEventId, sortedEvents]);

  const loadCheckinList = useCallback(
    async (evtId: string, query = "") => {
      if (!apiUrl || !evtId) return;
      setLoading(true);
      setError(null);
      try {
        const qs = query.trim() ? "?q=" + encodeURIComponent(query.trim()) : "";
        const res = await fetch(
          apiUrl + "/admin/events/" + encodeURIComponent(evtId) + "/checkin-list" + qs,
          { headers: authHeaders() }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.error || json?.message || "Impossible de charger la liste check-in.");
        }
        const d = json?.data || {};
        setEventMeta(d.event || null);
        setDayStats(Array.isArray(d.dayStats) ? d.dayStats : []);
        setParticipants(Array.isArray(d.participants) ? d.participants : []);
        if (d.event?.daysCount && scanDay > d.event.daysCount) {
          setScanDay(1);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erreur de chargement.");
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, authHeaders, scanDay]
  );

  useEffect(() => {
    if (!selectedEventId) return;
    const t = window.setTimeout(() => {
      loadCheckinList(selectedEventId, search);
    }, 180);
    return () => window.clearTimeout(t);
  }, [selectedEventId, search, loadCheckinList]);

  const performCheckin = useCallback(
    async (payload: {
      registrationId?: string;
      ticketCode?: string;
      dayNumber: number;
      checked: boolean;
    }): Promise<{ ok: boolean; message: string }> => {
      if (!apiUrl || !selectedEventId) {
        return { ok: false, message: "API non configurée." };
      }
      const key = String(payload.registrationId || payload.ticketCode || "") + "-" + String(payload.dayNumber);
      setBusyKey(key);
      try {
        const res = await fetch(
          apiUrl + "/admin/events/" + encodeURIComponent(selectedEventId) + "/checkin",
          {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(payload),
          }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = json?.error || json?.message || "Échec du check-in.";
          notify(msg);
          return { ok: false, message: msg };
        }
        const d = json?.data || {};
        const pName = d.participant?.fullName || "Participant";
        let msg = "";
        if (d.checked) {
          msg = d.welcomeEmailSent
            ? "Check-in Jour " + d.dayNumber + " enregistré (" + pName + ") · Email de bienvenue envoyé"
            : "Check-in Jour " + d.dayNumber + " enregistré (" + pName + ")";
        } else {
          msg = "Check-in Jour " + d.dayNumber + " annulé (" + pName + ")";
        }
        notify(msg);
        await loadCheckinList(selectedEventId, search);
        return { ok: true, message: msg };
      } catch {
        const msg = "Erreur réseau pendant le check-in.";
        notify(msg);
        return { ok: false, message: msg };
      } finally {
        setBusyKey(null);
      }
    },
    [apiUrl, selectedEventId, authHeaders, notify, loadCheckinList, search]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      setScanFeedback(null);
      setCameraError(null);
      lastScannedRef.current = "";
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Caméra indisponible sur ce navigateur. Utilisez la saisie manuelle ci-dessous.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
        setCameraError(null);

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!DetectorCtor) {
          setCameraError(
            "Caméra active, mais ce navigateur ne supporte pas la détection QR native. Saisissez le code ci-dessous."
          );
          return;
        }

        const detector = new DetectorCtor({ formats: ["qr_code"] });
        const tick = async () => {
          if (cancelled || !videoRef.current || videoRef.current.readyState < 2) {
            rafRef.current = window.requestAnimationFrame(tick);
            return;
          }
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes[0]?.rawValue?.trim();
            if (raw && raw !== lastScannedRef.current) {
              lastScannedRef.current = raw;
              setManualCode(raw);
              const out = await performCheckin({
                ticketCode: raw,
                dayNumber: scanDay,
                checked: true,
              });
              setScanFeedback({
                type: out.ok ? "success" : "error",
                text: out.message,
              });
              window.setTimeout(() => {
                lastScannedRef.current = "";
              }, 2500);
            }
          } catch {
            // ignore transient frame errors
          }
          if (!cancelled) {
            rafRef.current = window.requestAnimationFrame(tick);
          }
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        setCameraError("Accès caméra refusé ou indisponible. Saisissez le code ticket ci-dessous.");
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [scannerOpen, scanDay, performCheckin, stopCamera]);

  const handleManualScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    const out = await performCheckin({
      ticketCode: code,
      dayNumber: scanDay,
      checked: true,
    });
    setScanFeedback({
      type: out.ok ? "success" : "error",
      text: out.message,
    });
    if (out.ok) {
      setManualCode("");
    }
  };

  const daysCount = Math.max(1, eventMeta?.daysCount ?? 1);
  const daysArray = useMemo(
    () => Array.from({ length: daysCount }, (_, i) => i + 1),
    [daysCount]
  );

  return (
    <div className="space-y-6">
      {/* Header & Event Selector */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1967D2]">
              <QrCode className="h-4 w-4" />
              Accueil &amp; Pointage Multi-jours
            </div>
            <h2 className="mt-1 text-xl font-bold text-[#111827]">
              Participants &amp; Check-in
            </h2>
            <p className="mt-0.5 text-xs text-[#5F6368]">
              Pointez les arrivées par journée : un email de bienvenue personnalisé part automatiquement à chaque participant (sans doublon).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Sélectionner un événement"
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="min-w-[220px] max-w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#4285F4]"
            >
              {sortedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.date})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              disabled={!selectedEventId}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2b6ee0] disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              Scanner QR (caméra)
            </button>

            <button
              type="button"
              onClick={() => loadCheckinList(selectedEventId, search)}
              disabled={loading || !selectedEventId}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2.5 text-xs font-semibold text-[#374151] hover:bg-[#F8FAFC] disabled:opacity-50"
              title="Actualiser"
            >
              <RefreshCw className={"h-3.5 w-3.5" + (loading ? " animate-spin" : "")} />
              Actualiser
            </button>
          </div>
        </div>

        {/* Live Counters */}
        {eventMeta && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Inscrits / Capacité
                </span>
                <Users className="h-4 w-4 text-[#4285F4]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#111827]">
                {eventMeta.registeredCount}
                <span className="text-sm font-semibold text-[#6B7280]">
                  {" "}
                  / {eventMeta.maxCapacity !== null ? eventMeta.maxCapacity : "Illimité"}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[#5F6368]">
                {eventMeta.maxCapacity !== null
                  ? eventMeta.remainingSpots === 0
                    ? "Complet — Places terminées"
                    : String(eventMeta.remainingSpots) + " places restantes"
                  : "Durée : " + String(daysCount) + (daysCount > 1 ? " jours" : " jour")}
                {eventMeta.waitlistCount > 0 ? " · " + String(eventMeta.waitlistCount) + " en attente" : ""}
              </p>
            </div>

            {dayStats.map((ds) => {
              const total = Math.max(1, eventMeta.registeredCount);
              const pct = Math.min(100, Math.round((ds.checkedInCount / total) * 100));
              return (
                <div
                  key={ds.dayNumber}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Check-in Jour {ds.dayNumber}
                    </span>
                    <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-bold text-[#137333]">
                      {pct}%
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[#111827]">
                    {ds.checkedInCount}
                    <span className="text-sm font-semibold text-[#6B7280]">
                      {" "}
                      / {eventMeta.registeredCount}
                    </span>
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                    <div
                      className="h-full rounded-full bg-[#34A853] transition-all"
                      style={{ width: String(pct) + "%" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Toast */}
      {localToast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-4 py-3 text-xs font-semibold text-[#137333]"
        >
          <Mail className="h-4 w-4 shrink-0" />
          <span>{localToast}</span>
        </div>
      )}

      {/* Search + Table */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, email ou code ticket (GDG-EVT-...)..."
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#111827] outline-none focus:border-[#4285F4]"
            />
          </div>
          <div className="text-xs font-semibold text-[#5F6368]">
            {participants.length} participant{participants.length > 1 ? "s" : ""} affiché
            {participants.length > 1 ? "s" : ""}
          </div>
        </div>

        {error && (
          <div className="m-4 rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-4 py-3 text-xs font-semibold text-[#C5221F]">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3 whitespace-nowrap">Code Ticket</th>
                {daysArray.map((day) => (
                  <th key={day} className="px-4 py-3 text-center whitespace-nowrap">
                    Jour {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F5]">
              {loading && participants.length === 0 ? (
                <tr>
                  <td
                    colSpan={2 + daysArray.length}
                    className="px-4 py-10 text-center text-xs text-[#6B7280]"
                  >
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#4285F4]" />
                    Chargement de la liste des participants...
                  </td>
                </tr>
              ) : participants.length === 0 ? (
                <tr>
                  <td
                    colSpan={2 + daysArray.length}
                    className="px-4 py-10 text-center text-xs text-[#6B7280]"
                  >
                    Aucun participant inscrit trouvé pour cet événement.
                  </td>
                </tr>
              ) : (
                participants.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#111827]">{p.fullName}</p>
                      <p className="text-[11px] text-[#5F6368]">{p.email}</p>
                      {p.organization && (
                        <p className="text-[10px] text-[#9CA3AF]">{p.organization}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 font-mono text-[11px] font-bold text-[#1E293B]">
                          {p.ticketCode}
                        </span>
                        {apiUrl && (
                          <a
                            href={apiUrl + "/tickets/" + encodeURIComponent(p.ticketCode) + "/pdf"}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Ouvrir le ticket PDF"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#4285F4] hover:bg-[#E8F0FE]"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    {daysArray.map((day) => {
                      const entry = p.checkins?.[String(day)];
                      const isChecked = Boolean(entry?.checkedInAt);
                      const isBusy = busyKey === p.id + "-" + String(day);
                      return (
                        <td key={day} className="px-4 py-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              performCheckin({
                                registrationId: p.id,
                                dayNumber: day,
                                checked: !isChecked,
                              })
                            }
                            className={
                              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-50 " +
                              (isChecked
                                ? "border-[#34A853]/30 bg-[#E6F4EA] text-[#137333] hover:bg-[#d7eedd]"
                                : "border-[#DFE4ED] bg-white text-[#4B5563] hover:border-[#4285F4] hover:text-[#1967D2]")
                            }
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : isChecked ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                            {isChecked ? "Présent" : "Pointer J" + String(day)}
                          </button>
                          {isChecked && (
                            <p className="mt-1 text-[10px] text-[#6B7280]">
                              {formatTimeUtc(entry.checkedInAt)}
                              {entry.by ? " · " + entry.by : ""}
                            </p>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Scanner Modal */}
      {scannerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Scanner QR Code"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DFE4ED] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-[#4285F4]" />
                <h3 className="text-base font-bold text-[#111827]">
                  Scanner un ticket QR
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {daysCount > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#4B5563]">Journée :</span>
                <div className="flex flex-wrap gap-1.5">
                  {daysArray.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setScanDay(d)}
                      className={
                        "rounded-full px-3 py-1 text-xs font-bold transition-colors " +
                        (scanDay === d
                          ? "bg-[#4285F4] text-white"
                          : "border border-[#DFE4ED] bg-[#F8FAFC] text-[#4B5563]")
                      }
                    >
                      Jour {d}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#111827]">
              <video
                ref={videoRef}
                muted
                playsInline
                className={"h-full w-full object-cover " + (cameraActive ? "opacity-100" : "opacity-30")}
              />
              {cameraActive && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-44 w-44 rounded-2xl border-2 border-white/90" />
                </div>
              )}
              {!cameraActive && (
                <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-white/80">
                  {cameraError || "Initialisation de la caméra..."}
                </div>
              )}
            </div>

            {cameraActive && cameraError && (
              <p className="text-[11px] text-[#B06000] bg-[#FEF7E0] border border-[#F9AB00]/30 rounded-xl px-3 py-2">
                {cameraError}
              </p>
            )}

            {scanFeedback && (
              <div
                className={
                  "rounded-xl border px-3.5 py-2.5 text-xs font-semibold " +
                  (scanFeedback.type === "success"
                    ? "border-[#34A853]/30 bg-[#E6F4EA] text-[#137333]"
                    : "border-[#EA4335]/30 bg-[#FCE8E6] text-[#C5221F]")
                }
              >
                {scanFeedback.text}
              </div>
            )}

            <form onSubmit={handleManualScanSubmit} className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                Ou saisir le code ticket manuellement
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="GDG-EVT-XXXXXX"
                  className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 font-mono text-xs uppercase text-[#111827] outline-none focus:border-[#4285F4]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#111827] px-4 py-2 text-xs font-bold text-white hover:bg-[#1f2937]"
                >
                  Valider
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
