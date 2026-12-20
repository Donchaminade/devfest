"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Mic,
  MousePointerClick,
  ChevronRight,
  Play,
  Plus,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  API_URL,
  AdminCallApplication,
  AdminCallConfig,
  AdminCallType,
  AdminDataBundle,
  AdminEvent,
  AdminSpeaker,
  DEFAULT_SPONSOR_DECK_URL,
  DEFAULT_SPONSOR_TIERS,
  DEFAULT_VOLUNTEER_CELLULES,
  DEFAULT_VOLUNTEER_ROLES,
  DecisionTemplates,
  INITIAL_ADMIN_DATA,
  MailerLiteConfig,
  loadLocalAdminData,
  saveLocalAdminData,
} from "@/lib/admin-store";
import { DataTableShell } from "@/components/DataTableShell";
import { SpeakersManager } from "@/components/SpeakersManager";
import { CallsManager } from "@/components/CallsManager";
import { NewsletterChat } from "@/components/NewsletterChat";
import { OnOffRadio, StatusBadge } from "@/components/OnOffRadio";

type SectionTab =
  | "overview"
  | "ctas"
  | "events"
  | "speakers"
  | "gallery"
  | "volunteers"
  | "goodies"
  | "calls"
  | "newsletter"
  | "archives"
  | "automations";

const NAV_GROUPS: {
  title: string;
  items: { id: SectionTab; label: string; icon: React.ElementType; badge?: boolean }[];
}[] = [
  {
    title: "PILOTAGE",
    items: [
      { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
      { id: "ctas", label: "Boutons CTA & Liens", icon: MousePointerClick },
    ],
  },
  {
    title: "CONTENU & COMMUNAUTÉ",
    items: [
      { id: "events", label: "Événements & Agenda", icon: Calendar },
      { id: "speakers", label: "Speakers", icon: Mic },
      { id: "gallery", label: "Galerie Photos", icon: ImageIcon },
      { id: "volunteers", label: "Bénévoles", icon: Users },
      { id: "goodies", label: "Boutique Goodies", icon: ShoppingBag },
      { id: "archives", label: "Archives DevFest", icon: Archive },
    ],
  },
  {
    title: "RECRUTEMENT & DIFFUSION",
    items: [
      { id: "calls", label: "Calls & Candidatures", icon: Megaphone, badge: true },
      { id: "newsletter", label: "Newsletter (MailerLite)", icon: Mail },
    ],
  },
  {
    title: "CONTRÔLE",
    items: [
      { id: "automations", label: "Automatisations & J-", icon: Bell },
    ],
  },
];

const TAB_LABELS: Record<SectionTab, string> = {
  overview: "Vue d'ensemble",
  ctas: "Boutons CTA & Inscriptions",
  events: "Événements & Agenda",
  speakers: "Speakers par événement",
  gallery: "Galerie Photos",
  volunteers: "Bénévoles & Équipe",
  goodies: "Boutique Goodies",
  calls: "Calls & Candidatures",
  newsletter: "Newsletter · MailerLite",
  archives: "Archives DevFest",
  automations: "Automatisations & J-",
};

const PAGE_SIZE = 6;

const LOCAL_DATA_STORAGE_KEY = "gdg-lome-admin-data-v2";
const SYNC_META_STORAGE_KEY = "gdg-lome-admin-sync-meta-v1";

interface PendingDecisionMeta {
  status: "accepted" | "rejected";
  decidedAt: string;
}

interface AdminSyncMeta {
  initialized: boolean;
  settingsDirty: boolean;
  dirtyCallTypes: AdminCallType[];
  dirtyDecisions: Record<string, PendingDecisionMeta>;
}

const EMPTY_SYNC_META: AdminSyncMeta = {
  initialized: false,
  settingsDirty: false,
  dirtyCallTypes: [],
  dirtyDecisions: {},
};

function loadSyncMeta(): AdminSyncMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SYNC_META_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      initialized: Boolean(parsed?.initialized),
      settingsDirty: Boolean(parsed?.settingsDirty),
      dirtyCallTypes: Array.isArray(parsed?.dirtyCallTypes) ? parsed.dirtyCallTypes : [],
      dirtyDecisions:
        parsed?.dirtyDecisions && typeof parsed.dirtyDecisions === "object"
          ? parsed.dirtyDecisions
          : {},
    };
  } catch {
    return null;
  }
}

function saveSyncMeta(meta: AdminSyncMeta) {
  if (typeof window !== "undefined") {
    localStorage.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  }
}

function nonEmptyString(remote: unknown, fallback: string | undefined): string | undefined {
  return typeof remote === "string" && remote.trim() !== "" ? remote : fallback;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<SectionTab>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [data, setData] = useState<AdminDataBundle>(INITIAL_ADMIN_DATA);
  const [toast, setToast] = useState("");

  // Events form & table state
  const [editingEvtId, setEditingEvtId] = useState<string | null>(null);
  const [evtForm, setEvtForm] = useState({
    title: "",
    subtitle: "",
    category: "Meetup",
    date: "2027-06-15",
    startTime: "09:00",
    endTime: "15:00",
    venue: "Lomé, Togo",
    address: "",
    capacity: "150",
    status: "upcoming" as "upcoming" | "past",
    registrationMode: "internal" as "external" | "internal",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    image: "",
    featured: true,
  });
  const [evtSearch, setEvtSearch] = useState("");
  const [evtStatusFilter, setEvtStatusFilter] = useState("all");
  const [evtPage, setEvtPage] = useState(1);
  const [viewRegsEvtId, setViewRegsEvtId] = useState<string | null>(null);

  // Gallery form & table state
  const [newPhoto, setNewPhoto] = useState({ src: "", caption: "", edition: "DevFest 2026" });
  const [galSearch, setGalSearch] = useState("");
  const [galEditionFilter, setGalEditionFilter] = useState("all");
  const [galPage, setGalPage] = useState(1);

  // Volunteers form & table state
  const [editingVolId, setEditingVolId] = useState<string | null>(null);
  const [volForm, setVolForm] = useState({
    name: "",
    role: "Bénévole GDG Lomé",
    cellule: "Logistique",
    editions: "DevFest 2026",
    bio: "",
    contribution: "",
    photo: "",
    roles: [] as string[],
    cellules: [] as string[],
    eventIds: [] as string[],
  });
  const [newRoleName, setNewRoleName] = useState("");
  const [newCelluleName, setNewCelluleName] = useState("");
  const [volSearch, setVolSearch] = useState("");
  const [volCelluleFilter, setVolCelluleFilter] = useState("all");
  const [volPage, setVolPage] = useState(1);

  // Goodies form & table state
  const [newGoodie, setNewGoodie] = useState({
    name: "",
    category: "Textile",
    priceLabel: "5 000 F CFA",
    promoPriceLabel: "",
    onPromo: false,
    image: "",
    status: "Disponible" as "Disponible" | "Précommande" | "Épuisé",
  });
  const [goodieSearch, setGoodieSearch] = useState("");
  const [goodieCatFilter, setGoodieCatFilter] = useState("all");
  const [goodiePage, setGoodiePage] = useState(1);

  const [apiSyncStatus, setApiSyncStatus] = useState<"idle" | "syncing" | "connected" | "error">(
    API_URL ? "syncing" : "idle"
  );

  const syncMetaRef = useRef<AdminSyncMeta>({ ...EMPTY_SYNC_META });
  const settingsVersionRef = useRef(0);
  const settingsInFlightRef = useRef(false);
  const settingsPendingRef = useRef<{
    snapshot: AdminDataBundle["settings"];
    version: number;
    successMsg?: string;
  } | null>(null);

  const callVersionRef = useRef<Map<AdminCallType, number>>(new Map());
  const callInFlightRef = useRef<Set<AdminCallType>>(new Set());
  const callPendingRef = useRef<
    Map<
      AdminCallType,
      {
        snapshot: AdminCallConfig;
        version: number;
        successMsg?: string;
      }
    >
  >(new Map());

  const appDecisionVersionRef = useRef<Map<string, number>>(new Map());

  const markSettingsDirty = (dirty: boolean) => {
    syncMetaRef.current = { ...syncMetaRef.current, settingsDirty: dirty };
    saveSyncMeta(syncMetaRef.current);
  };

  const markCallDirty = (type: AdminCallType, dirty: boolean) => {
    const current = new Set(syncMetaRef.current.dirtyCallTypes);
    if (dirty) current.add(type);
    else current.delete(type);
    syncMetaRef.current = {
      ...syncMetaRef.current,
      dirtyCallTypes: Array.from(current),
    };
    saveSyncMeta(syncMetaRef.current);
  };

  const markDecisionDirty = (appId: string, pending: PendingDecisionMeta) => {
    syncMetaRef.current = {
      ...syncMetaRef.current,
      dirtyDecisions: {
        ...syncMetaRef.current.dirtyDecisions,
        [appId]: pending,
      },
    };
    saveSyncMeta(syncMetaRef.current);
  };

  const clearDecisionDirty = (appId: string) => {
    if (!(appId in syncMetaRef.current.dirtyDecisions)) return;
    const nextDecisions = { ...syncMetaRef.current.dirtyDecisions };
    delete nextDecisions[appId];
    syncMetaRef.current = {
      ...syncMetaRef.current,
      dirtyDecisions: nextDecisions,
    };
    saveSyncMeta(syncMetaRef.current);
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const authHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    };
  };

  const syncSettingsToApi = async (
    nextSettings: AdminDataBundle["settings"],
    successMsg?: string
  ): Promise<boolean> => {
    if (!API_URL) {
      if (successMsg) notify(successMsg);
      return true;
    }
    const nextVersion = ++settingsVersionRef.current;
    markSettingsDirty(true);
    settingsPendingRef.current = {
      snapshot: nextSettings,
      version: nextVersion,
      successMsg,
    };
    if (settingsInFlightRef.current) {
      return true;
    }
    settingsInFlightRef.current = true;
    setApiSyncStatus("syncing");
    let lastOk = true;
    try {
      while (settingsPendingRef.current) {
        const job = settingsPendingRef.current;
        settingsPendingRef.current = null;
        try {
          const res = await fetch(API_URL + "/settings", {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify(job.snapshot),
          });
          if (res.status === 401) {
            localStorage.removeItem("gdg-admin-token");
            router.replace("/");
            return false;
          }
          lastOk = res.ok;
          if (res.ok) {
            if (settingsVersionRef.current === job.version) {
              markSettingsDirty(false);
              setApiSyncStatus("connected");
              if (job.successMsg) notify(job.successMsg);
            }
          } else {
            markSettingsDirty(true);
            if (settingsVersionRef.current === job.version) {
              setApiSyncStatus("error");
              notify("Enregistré localement uniquement : échec de synchronisation avec l'API.");
            }
          }
        } catch {
          lastOk = false;
          markSettingsDirty(true);
          if (settingsVersionRef.current === job.version) {
            setApiSyncStatus("error");
            notify("Enregistré localement uniquement : échec de synchronisation avec l'API.");
          }
        }
      }
    } finally {
      settingsInFlightRef.current = false;
    }
    return lastOk;
  };

  const syncCallToApi = async (
    updatedCall: AdminCallConfig,
    successMsg?: string
  ): Promise<boolean> => {
    if (!API_URL) {
      if (successMsg) notify(successMsg);
      return true;
    }
    const type = updatedCall.type;
    const nextVersion = (callVersionRef.current.get(type) ?? 0) + 1;
    callVersionRef.current.set(type, nextVersion);
    markCallDirty(type, true);
    callPendingRef.current.set(type, {
      snapshot: updatedCall,
      version: nextVersion,
      successMsg,
    });
    if (callInFlightRef.current.has(type)) {
      return true;
    }
    callInFlightRef.current.add(type);
    setApiSyncStatus("syncing");
    let lastOk = true;
    try {
      while (callPendingRef.current.has(type)) {
        const job = callPendingRef.current.get(type)!;
        callPendingRef.current.delete(type);
        try {
          const res = await fetch(API_URL + "/admin/calls/" + encodeURIComponent(type), {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify(job.snapshot),
          });
          if (res.status === 401) {
            localStorage.removeItem("gdg-admin-token");
            router.replace("/");
            return false;
          }
          lastOk = res.ok;
          if (res.ok) {
            if (callVersionRef.current.get(type) === job.version) {
              markCallDirty(type, false);
              setApiSyncStatus("connected");
              if (job.successMsg) notify(job.successMsg);
            }
          } else {
            markCallDirty(type, true);
            if (callVersionRef.current.get(type) === job.version) {
              setApiSyncStatus("error");
              notify("Configuration du Call enregistrée localement uniquement : échec API.");
            }
          }
        } catch {
          lastOk = false;
          markCallDirty(type, true);
          if (callVersionRef.current.get(type) === job.version) {
            setApiSyncStatus("error");
            notify("Configuration du Call enregistrée localement uniquement : échec API.");
          }
        }
      }
    } finally {
      callInFlightRef.current.delete(type);
    }
    return lastOk;
  };

  const syncDecisionToApi = async (
    appId: string,
    decision: "accepted" | "rejected",
    decidedAt: string,
    templates: DecisionTemplates
  ): Promise<boolean> => {
    if (!API_URL) return true;
    const nextVersion = (appDecisionVersionRef.current.get(appId) ?? 0) + 1;
    appDecisionVersionRef.current.set(appId, nextVersion);
    markDecisionDirty(appId, { status: decision, decidedAt });
    setApiSyncStatus("syncing");
    try {
      const res = await fetch(
        API_URL + "/applications/" + encodeURIComponent(appId) + "/decision",
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ decision, templates }),
        }
      );
      if (res.status === 401) {
        localStorage.removeItem("gdg-admin-token");
        router.replace("/");
        return false;
      }
      if (res.ok) {
        if (appDecisionVersionRef.current.get(appId) === nextVersion) {
          clearDecisionDirty(appId);
          setApiSyncStatus("connected");
        }
        return true;
      }
      setApiSyncStatus("error");
      return false;
    } catch {
      setApiSyncStatus("error");
      return false;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("gdg-admin-token");
    if (!token) {
      router.replace("/");
      return;
    }
    const hadStoredData = localStorage.getItem(LOCAL_DATA_STORAGE_KEY) !== null;
    const loaded = loadLocalAdminData();
    setData(loaded);

    let meta = loadSyncMeta();
    if (!meta) {
      meta = {
        initialized: true,
        settingsDirty: false,
        dirtyCallTypes: [],
        dirtyDecisions: {},
      };
      if (hadStoredData) {
        if (JSON.stringify(loaded.settings) !== JSON.stringify(INITIAL_ADMIN_DATA.settings)) {
          meta.settingsDirty = true;
        }
        for (const call of loaded.calls) {
          const initialCall = INITIAL_ADMIN_DATA.calls.find((c) => c.type === call.type);
          if (!initialCall || JSON.stringify(call) !== JSON.stringify(initialCall)) {
            meta.dirtyCallTypes.push(call.type);
          }
        }
        for (const app of loaded.applications) {
          const initialApp = INITIAL_ADMIN_DATA.applications.find((a) => a.id === app.id);
          if (
            (app.status === "accepted" || app.status === "rejected") &&
            (!initialApp || initialApp.status !== app.status)
          ) {
            meta.dirtyDecisions[app.id] = {
              status: app.status,
              decidedAt: app.decidedAt || new Date().toISOString().slice(0, 16).replace("T", " "),
            };
          }
        }
      }
      saveSyncMeta(meta);
    }
    syncMetaRef.current = meta;

    if (!API_URL) return;

    let cancelled = false;
    (async () => {
      try {
        const headers = {
          Accept: "application/json",
          Authorization: "Bearer " + token,
        };
        const [settingsRes, callsRes, appsRes] = await Promise.all([
          fetch(API_URL + "/settings", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/calls", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/admin/applications", { headers, cache: "no-store" }).catch(() => null),
        ]);

        if (cancelled) return;
        if (appsRes && appsRes.status === 401) {
          localStorage.removeItem("gdg-admin-token");
          router.replace("/");
          return;
        }

        const settingsJson = settingsRes && settingsRes.ok ? await settingsRes.json().catch(() => null) : null;
        const callsJson = callsRes && callsRes.ok ? await callsRes.json().catch(() => null) : null;
        const appsJson = appsRes && appsRes.ok ? await appsRes.json().catch(() => null) : null;

        if (cancelled) return;

        const remoteSettings = settingsJson?.data;
        const remoteCalls = Array.isArray(callsJson?.data) ? callsJson.data : null;
        const remoteApps: AdminCallApplication[] | null = Array.isArray(appsJson?.data)
          ? appsJson.data
          : null;

        setData((prev) => {
          const keepLocalSettings =
            settingsVersionRef.current > 0 || syncMetaRef.current.settingsDirty;

          const nextSettings =
            remoteSettings && !keepLocalSettings
              ? {
                  ...prev.settings,
                  ...remoteSettings,
                  registrationUrl:
                    nonEmptyString(remoteSettings.registrationUrl, prev.settings.registrationUrl) ??
                    prev.settings.registrationUrl,
                  registrationLabel:
                    nonEmptyString(remoteSettings.registrationLabel, prev.settings.registrationLabel) ??
                    prev.settings.registrationLabel,
                  registrationClosedLabel:
                    nonEmptyString(
                      remoteSettings.registrationClosedLabel,
                      prev.settings.registrationClosedLabel
                    ) ?? prev.settings.registrationClosedLabel,
                  whatsappCommunityUrl: nonEmptyString(
                    remoteSettings.whatsappCommunityUrl,
                    prev.settings.whatsappCommunityUrl
                  ),
                  sponsorDeckUrl: nonEmptyString(
                    remoteSettings.sponsorDeckUrl,
                    prev.settings.sponsorDeckUrl
                  ),
                  homeCtas:
                    Array.isArray(remoteSettings.homeCtas) && remoteSettings.homeCtas.length > 0
                      ? remoteSettings.homeCtas
                      : prev.settings.homeCtas,
                  sponsorTiers:
                    Array.isArray(remoteSettings.sponsorTiers) &&
                    remoteSettings.sponsorTiers.length > 0
                      ? remoteSettings.sponsorTiers
                      : prev.settings.sponsorTiers,
                  volunteerRoles:
                    Array.isArray(remoteSettings.volunteerRoles) &&
                    remoteSettings.volunteerRoles.length > 0
                      ? remoteSettings.volunteerRoles
                      : prev.settings.volunteerRoles,
                  volunteerCellules:
                    Array.isArray(remoteSettings.volunteerCellules) &&
                    remoteSettings.volunteerCellules.length > 0
                      ? remoteSettings.volunteerCellules
                      : prev.settings.volunteerCellules,
                }
              : prev.settings;

          const nextCalls =
            remoteCalls && remoteCalls.length > 0
              ? prev.calls.map((def) => {
                  const keepLocalCall =
                    (callVersionRef.current.get(def.type) ?? 0) > 0 ||
                    syncMetaRef.current.dirtyCallTypes.includes(def.type);
                  if (keepLocalCall) return def;
                  const m = remoteCalls.find((r: Record<string, unknown>) => r.type === def.type);
                  if (!m) return def;
                  return {
                    ...def,
                    title: String(m.title ?? def.title),
                    subtitle: String(m.subtitle ?? def.subtitle),
                    description: String(m.description ?? def.description),
                    active: typeof m.active === "boolean" ? m.active : Boolean(m.active),
                    startsAt: String(m.startsAt ?? m.starts_at ?? def.startsAt),
                    endsAt: String(m.endsAt ?? m.ends_at ?? def.endsAt),
                    closedNotice: String(m.closedNotice ?? m.closed_notice ?? def.closedNotice),
                    accentColor: String(m.accentColor ?? m.accent_color ?? def.accentColor),
                  };
                })
              : prev.calls;

          let nextApps = prev.applications;
          if (remoteApps) {
            const prevById = new Map(prev.applications.map((a) => [a.id, a]));
            const remoteIds = new Set<string>();
            const mergedRemote = remoteApps.map((remoteApp) => {
              remoteIds.add(remoteApp.id);
              const localApp = prevById.get(remoteApp.id);
              const hasSessionDecision =
                (appDecisionVersionRef.current.get(remoteApp.id) ?? 0) > 0;
              const dirtyDecision = syncMetaRef.current.dirtyDecisions[remoteApp.id];
              if (hasSessionDecision && localApp) {
                return {
                  ...remoteApp,
                  status: localApp.status,
                  decidedAt: localApp.decidedAt,
                };
              }
              if (dirtyDecision) {
                return {
                  ...remoteApp,
                  status: dirtyDecision.status,
                  decidedAt: dirtyDecision.decidedAt,
                };
              }
              return remoteApp;
            });
            const localOnly = prev.applications.filter((a) => !remoteIds.has(a.id));
            nextApps = [...mergedRemote, ...localOnly];
          }

          const merged: AdminDataBundle = {
            ...prev,
            settings: nextSettings,
            calls: nextCalls,
            applications: nextApps,
          };
          saveLocalAdminData(merged);
          return merged;
        });

        const hasDirtyToPush =
          (syncMetaRef.current.settingsDirty && settingsVersionRef.current === 0) ||
          syncMetaRef.current.dirtyCallTypes.some(
            (type) => (callVersionRef.current.get(type) ?? 0) === 0
          ) ||
          Object.keys(syncMetaRef.current.dirtyDecisions).some(
            (id) =>
              (appDecisionVersionRef.current.get(id) ?? 0) === 0 &&
              Boolean(remoteApps?.some((r) => r.id === id))
          );

        if (hasDirtyToPush) {
          if (syncMetaRef.current.settingsDirty && settingsVersionRef.current === 0) {
            void syncSettingsToApi(loaded.settings);
          }
          for (const type of [...syncMetaRef.current.dirtyCallTypes]) {
            if ((callVersionRef.current.get(type) ?? 0) === 0) {
              const localCall = loaded.calls.find((c) => c.type === type);
              if (localCall) void syncCallToApi(localCall);
            }
          }
          if (remoteApps) {
            for (const [appId, pending] of Object.entries(syncMetaRef.current.dirtyDecisions)) {
              if (
                (appDecisionVersionRef.current.get(appId) ?? 0) === 0 &&
                remoteApps.some((r) => r.id === appId)
              ) {
                void syncDecisionToApi(
                  appId,
                  pending.status,
                  pending.decidedAt,
                  loaded.decisionTemplates
                );
              }
            }
          }
        } else {
          setApiSyncStatus(settingsRes?.ok || callsRes?.ok ? "connected" : "error");
        }
      } catch {
        if (!cancelled) setApiSyncStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const persist = (next: AdminDataBundle, msg?: string) => {
    const settingsChanged = next.settings !== data.settings;
    setData(next);
    saveLocalAdminData(next);
    if (settingsChanged) {
      void syncSettingsToApi(next.settings, msg);
    } else if (msg) {
      notify(msg);
    }
  };

  const handleUploadImage = async (file: File): Promise<string> => {
    if (API_URL) {
      try {
        const token = localStorage.getItem("gdg-admin-token") || "";
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(API_URL + "/admin/upload", {
          method: "POST",
          headers: token ? { Authorization: "Bearer " + token } : {},
          body: fd,
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.data?.url) return json.data.url;
        }
      } catch {
        // fallback to data URL
      }
    }
    return fileToDataUrl(file);
  };

  const roleOptions = data.settings.volunteerRoles?.length
    ? data.settings.volunteerRoles
    : DEFAULT_VOLUNTEER_ROLES;
  const celluleOptions = data.settings.volunteerCellules?.length
    ? data.settings.volunteerCellules
    : DEFAULT_VOLUNTEER_CELLULES;

  const pendingAppsCount = data.applications.filter((a) => a.status === "pending").length;

  const [period, setPeriod] = useState<"30j" | "90j" | "all">("all");

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdg-lome-admin-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    notify("Sauvegarde JSON exportée.");
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const merged: AdminDataBundle = {
          ...INITIAL_ADMIN_DATA,
          ...parsed,
          settings: { ...INITIAL_ADMIN_DATA.settings, ...(parsed.settings || {}) },
          decisionTemplates: {
            ...INITIAL_ADMIN_DATA.decisionTemplates,
            ...(parsed.decisionTemplates || {}),
          },
          mailerLite: {
            ...INITIAL_ADMIN_DATA.mailerLite,
            ...(parsed.mailerLite || {}),
          },
          calls:
            Array.isArray(parsed.calls) && parsed.calls.length > 0
              ? parsed.calls
              : INITIAL_ADMIN_DATA.calls,
        };
        setData(merged);
        saveLocalAdminData(merged);
        if (!API_URL) {
          notify("Configuration importée avec succès.");
          return;
        }
        await Promise.all([
          syncSettingsToApi(merged.settings),
          ...merged.calls.map((c) => syncCallToApi(c)),
        ]);
        if (
          !syncMetaRef.current.settingsDirty &&
          syncMetaRef.current.dirtyCallTypes.length === 0
        ) {
          notify("Configuration importée et synchronisée avec succès.");
        } else {
          notify("Configuration importée localement : échec de synchronisation API.");
        }
      } catch {
        notify("Fichier JSON invalide.");
      }
    };
    reader.readAsText(file);
  };

  const pendingPostersCount = useMemo(
    () =>
      data.automations.filter(
        (r) => r.trigger_type === "event_j_minus" && r.require_poster && !r.poster_url
      ).length,
    [data.automations]
  );
  const activeCtasCount = useMemo(
    () => (data.settings.homeCtas || []).filter((c) => c.enabled).length,
    [data.settings.homeCtas]
  );
  const promoGoodiesCount = useMemo(
    () => data.goodies.filter((g) => g.onPromo && g.promoPriceLabel).length,
    [data.goodies]
  );
  const activeRulesCount = useMemo(
    () => data.automations.filter((r) => r.enabled).length,
    [data.automations]
  );
  const todayLabel = new Date()
    .toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .toUpperCase();

  // Filtered tables
  const filteredEvents = useMemo(() => {
    const q = evtSearch.trim().toLowerCase();
    return data.events.filter((e) => {
      if (evtStatusFilter !== "all" && e.status !== evtStatusFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [data.events, evtSearch, evtStatusFilter]);

  const galleryEditions = useMemo(
    () => Array.from(new Set(data.gallery.map((g) => g.edition))),
    [data.gallery]
  );

  const filteredGallery = useMemo(() => {
    const q = galSearch.trim().toLowerCase();
    return data.gallery.filter((g) => {
      if (galEditionFilter !== "all" && g.edition !== galEditionFilter) return false;
      if (!q) return true;
      return g.caption.toLowerCase().includes(q) || g.edition.toLowerCase().includes(q);
    });
  }, [data.gallery, galSearch, galEditionFilter]);

  const filteredVolunteers = useMemo(() => {
    const q = volSearch.trim().toLowerCase();
    return data.volunteers.filter((v) => {
      const cels = v.cellules?.length ? v.cellules : [v.cellule];
      if (volCelluleFilter !== "all" && !cels.includes(volCelluleFilter)) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.role.toLowerCase().includes(q) ||
        cels.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [data.volunteers, volSearch, volCelluleFilter]);

  const filteredGoodies = useMemo(() => {
    const q = goodieSearch.trim().toLowerCase();
    return data.goodies.filter((g) => {
      if (goodieCatFilter !== "all" && g.category !== goodieCatFilter) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q) || g.category.toLowerCase().includes(q);
    });
  }, [data.goodies, goodieSearch, goodieCatFilter]);

  // Event CRUD
  const resetEvtForm = () => {
    setEditingEvtId(null);
    setEvtForm({
      title: "",
      subtitle: "",
      category: "Meetup",
      date: "2027-06-15",
      startTime: "09:00",
      endTime: "15:00",
      venue: "Lomé, Togo",
      address: "",
      capacity: "150",
      status: "upcoming",
      registrationMode: "internal",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      image: "",
      featured: true,
    });
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtForm.title.trim()) return;
    const slug = evtForm.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const evt: AdminEvent = {
      id: editingEvtId || "evt-" + Date.now(),
      slug,
      title: evtForm.title.trim(),
      subtitle: evtForm.subtitle.trim(),
      category: evtForm.category,
      date: evtForm.date,
      startTime: evtForm.startTime,
      endTime: evtForm.endTime,
      venue: evtForm.venue.trim(),
      address: evtForm.address.trim(),
      capacity: Number(evtForm.capacity) || 120,
      format: "Présentiel",
      description: evtForm.subtitle.trim() || evtForm.title.trim(),
      status: evtForm.status,
      registrationMode: evtForm.registrationMode,
      registrationUrl: evtForm.registrationUrl.trim(),
      registrationLabel:
        evtForm.registrationMode === "internal"
          ? "S'inscrire (Formulaire intégré)"
          : "Réserver sur Bevy",
      registrationActive: evtForm.status === "upcoming",
      image:
        evtForm.image.trim() ||
        "https://devfest-beta.vercel.app/images/posters/build-with-ai-2027.svg",
      featured: evtForm.featured,
    };
    const nextEvents = editingEvtId
      ? data.events.map((x) => (x.id === editingEvtId ? evt : x))
      : [evt, ...data.events];
    persist({ ...data, events: nextEvents }, editingEvtId ? "Événement mis à jour." : "Événement créé.");
    resetEvtForm();
  };

  // Volunteer CRUD
  const resetVolForm = () => {
    setEditingVolId(null);
    setVolForm({
      name: "",
      role: "Bénévole GDG Lomé",
      cellule: celluleOptions[0] || "Organisation",
      editions: "DevFest 2026",
      bio: "",
      contribution: "",
      photo: "",
      roles: [],
      cellules: [],
      eventIds: [],
    });
  };

  const handleSaveVolunteer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!volForm.name.trim()) return;
    const roles = volForm.roles.length ? volForm.roles : [volForm.role || "Bénévole"];
    const cellules = volForm.cellules.length ? volForm.cellules : [volForm.cellule || "Organisation"];
    const slug = volForm.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const item = {
      id: editingVolId || "vol-" + Date.now(),
      slug,
      name: volForm.name.trim(),
      role: roles.join(" · "),
      badge: roles[0] || "Bénévole",
      cellule: cellules[0] || "Organisation",
      roles,
      cellules,
      eventIds: volForm.eventIds,
      editions: volForm.editions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      bio: volForm.bio.trim(),
      contribution: volForm.contribution.trim() || "Membre actif de la communauté GDG Lomé.",
      photo:
        volForm.photo.trim() ||
        "https://devfest-beta.vercel.app/images/gallery/devfest-2026-04.webp",
    };
    const nextVols = editingVolId
      ? data.volunteers.map((v) => (v.id === editingVolId ? item : v))
      : [item, ...data.volunteers];
    persist({ ...data, volunteers: nextVols }, editingVolId ? "Bénévole mis à jour." : "Bénévole ajouté.");
    resetVolForm();
  };

  // Call Decision Handler (1-click Retenir / Recaler + Auto Email)
  const handleDecideApplication = async (
    app: AdminCallApplication,
    decision: "accepted" | "rejected"
  ) => {
    const decidedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
    const nextApps = data.applications.map((a) =>
      a.id === app.id ? { ...a, status: decision, decidedAt } : a
    );
    const nextLogs = [
      {
        id: Date.now(),
        rule_name: decision === "accepted" ? "Email auto · Candidature Retenue" : "Email auto · Candidature Recalée",
        event_slug: app.callType,
        recipient: app.email,
        channel: "email",
        status: "sent" as const,
        sent_at: decidedAt,
      },
      ...data.logs,
    ];
    const nextBundle: AdminDataBundle = { ...data, applications: nextApps, logs: nextLogs };
    setData(nextBundle);
    saveLocalAdminData(nextBundle);

    const ok = await syncDecisionToApi(app.id, decision, decidedAt, data.decisionTemplates);
    if (ok) {
      notify(
        decision === "accepted"
          ? "Candidature retenue et email de confirmation envoyé à " + app.email
          : "Candidature recalée et email de notification envoyé à " + app.email
      );
    } else {
      notify(
        "Décision enregistrée localement uniquement : échec de synchronisation avec l'API."
      );
    }
  };

  // Newsletter Broadcast Handler
  const handleSendBroadcast = async (payload: {
    subject: string;
    body: string;
    posterUrl?: string;
  }) => {
    const activeCount = data.newsletterSubscribers.filter((s) => s.active).length;
    const via: "mailerlite" | "local" =
      data.mailerLite.apiKey || API_URL ? "mailerlite" : "local";
    if (API_URL) {
      const token = localStorage.getItem("gdg-admin-token") || "";
      fetch(API_URL + "/admin/newsletter/broadcast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
    const nextBc = {
      id: "bc-" + Date.now(),
      subject: payload.subject,
      body: payload.body,
      posterUrl: payload.posterUrl,
      recipientCount: activeCount,
      sentAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      via,
    };
    persist(
      { ...data, newsletterBroadcasts: [...data.newsletterBroadcasts, nextBc] },
      "Newsletter diffusée à " + activeCount + " abonnés (" + (via === "mailerlite" ? "MailerLite" : "Mode local") + ")."
    );
  };

  const handleLogout = () => {
    localStorage.removeItem("gdg-admin-token");
    router.replace("/");
  };

  const regsModalEvent = viewRegsEvtId
    ? data.events.find((e) => e.id === viewRegsEvtId)
    : null;
  const regsModalList = viewRegsEvtId
    ? data.registrations.filter((r) => r.eventId === viewRegsEvtId)
    : [];

  return (
    <div className="min-h-screen flex bg-[#F5F7FD] text-[#161519]">
      {/* Dark Sidebar (#111318) strictly in GDG palette */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:max-h-screen lg:self-start lg:overflow-hidden w-64 shrink-0 flex-col bg-[#111318] text-white border-r border-white/10">
        <div className="flex h-14 shrink-0 items-center gap-2.5 px-5 border-b border-white/10">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] border border-white/10">
            <img src="/images/logos/gdg-mark.png" alt="Logo GDG Lomé" className="h-5 w-auto object-contain" />
          </div>
          <div>
            <p className="text-sm font-bold leading-none">GDG Lomé</p>
            <p className="text-[10px] text-white/50 tracking-wider uppercase mt-0.5">
              Console Admin
            </p>
          </div>
        </div>

        <nav className="flex-1 min-h-0 overflow-hidden px-3 py-3 space-y-3">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.title}>
              <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
                {grp.title}
              </p>
              <ul className="space-y-1">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={
                          "flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors " +
                          (active
                            ? "bg-[#4285F4] text-white"
                            : "text-white/70 hover:bg-white/5 hover:text-white")
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </span>
                        {item.badge && pendingAppsCount > 0 && (
                          <span className="rounded-full bg-[#EA4335] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {pendingAppsCount}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3 space-y-2">
          <div className="flex items-center gap-3 px-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4285F4]/20 text-xs font-bold text-[#8AB4F8] border border-[#4285F4]/30">
              CA
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">Chaminade Adjolou</p>
              <p className="text-[11px] text-slate-400 truncate">Organisateur · Admin</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#111318] text-white flex flex-col">
            <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
              <span className="flex items-center gap-2">
                <img src="/images/logos/gdg-mark.png" alt="Logo GDG Lomé" className="h-5 w-auto object-contain" />
                <span className="text-sm font-bold">GDG Lomé · Admin</span>
              </span>
              <button type="button" onClick={() => setMobileMenu(false)} className="p-1 text-white/70">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
              {NAV_GROUPS.map((grp) => (
                <div key={grp.title}>
                  <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-white/40">
                    {grp.title}
                  </p>
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTab(item.id);
                          setMobileMenu(false);
                        }}
                        className={
                          "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold " +
                          (tab === item.id ? "bg-[#4285F4] text-white" : "text-white/70")
                        }
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
          <button
            type="button"
            className="flex-1 bg-black/50"
            aria-label="Fermer menu"
            onClick={() => setMobileMenu(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Crisp White Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#DFE4ED] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="adm-btn-soft lg:hidden rounded-lg border border-[#DFE4ED] p-2 text-[#161519]"
              aria-label="Menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-[#161519]">{TAB_LABELS[tab]}</h1>
              <p className="text-[11px] text-[#5F6368] hidden sm:block">
                Administration GDG Lomé · Saison 2027
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={
                "hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold " +
                (!API_URL
                  ? "bg-[#FEF7E0] text-[#B06000]"
                  : apiSyncStatus === "connected"
                  ? "bg-[#E6F4EA] text-[#137333]"
                  : apiSyncStatus === "syncing"
                  ? "bg-[#E8F0FE] text-[#1967D2]"
                  : "bg-[#FCE8E6] text-[#C5221F]")
              }
            >
              <span
                className={
                  "h-1.5 w-1.5 rounded-full " +
                  (!API_URL
                    ? "bg-[#F9AB00]"
                    : apiSyncStatus === "connected"
                    ? "bg-[#34A853]"
                    : apiSyncStatus === "syncing"
                    ? "bg-[#4285F4]"
                    : "bg-[#EA4335]")
                }
              />
              {!API_URL
                ? "Mode local"
                : apiSyncStatus === "connected"
                ? "API connectée"
                : apiSyncStatus === "syncing"
                ? "Synchronisation…"
                : "Erreur API"}
            </span>
            <a
              href="https://devfest-beta.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-bold text-[#161519] "
            >
              Site public
              <ExternalLink className="h-3.5 w-3.5 text-[#4285F4]" />
            </a>
          </div>
        </header>

        {toast && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-xl bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white flex items-center justify-between shadow-md">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34A853]" />
              {toast}
            </span>
            <button type="button" onClick={() => setToast("")}>
              <X className="h-3.5 w-3.5 text-white/60" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1400px] w-full mx-auto">
          {/* TAB 1: VUE D'ENSEMBLE (Default SaaS Dashboard matching Chaminade's reference in GDG Google colors!) */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Top Greeting + Quick Actions */}
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    {todayLabel}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
                    Bonjour, Chaminade
                  </h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Situation consolidée de la plateforme GDG Lomé &amp; DevFest.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTab("events")}
                    className="adm-btn-soft inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800  cursor-pointer shadow-2xs"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#4285F4]" />
                    Nouvel événement
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("ctas")}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2b6ee0] cursor-pointer shadow-xs"
                  >
                    <MousePointerClick className="h-3.5 w-3.5" />
                    Gérer les CTA
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1">
                  {[
                    { id: "30j" as const, label: "30 jours" },
                    { id: "90j" as const, label: "90 jours" },
                    { id: "all" as const, label: "Depuis le début" },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={
                        "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer " +
                        (period === p.id
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-500 hover:bg-[#E8F0FE] hover:text-[#1967D2]")
                      }
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600  cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                  <label className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600  cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Import
                    <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
                  </label>
                </div>
              </div>

              {/* 4x2 KPI Grid — Card 1 Dark Contrast Hero (#111318) + Cards 2-8 Crisp White */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* Card 1: Dark Contrast Hero */}
                <div className="rounded-2xl bg-[#111318] text-white p-5 flex flex-col justify-between shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-slate-400">Prochains événements</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#8AB4F8]">
                      <Calendar className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-4">
                    <p className="text-3xl font-bold tracking-tight">{data.events.length}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Agenda 2027 · {data.events.filter((e) => e.featured).length} à la une
                    </p>
                  </div>
                </div>

                {[
                  {
                    label: "Boutons CTA actifs",
                    value: `${activeCtasCount} / ${(data.settings.homeCtas || []).length}`,
                    sub: "Pilotés sur la page d'accueil",
                    icon: MousePointerClick,
                    bg: "#E8F0FE",
                    color: "#4285F4",
                  },
                  {
                    label: "Photos en Galerie",
                    value: String((data.gallery || []).length),
                    sub: "DevFest 2026, I/O Extended, 2025",
                    icon: ImageIcon,
                    bg: "#E6F4EA",
                    color: "#34A853",
                  },
                  {
                    label: "Affiches J- en attente",
                    value: String(pendingPostersCount),
                    sub: "Rappels en pause sans affiche",
                    icon: Bell,
                    bg: "#FEF7E0",
                    color: "#F9AB00",
                  },
                  {
                    label: "Bénévoles & Leads",
                    value: String(data.volunteers.length),
                    sub: "Fiches actives sur /benevoles",
                    icon: Users,
                    bg: "#E8F0FE",
                    color: "#4285F4",
                  },
                  {
                    label: "Articles Boutique",
                    value: String(data.goodies.length),
                    sub: `${promoGoodiesCount} article(s) en promo`,
                    icon: ShoppingBag,
                    bg: "#E6F4EA",
                    color: "#34A853",
                  },
                  {
                    label: "Règles Automatisations",
                    value: String(activeRulesCount),
                    sub: "J-7, J-3, J-1, Jour J & alertes",
                    icon: Play,
                    bg: "#FCE8E6",
                    color: "#EA4335",
                  },
                  {
                    label: "Archives DevFest",
                    value: String(data.archives.length),
                    sub: "Éditions 2026 & 2023 publiées",
                    icon: Archive,
                    bg: "#FEF7E0",
                    color: "#F9AB00",
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-xl"
                          style={{ backgroundColor: kpi.bg, color: kpi.color }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>
                      <div className="mt-4">
                        <p className="text-2xl font-bold text-slate-900 tracking-tight">
                          {kpi.value}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">{kpi.sub}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom 2-column split (2/3 Left Progress Table + 1/3 Right "À traiter") */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                {/* Left 2/3: Events Progress Table */}
                <div className="xl:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Prochains événements &amp; préparation
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Suivi des rendez-vous publiés sur le site public
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("events")}
                      className="text-xs font-semibold text-[#4285F4] hover:underline cursor-pointer"
                    >
                      Tout voir
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 pr-3 font-semibold">Événement</th>
                          <th className="py-2.5 px-3 font-semibold">Date</th>
                          <th className="py-2.5 px-3 font-semibold">Statut</th>
                          <th className="py-2.5 pl-3 font-semibold">Préparation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.events.map((ev, idx) => {
                          const pct = idx === 0 ? 85 : idx === 1 ? 65 : 50;
                          return (
                            <tr key={ev.id} className="hover:bg-slate-50/70">
                              <td className="py-3 pr-3 font-semibold text-slate-900">
                                {ev.title}
                              </td>
                              <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                                {ev.date}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={
                                    "rounded-full px-2.5 py-0.5 text-[10px] font-bold " +
                                    (ev.featured
                                      ? "bg-[#E8F0FE] text-[#4285F4]"
                                      : "bg-slate-100 text-slate-600")
                                  }
                                >
                                  {ev.featured ? "À la une" : "Programmé"}
                                </span>
                              </td>
                              <td className="py-3 pl-3 min-w-[140px]">
                                <div className="flex items-center gap-2.5">
                                  <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#4285F4]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-semibold text-slate-600 w-8 text-right">
                                    {pct}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Right 1/3: "À traiter" Actionable Checklist */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-col">
                  <h2 className="text-sm font-bold text-slate-900">À traiter</h2>
                  <p className="text-xs text-slate-400 mt-0.5 mb-4">
                    Actions rapides avant publication ou envoi
                  </p>

                  <div className="space-y-2.5 flex-1">
                    {[
                      {
                        title: `${pendingPostersCount} affiche(s) J- à uploader`,
                        sub: "Les rappels attendent l'affiche avant envoi",
                        icon: Bell,
                        target: "automations" as SectionTab,
                      },
                      {
                        title: `${activeCtasCount} boutons CTA actifs sur l'accueil`,
                        sub: "Activer, désactiver ou changer les liens",
                        icon: MousePointerClick,
                        target: "ctas" as SectionTab,
                      },
                      {
                        title: "Enrichir la Galerie Photos",
                        sub: `${(data.gallery || []).length} photos publiées · Ajouter des clichés`,
                        icon: ImageIcon,
                        target: "gallery" as SectionTab,
                      },
                      {
                        title: "Vérifier les promos Boutique",
                        sub: `${promoGoodiesCount} article(s) en promotion active`,
                        icon: Tag,
                        target: "goodies" as SectionTab,
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => setTab(item.target)}
                          className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left hover:border-[#4285F4]/40 hover:bg-[#E8F0FE]/30 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111318] text-white">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {item.sub}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}


          {/* CTAS */}
          {tab === "ctas" && (
            <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#161519]">Boutons CTA de l&apos;accueil</h2>
                <p className="text-xs text-[#5F6368]">
                  Activez, désactivez ou modifiez le lien de redirection de chaque bouton sur la page d&apos;accueil.
                </p>
              </div>
              <div className="space-y-3">
                {data.settings.homeCtas.map((cta) => (
                  <div
                    key={cta.id}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-bold text-[#161519]">{cta.slot}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <OnOffRadio
                          name={"cta-enabled-" + cta.id}
                          value={cta.enabled}
                          onChange={(nextEnabled) => {
                            const next = data.settings.homeCtas.map((x) =>
                              x.id === cta.id ? { ...x, enabled: nextEnabled } : x
                            );
                            persist({ ...data, settings: { ...data.settings, homeCtas: next } }, "CTA mis à jour.");
                          }}
                          onLabel="ON · Activé (Visible)"
                          offLabel="OFF · Désactivé (Masqué)"
                          ariaLabel={"Affichage du bouton " + cta.slot}
                        />
                        <StatusBadge positive={cta.enabled}>
                            Statut actuel : {cta.enabled ? "Activé (Visible)" : "Désactivé (Masqué)"}
                          </StatusBadge>
                      </div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                    <input
                      type="text"
                      value={cta.label}
                      onChange={(e) => {
                        const next = data.settings.homeCtas.map((x) =>
                          x.id === cta.id ? { ...x, label: e.target.value } : x
                        );
                        persist({ ...data, settings: { ...data.settings, homeCtas: next } });
                      }}
                      className="rounded-lg border border-[#DFE4ED] bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={cta.url}
                      onChange={(e) => {
                        const next = data.settings.homeCtas.map((x) =>
                          x.id === cta.id ? { ...x, url: e.target.value } : x
                        );
                        persist({ ...data, settings: { ...data.settings, homeCtas: next } });
                      }}
                      className="md:col-span-5 rounded-lg border border-[#DFE4ED] bg-white px-3 py-2 text-xs"
                    />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EVENTS CRUD + SEARCHABLE PAGINATED TABLE + REGISTRATIONS MODAL */}
          {tab === "events" && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveEvent}
                className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#161519]">
                      {editingEvtId ? "Modifier l'événement" : "Créer un nouvel événement"}
                    </h2>
                    <p className="text-xs text-[#5F6368]">
                      Choisissez entre un lien d&apos;inscription externe (ex. Bevy) ou le formulaire intégré avec confirmation.
                    </p>
                  </div>
                  {editingEvtId && (
                    <button
                      type="button"
                      onClick={resetEvtForm}
                      className="adm-btn-soft rounded-lg border border-[#DFE4ED] px-3 py-1 text-xs font-semibold"
                    >
                      Annuler
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="text"
                    required
                    placeholder="Titre de l'événement *"
                    value={evtForm.title}
                    onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })}
                    className="sm:col-span-2 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Sous-titre / accroche"
                    value={evtForm.subtitle}
                    onChange={(e) => setEvtForm({ ...evtForm, subtitle: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <select
                    value={evtForm.category}
                    onChange={(e) => setEvtForm({ ...evtForm, category: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    {["Build with AI", "DevFest", "Cloud Study Jam", "Meetup", "Hackathon", "Workshop"].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={evtForm.date}
                    onChange={(e) => setEvtForm({ ...evtForm, date: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={evtForm.startTime}
                      onChange={(e) => setEvtForm({ ...evtForm, startTime: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-2 text-xs"
                    />
                    <input
                      type="time"
                      value={evtForm.endTime}
                      onChange={(e) => setEvtForm({ ...evtForm, endTime: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-2 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Lieu (ex. Blue Zone Midè)"
                    value={evtForm.venue}
                    onChange={(e) => setEvtForm({ ...evtForm, venue: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Capacité"
                    value={evtForm.capacity}
                    onChange={(e) => setEvtForm({ ...evtForm, capacity: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-center">
                  <select
                    value={evtForm.registrationMode}
                    onChange={(e) =>
                      setEvtForm({ ...evtForm, registrationMode: e.target.value as "external" | "internal" })
                    }
                    className="rounded-xl border border-[#DFE4ED] bg-[#E8F0FE]/60 px-3 py-2 text-xs font-bold text-[#1A56DB]"
                  >
                    <option value="internal">Inscription : Formulaire intégré</option>
                    <option value="external">Inscription : Lien externe (Bevy...)</option>
                  </select>

                  {evtForm.registrationMode === "external" ? (
                    <input
                      type="url"
                      placeholder="URL d'inscription externe"
                      value={evtForm.registrationUrl}
                      onChange={(e) => setEvtForm({ ...evtForm, registrationUrl: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  ) : (
                    <div className="rounded-xl border border-[#E6F4EA] bg-[#E6F4EA]/50 px-3 py-2 text-[11px] font-semibold text-[#137333]">
                      Formulaire + écran confirmation actifs sur /agenda/[slug]
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="URL affiche événement"
                      value={evtForm.image}
                      onChange={(e) => setEvtForm({ ...evtForm, image: e.target.value })}
                      className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <label className="adm-btn-soft cursor-pointer rounded-xl border border-[#DFE4ED] px-2.5 py-2 text-xs font-bold ">
                      <Upload className="h-3.5 w-3.5 text-[#4285F4]" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setEvtForm({ ...evtForm, image: await handleUploadImage(f) });
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={evtForm.featured}
                        onChange={(e) => setEvtForm({ ...evtForm, featured: e.target.checked })}
                      />
                      À la une
                    </label>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {editingEvtId ? "Mettre à jour" : "Créer"}
                    </button>
                  </div>
                </div>
              </form>

              <DataTableShell
                title="Événements & Agenda"
                count={filteredEvents.length}
                search={evtSearch}
                onSearchChange={setEvtSearch}
                searchPlaceholder="Rechercher titre, lieu, catégorie..."
                page={evtPage}
                totalPages={Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE))}
                onPageChange={setEvtPage}
                filters={
                  <select
                    value={evtStatusFilter}
                    onChange={(e) => {
                      setEvtStatusFilter(e.target.value);
                      setEvtPage(1);
                    }}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">Tous statuts</option>
                    <option value="upcoming">À venir</option>
                    <option value="past">Passés</option>
                  </select>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Événement</th>
                      <th className="px-4 py-3 font-bold">Date &amp; Lieu</th>
                      <th className="px-4 py-3 font-bold">Inscription</th>
                      <th className="px-4 py-3 font-bold">Statut</th>
                      <th className="px-4 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE4ED]">
                    {filteredEvents
                      .slice((evtPage - 1) * PAGE_SIZE, evtPage * PAGE_SIZE)
                      .map((ev) => {
                        const regCount = data.registrations.filter((r) => r.eventId === ev.id).length;
                        return (
                          <tr key={ev.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <img
                                  src={ev.image}
                                  alt={ev.title}
                                  className="h-10 w-16 rounded-lg object-cover border border-[#DFE4ED] shrink-0"
                                />
                                <div>
                                  <p className="font-bold text-[#161519] flex items-center gap-1">
                                    {ev.featured && <Star className="h-3 w-3 text-[#F9AB00] fill-[#F9AB00]" />}
                                    {ev.title}
                                  </p>
                                  <p className="text-[11px] text-[#5F6368]">{ev.category}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <p className="font-semibold text-[#161519]">{ev.date} · {ev.startTime}</p>
                              <p className="text-[11px] text-[#5F6368]">{ev.venue}</p>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
                                  (ev.registrationMode === "internal"
                                    ? "bg-[#E6F4EA] text-[#137333]"
                                    : "bg-[#E8F0FE] text-[#1A56DB]")
                                }
                              >
                                {ev.registrationMode === "internal" ? "Formulaire intégré" : "Lien externe"}
                              </span>
                              <button
                                type="button"
                                onClick={() => setViewRegsEvtId(ev.id)}
                                className="ml-2 text-[11px] font-bold text-[#4285F4] hover:underline"
                              >
                                {regCount} inscrit{regCount > 1 ? "s" : ""}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
                                  (ev.status === "upcoming"
                                    ? "bg-[#FEF7E0] text-[#B06000]"
                                    : "bg-[#F1F3F6] text-[#5F6368]")
                                }
                              >
                                {ev.status === "upcoming" ? "À venir" : "Passé"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEvtId(ev.id);
                                  setEvtForm({
                                    title: ev.title,
                                    subtitle: ev.subtitle || "",
                                    category: ev.category,
                                    date: ev.date,
                                    startTime: ev.startTime,
                                    endTime: ev.endTime,
                                    venue: ev.venue,
                                    address: ev.address || "",
                                    capacity: String(ev.capacity || 120),
                                    status: ev.status,
                                    registrationMode: ev.registrationMode || "external",
                                    registrationUrl: ev.registrationUrl,
                                    image: ev.image,
                                    featured: Boolean(ev.featured),
                                  });
                                }}
                                className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold"
                              >
                                <Edit3 className="h-3 w-3" />
                                Éditer
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  persist(
                                    { ...data, events: data.events.filter((x) => x.id !== ev.id) },
                                    "Événement supprimé."
                                  )
                                }
                                className="inline-flex items-center rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2 py-1 text-[#C5221F]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </DataTableShell>
            </div>
          )}

          {/* SPEAKERS */}
          {tab === "speakers" && (
            <SpeakersManager
              speakers={data.speakers}
              events={data.events}
              onUploadImage={handleUploadImage}
              onSaveSpeaker={(spk: AdminSpeaker) => {
                const exists = data.speakers.some((s) => s.id === spk.id);
                const next = exists
                  ? data.speakers.map((s) => (s.id === spk.id ? spk : s))
                  : [spk, ...data.speakers];
                persist({ ...data, speakers: next }, exists ? "Speaker mis à jour." : "Speaker ajouté.");
              }}
              onDeleteSpeaker={(id) =>
                persist(
                  { ...data, speakers: data.speakers.filter((s) => s.id !== id) },
                  "Speaker supprimé."
                )
              }
            />
          )}

          {/* GALLERY TABLE WITH SEARCH, EDITION FILTER & PAGINATION */}
          {tab === "gallery" && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPhoto.src.trim() || !newPhoto.caption.trim()) return;
                  const item = {
                    id: "g-" + Date.now(),
                    src: newPhoto.src.trim(),
                    caption: newPhoto.caption.trim(),
                    edition: newPhoto.edition.trim() || "DevFest 2026",
                  };
                  persist({ ...data, gallery: [item, ...data.gallery] }, "Photo ajoutée à la galerie.");
                  setNewPhoto({ src: "", caption: "", edition: "DevFest 2026" });
                }}
                className="rounded-2xl border border-[#DFE4ED] bg-white p-5 grid gap-3 sm:grid-cols-12 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                    Image (URL ou upload) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newPhoto.src}
                      onChange={(e) => setNewPhoto({ ...newPhoto, src: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <label className="adm-btn-soft cursor-pointer rounded-xl border border-[#DFE4ED] px-3 py-2 text-xs font-bold ">
                      <Upload className="h-3.5 w-3.5 text-[#4285F4]" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setNewPhoto({ ...newPhoto, src: await handleUploadImage(f) });
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                    Légende *
                  </label>
                  <input
                    type="text"
                    required
                    value={newPhoto.caption}
                    onChange={(e) => setNewPhoto({ ...newPhoto, caption: e.target.value })}
                    placeholder="Ex. Keynote DevFest Lomé 2026"
                    className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                    Édition
                  </label>
                  <input
                    type="text"
                    value={newPhoto.edition}
                    onChange={(e) => setNewPhoto({ ...newPhoto, edition: e.target.value })}
                    className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter
                </button>
              </form>

              <DataTableShell
                title="Galerie Photos (Tableau paginé)"
                count={filteredGallery.length}
                search={galSearch}
                onSearchChange={setGalSearch}
                searchPlaceholder="Rechercher légende ou édition..."
                page={galPage}
                totalPages={Math.max(1, Math.ceil(filteredGallery.length / PAGE_SIZE))}
                onPageChange={setGalPage}
                filters={
                  <select
                    value={galEditionFilter}
                    onChange={(e) => {
                      setGalEditionFilter(e.target.value);
                      setGalPage(1);
                    }}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">Toutes les éditions</option>
                    {galleryEditions.map((ed) => (
                      <option key={ed} value={ed}>{ed}</option>
                    ))}
                  </select>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Aperçu</th>
                      <th className="px-4 py-3 font-bold">Légende</th>
                      <th className="px-4 py-3 font-bold">Édition</th>
                      <th className="px-4 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE4ED]">
                    {filteredGallery
                      .slice((galPage - 1) * PAGE_SIZE, galPage * PAGE_SIZE)
                      .map((ph) => (
                        <tr key={ph.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2.5">
                            <img
                              src={ph.src}
                              alt={ph.caption}
                              className="h-12 w-20 rounded-xl object-cover border border-[#DFE4ED]"
                            />
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-[#161519]">{ph.caption}</td>
                          <td className="px-4 py-2.5">
                            <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#1A56DB]">
                              {ph.edition}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                persist(
                                  { ...data, gallery: data.gallery.filter((x) => x.id !== ph.id) },
                                  "Photo supprimée."
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2.5 py-1 text-[11px] font-semibold text-[#C5221F]"
                            >
                              <Trash2 className="h-3 w-3" />
                              Supprimer
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </DataTableShell>
            </div>
          )}

          {/* VOLUNTEERS WITH ROLES/CELLULES TAXONOMY + LINKED AGENDA EVENTS + PAGINATED TABLE */}
          {tab === "volunteers" && (
            <div className="space-y-6">
              {/* Taxonomy manager */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
                    Rôles disponibles ({roleOptions.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {roleOptions.map((r) => (
                      <span
                        key={r}
                        className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1A56DB]"
                      >
                        {r}
                        <button
                          type="button"
                          onClick={() =>
                            persist({
                              ...data,
                              settings: {
                                ...data.settings,
                                volunteerRoles: roleOptions.filter((x) => x !== r),
                              },
                            })
                          }
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      placeholder="Nouveau rôle..."
                      className="flex-1 rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newRoleName.trim()) return;
                        persist(
                          {
                            ...data,
                            settings: {
                              ...data.settings,
                              volunteerRoles: Array.from(new Set([...roleOptions, newRoleName.trim()])),
                            },
                          },
                          "Rôle ajouté."
                        );
                        setNewRoleName("");
                      }}
                      className="rounded-lg bg-[#4285F4] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Ajouter
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
                    Cellules disponibles ({celluleOptions.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {celluleOptions.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]"
                      >
                        {c}
                        <button
                          type="button"
                          onClick={() =>
                            persist({
                              ...data,
                              settings: {
                                ...data.settings,
                                volunteerCellules: celluleOptions.filter((x) => x !== c),
                              },
                            })
                          }
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCelluleName}
                      onChange={(e) => setNewCelluleName(e.target.value)}
                      placeholder="Nouvelle cellule..."
                      className="flex-1 rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCelluleName.trim()) return;
                        persist(
                          {
                            ...data,
                            settings: {
                              ...data.settings,
                              volunteerCellules: Array.from(new Set([...celluleOptions, newCelluleName.trim()])),
                            },
                          },
                          "Cellule ajoutée."
                        );
                        setNewCelluleName("");
                      }}
                      className="rounded-lg bg-[#34A853] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Ajouter
                    </button>
                  </div>
                </div>
              </div>

              {/* Volunteer Create/Edit Form with Multi-Roles, Multi-Cellules & Multi-Events */}
              <form
                onSubmit={handleSaveVolunteer}
                className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#161519]">
                    {editingVolId ? "Modifier le bénévole / organisateur" : "Ajouter un bénévole / organisateur"}
                  </h2>
                  {editingVolId && (
                    <button
                      type="button"
                      onClick={resetVolForm}
                      className="adm-btn-soft rounded-lg border border-[#DFE4ED] px-3 py-1 text-xs font-semibold"
                    >
                      Annuler
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Nom complet *"
                    value={volForm.name}
                    onChange={(e) => setVolForm({ ...volForm, name: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Éditions (ex. DevFest 2026, DevFest 2025)"
                    value={volForm.editions}
                    onChange={(e) => setVolForm({ ...volForm, editions: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Photo (URL ou upload)"
                      value={volForm.photo}
                      onChange={(e) => setVolForm({ ...volForm, photo: e.target.value })}
                      className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <label className="adm-btn-soft cursor-pointer rounded-xl border border-[#DFE4ED] px-3 py-2 text-xs font-bold">
                      <Upload className="h-3.5 w-3.5 text-[#4285F4]" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setVolForm({ ...volForm, photo: await handleUploadImage(f) });
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                      Rôles (plusieurs possibles)
                    </label>
                    <select
                      value=""
                      aria-label="Rôles (plusieurs possibles)"
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setVolForm((prev) =>
                          prev.roles.includes(val) ? prev : { ...prev, roles: [...prev.roles, val] }
                        );
                      }}
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#202124] focus:border-[#4285F4] focus:outline-none"
                    >
                      <option value="">Choisir un rôle...</option>
                      {roleOptions
                        .filter((r) => !volForm.roles.includes(r))
                        .map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                    </select>
                    {volForm.roles.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {volForm.roles.map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1A5FC4]"
                          >
                            {item}
                            <button
                              type="button"
                              aria-label={`Retirer le rôle ${item}`}
                              onClick={() =>
                                setVolForm((prev) => ({ ...prev, roles: prev.roles.filter((x) => x !== item) }))
                              }
                              className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[13px] leading-none hover:bg-black/10"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                      Cellules (plusieurs possibles)
                    </label>
                    <select
                      value=""
                      aria-label="Cellules (plusieurs possibles)"
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setVolForm((prev) =>
                          prev.cellules.includes(val) ? prev : { ...prev, cellules: [...prev.cellules, val] }
                        );
                      }}
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#202124] focus:border-[#4285F4] focus:outline-none"
                    >
                      <option value="">Choisir une cellule...</option>
                      {celluleOptions
                        .filter((c) => !volForm.cellules.includes(c))
                        .map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                    {volForm.cellules.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {volForm.cellules.map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-full border border-[#34A853]/30 bg-[#34A853]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1E7E34]"
                          >
                            {item}
                            <button
                              type="button"
                              aria-label={`Retirer la cellule ${item}`}
                              onClick={() =>
                                setVolForm((prev) => ({ ...prev, cellules: prev.cellules.filter((x) => x !== item) }))
                              }
                              className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[13px] leading-none hover:bg-black/10"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                      Événements encadrés (Agenda)
                    </label>
                    <select
                      value=""
                      aria-label="Événements encadrés (Agenda)"
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setVolForm((prev) =>
                          prev.eventIds.includes(val) ? prev : { ...prev, eventIds: [...prev.eventIds, val] }
                        );
                      }}
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#202124] focus:border-[#4285F4] focus:outline-none"
                    >
                      <option value="">Choisir un événement...</option>
                      {data.events
                        .filter((ev) => !volForm.eventIds.includes(ev.id))
                        .map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.title} ({ev.date})
                          </option>
                        ))}
                    </select>
                    {volForm.eventIds.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {volForm.eventIds.map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-full border border-[#F9AB00]/40 bg-[#F9AB00]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5A00]"
                          >
                            {(() => {
                              const ev = data.events.find((e) => e.id === item);
                              return ev ? `${ev.title} (${ev.date})` : "Événement supprimé";
                            })()}
                            <button
                              type="button"
                              aria-label={"Retirer cet événement"}
                              onClick={() =>
                                setVolForm((prev) => ({ ...prev, eventIds: prev.eventIds.filter((x) => x !== item) }))
                              }
                              className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[13px] leading-none hover:bg-black/10"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Bio courte"
                    value={volForm.bio}
                    onChange={(e) => setVolForm({ ...volForm, bio: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Contribution principale"
                    value={volForm.contribution}
                    onChange={(e) => setVolForm({ ...volForm, contribution: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingVolId ? "Mettre à jour" : "Ajouter le bénévole"}
                </button>
              </form>

              <DataTableShell
                title="Bénévoles & Organisateurs"
                count={filteredVolunteers.length}
                search={volSearch}
                onSearchChange={setVolSearch}
                searchPlaceholder="Rechercher nom, rôle, cellule..."
                page={volPage}
                totalPages={Math.max(1, Math.ceil(filteredVolunteers.length / PAGE_SIZE))}
                onPageChange={setVolPage}
                filters={
                  <select
                    value={volCelluleFilter}
                    onChange={(e) => {
                      setVolCelluleFilter(e.target.value);
                      setVolPage(1);
                    }}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">Toutes cellules</option>
                    {celluleOptions.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Membre</th>
                      <th className="px-4 py-3 font-bold">Rôles &amp; Cellules</th>
                      <th className="px-4 py-3 font-bold">Événements encadrés</th>
                      <th className="px-4 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE4ED]">
                    {filteredVolunteers
                      .slice((volPage - 1) * PAGE_SIZE, volPage * PAGE_SIZE)
                      .map((v) => {
                        const roles = v.roles?.length ? v.roles : [v.role];
                        const cels = v.cellules?.length ? v.cellules : [v.cellule];
                        const linkedEvs = (v.eventIds || [])
                          .map((id) => data.events.find((e) => e.id === id))
                          .filter(Boolean) as AdminEvent[];
                        return (
                          <tr key={v.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={v.photo}
                                  alt={v.name}
                                  className="h-9 w-9 rounded-full object-cover border border-[#DFE4ED]"
                                />
                                <div>
                                  <p className="font-bold text-[#161519]">{v.name}</p>
                                  <p className="text-[11px] text-[#5F6368]">{v.editions.join(", ")}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {roles.map((r) => (
                                  <span key={r} className="rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#1A56DB]">
                                    {r}
                                  </span>
                                ))}
                                {cels.map((c) => (
                                  <span key={c} className="rounded-full bg-[#FEF7E0] px-2 py-0.5 text-[10px] font-bold text-[#B06000]">
                                    {c}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {linkedEvs.length > 0 ? (
                                  linkedEvs.map((ev) => (
                                    <span key={ev.id} className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#137333]">
                                      {ev.title}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[#5F6368]">—</span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingVolId(v.id);
                                  setVolForm({
                                    name: v.name,
                                    role: v.role,
                                    cellule: v.cellule,
                                    editions: v.editions.join(", "),
                                    bio: v.bio || "",
                                    contribution: v.contribution,
                                    photo: v.photo,
                                    roles: v.roles || [v.role],
                                    cellules: v.cellules || [v.cellule],
                                    eventIds: v.eventIds || [],
                                  });
                                }}
                                className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold"
                              >
                                <Edit3 className="h-3 w-3" />
                                Éditer
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  persist(
                                    { ...data, volunteers: data.volunteers.filter((x) => x.id !== v.id) },
                                    "Bénévole supprimé."
                                  )
                                }
                                className="inline-flex items-center rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2 py-1 text-[#C5221F]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </DataTableShell>
            </div>
          )}

          {/* GOODIES TABLE */}
          {tab === "goodies" && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newGoodie.name.trim()) return;
                  const g = {
                    id: "goodie-" + Date.now(),
                    name: newGoodie.name.trim(),
                    category: newGoodie.category,
                    priceLabel: newGoodie.priceLabel,
                    promoPriceLabel: newGoodie.promoPriceLabel,
                    onPromo: newGoodie.onPromo,
                    status: newGoodie.status,
                    sizes: ["S", "M", "L", "XL"],
                    description: newGoodie.name.trim(),
                    image:
                      newGoodie.image.trim() ||
                      "https://devfest-beta.vercel.app/images/goodies/tshirt-devfest.webp",
                  };
                  persist({ ...data, goodies: [g, ...data.goodies] }, "Article ajouté à la boutique.");
                  setNewGoodie({
                    name: "",
                    category: "Textile",
                    priceLabel: "5 000 F CFA",
                    promoPriceLabel: "",
                    onPromo: false,
                    image: "",
                    status: "Disponible",
                  });
                }}
                className="rounded-2xl border border-[#DFE4ED] bg-white p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="Nom de l'article *"
                  value={newGoodie.name}
                  onChange={(e) => setNewGoodie({ ...newGoodie, name: e.target.value })}
                  className="lg:col-span-2 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Prix normal"
                  value={newGoodie.priceLabel}
                  onChange={(e) => setNewGoodie({ ...newGoodie, priceLabel: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Prix promo (optionnel)"
                  value={newGoodie.promoPriceLabel}
                  onChange={(e) =>
                    setNewGoodie({
                      ...newGoodie,
                      promoPriceLabel: e.target.value,
                      onPromo: Boolean(e.target.value.trim()),
                    })
                  }
                  className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                />
                <select
                  value={newGoodie.category}
                  onChange={(e) => setNewGoodie({ ...newGoodie, category: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="Textile">Textile</option>
                  <option value="Accessoire">Accessoire</option>
                  <option value="Papeterie">Papeterie</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter
                </button>
              </form>

              <DataTableShell
                title="Boutique Goodies"
                count={filteredGoodies.length}
                search={goodieSearch}
                onSearchChange={setGoodieSearch}
                searchPlaceholder="Rechercher un article..."
                page={goodiePage}
                totalPages={Math.max(1, Math.ceil(filteredGoodies.length / PAGE_SIZE))}
                onPageChange={setGoodiePage}
                filters={
                  <select
                    value={goodieCatFilter}
                    onChange={(e) => {
                      setGoodieCatFilter(e.target.value);
                      setGoodiePage(1);
                    }}
                    className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">Toutes catégories</option>
                    <option value="Textile">Textile</option>
                    <option value="Accessoire">Accessoire</option>
                    <option value="Papeterie">Papeterie</option>
                  </select>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Article</th>
                      <th className="px-4 py-3 font-bold">Catégorie</th>
                      <th className="px-4 py-3 font-bold">Prix / Promo</th>
                      <th className="px-4 py-3 font-bold">Statut</th>
                      <th className="px-4 py-3 font-bold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE4ED]">
                    {filteredGoodies
                      .slice((goodiePage - 1) * PAGE_SIZE, goodiePage * PAGE_SIZE)
                      .map((g) => (
                        <tr key={g.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={g.image}
                                alt={g.name}
                                className="h-10 w-10 rounded-lg object-cover border border-[#DFE4ED]"
                              />
                              <span className="font-bold text-[#161519]">{g.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">{g.category}</td>
                          <td className="px-4 py-3">
                            {g.onPromo && g.promoPriceLabel ? (
                              <div className="flex items-center gap-1.5">
                                <span className="line-through text-[#5F6368]">{g.priceLabel}</span>
                                <span className="rounded-full bg-[#FCE8E6] px-2 py-0.5 font-bold text-[#C5221F]">
                                  {g.promoPriceLabel}
                                </span>
                              </div>
                            ) : (
                              <span className="font-semibold">{g.priceLabel}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                              {g.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                persist(
                                  { ...data, goodies: data.goodies.filter((x) => x.id !== g.id) },
                                  "Article supprimé."
                                )
                              }
                              className="inline-flex items-center rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2 py-1 text-[#C5221F]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </DataTableShell>
            </div>
          )}

          {/* CALLS & CANDIDATURES */}
          {tab === "calls" && (
            <CallsManager
              calls={data.calls}
              applications={data.applications}
              whatsappCommunityUrl={
                data.settings.whatsappCommunityUrl ||
                "https://chat.whatsapp.com/GdgLomeCommunity2027"
              }
              decisionTemplates={data.decisionTemplates}
              onUpdateWhatsappUrl={(url) =>
                persist(
                  { ...data, settings: { ...data.settings, whatsappCommunityUrl: url } },
                  "Lien WhatsApp communautaire mis à jour."
                )
              }
              onUpdateCall={(updated: AdminCallConfig) => {
                const next: AdminDataBundle = {
                  ...data,
                  calls: data.calls.map((c) => (c.type === updated.type ? updated : c)),
                };
                setData(next);
                saveLocalAdminData(next);
                void syncCallToApi(updated, "Configuration du Call mise à jour.");
              }}
              onUpdateTemplates={(tpl: DecisionTemplates) =>
                persist(
                  { ...data, decisionTemplates: tpl },
                  "Modèles d'emails Retenu / Recalé enregistrés."
                )
              }
              onDecideApplication={handleDecideApplication}
              sponsoring={{
                sponsorDeckUrl:
                  data.settings.sponsorDeckUrl ?? DEFAULT_SPONSOR_DECK_URL,
                sponsorDeckEnabled: data.settings.sponsorDeckEnabled ?? true,
                sponsorTiers: data.settings.sponsorTiers ?? DEFAULT_SPONSOR_TIERS,
              }}
              onUpdateSponsoring={(value) =>
                persist(
                  { ...data, settings: { ...data.settings, ...value } },
                  "Dossier de sponsoring et grille tarifaire mis à jour."
                )
              }
            />
          )}

          {/* NEWSLETTER CHAT / MAILERLITE */}
          {tab === "newsletter" && (
            <NewsletterChat
              subscribers={data.newsletterSubscribers}
              broadcasts={data.newsletterBroadcasts}
              mailerLite={data.mailerLite}
              onUploadImage={handleUploadImage}
              onImportSubscribers={(rows) => {
                const existing = new Set(data.newsletterSubscribers.map((s) => s.email.toLowerCase()));
                const today = new Date().toISOString().slice(0, 10);
                const added = rows
                  .filter((r) => !existing.has(r.email.toLowerCase()))
                  .map((r, i) => ({
                    id: "sub-" + Date.now() + "-" + i,
                    email: r.email.toLowerCase(),
                    name: r.name,
                    source: "csv" as const,
                    subscribedAt: today,
                    active: true,
                  }));
                persist(
                  {
                    ...data,
                    newsletterSubscribers: [...added, ...data.newsletterSubscribers],
                  },
                  added.length + " nouveaux abonnés importés depuis le CSV (doublons ignorés)."
                );
              }}
              onDeleteSubscriber={(id) =>
                persist(
                  {
                    ...data,
                    newsletterSubscribers: data.newsletterSubscribers.filter((s) => s.id !== id),
                  },
                  "Abonné retiré."
                )
              }
              onSendBroadcast={handleSendBroadcast}
              onUpdateMailerLite={(cfg: MailerLiteConfig) =>
                persist({ ...data, mailerLite: cfg }, "Configuration MailerLite sauvegardée.")
              }
            />
          )}

          {/* ARCHIVES */}
          {tab === "archives" && (
            <div className="grid gap-4 md:grid-cols-2">
              {data.archives.map((arc) => (
                <div key={arc.year} className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-2">
                  <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#1A56DB]">
                    Édition {arc.year}
                  </span>
                  <h3 className="text-base font-bold text-[#161519]">{arc.title}</h3>
                  <p className="text-xs font-semibold text-[#4285F4]">{arc.theme}</p>
                  <p className="text-xs text-[#5F6368]">{arc.summary}</p>
                  <p className="text-xs font-bold text-[#34A853]">
                    {arc.attendees} participants · {arc.speakersCount} speakers
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* AUTOMATIONS & J- POSTERS */}
          {tab === "automations" && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {data.automations.map((rule) => (
                  <div key={rule.id} className="rounded-2xl border border-[#DFE4ED] bg-white p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#161519]">{rule.name}</p>
                        <p className="text-[11px] text-[#5F6368]">{rule.template_subject}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = data.automations.map((r) =>
                            r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                          );
                          persist({ ...data, automations: next }, "Règle mise à jour.");
                        }}
                        className={
                          "rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
                          (rule.enabled ? "bg-[#E6F4EA] text-[#137333]" : "bg-[#FCE8E6] text-[#C5221F]")
                        }
                      >
                        {rule.enabled ? "Actif" : "Inactif"}
                      </button>
                    </div>

                    {rule.trigger_type === "event_j_minus" && (
                      <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <label className="inline-flex items-center gap-1.5 font-semibold">
                            <input
                              type="checkbox"
                              checked={Boolean(rule.require_poster)}
                              onChange={(e) => {
                                const next = data.automations.map((r) =>
                                  r.id === rule.id ? { ...r, require_poster: e.target.checked } : r
                                );
                                persist({ ...data, automations: next });
                              }}
                            />
                            Attendre l&apos;affiche avant envoi
                          </label>
                          <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-[#4285F4] px-2.5 py-1 text-[11px] font-bold text-white">
                            <Upload className="h-3 w-3" />
                            Affiche
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  const url = await handleUploadImage(f);
                                  const next = data.automations.map((r) =>
                                    r.id === rule.id ? { ...r, poster_url: url } : r
                                  );
                                  persist({ ...data, automations: next }, "Affiche J- ajoutée.");
                                }
                              }}
                            />
                          </label>
                        </div>
                        {rule.poster_url && (
                          <img
                            src={rule.poster_url}
                            alt="Affiche rappel"
                            className="h-24 w-full rounded-lg object-cover border border-[#DFE4ED]"
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Event Internal Registrations Modal */}
      {regsModalEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#4285F4]">Inscriptions internes</p>
                <h3 className="text-base font-bold text-[#161519]">{regsModalEvent.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewRegsEvtId(null)}
                className="rounded-lg p-1 text-[#5F6368] hover:bg-[#F1F3F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {regsModalList.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#5F6368]">
                Aucun inscrit enregistré via le formulaire intégré pour cet événement.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#DFE4ED]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#DFE4ED] text-[11px] uppercase text-[#5F6368]">
                    <tr>
                      <th className="px-3 py-2 font-bold">Nom</th>
                      <th className="px-3 py-2 font-bold">Email</th>
                      <th className="px-3 py-2 font-bold">Téléphone</th>
                      <th className="px-3 py-2 font-bold">Organisation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE4ED]">
                    {regsModalList.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-bold">{r.fullName}</td>
                        <td className="px-3 py-2 text-[#4285F4]">{r.email}</td>
                        <td className="px-3 py-2">{r.phone}</td>
                        <td className="px-3 py-2">{r.organization || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewRegsEvtId(null)}
                className="rounded-xl bg-[#111318] px-4 py-2 text-xs font-bold text-white"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
