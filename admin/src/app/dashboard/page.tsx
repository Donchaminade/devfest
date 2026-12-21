"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Award,
  BarChart3,
  Layers,
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Handshake,
  Film,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Mic,
  MousePointerClick,
  PackageSearch,
  QrCode,
  ChevronRight,
  Play,
  Plus,
  ScrollText,
  Shield,
  Scale,
  Wrench,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Upload,
  KeyRound,
  Users,
  X,
  MessageCircle,
  TrendingUp,
} from "lucide-react";
import {
  API_URL,
  AdminCallApplication,
  AdminCallConfig,
  AdminDataBundle,
  AdminEvent,
  AdminVolunteer,
  AdminSpeaker,
  AdminSponsorItem,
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
import { SponsorsManager } from "@/components/SponsorsManager";
import { ContactManager } from "@/components/ContactManager";
import { ImpactManager } from "@/components/ImpactManager";
import { LegalPagesManager } from "@/components/LegalPagesManager";
import {
  MaintenanceManager,
  MaintenanceWarningBanner,
  fetchMaintenance,
  type MaintenanceFields,
} from "@/components/MaintenanceManager";
import { LostFoundManager } from "@/components/LostFoundManager";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { EditionsManager } from "@/components/EditionsManager";
import { PromoCodesManager } from "@/components/PromoCodesManager";
import OrdersManager from "@/components/OrdersManager";
import { AutomationsManager } from "@/components/AutomationsManager";
import { CallsManager } from "@/components/CallsManager";
import { CertificatesManager } from "@/components/CertificatesManager";
import { CheckinManager } from "@/components/CheckinManager";
import { NewsletterChat } from "@/components/NewsletterChat";
import { OnOffRadio, StatusBadge } from "@/components/OnOffRadio";
import { AdminUsersManager } from "@/components/AdminUsersManager";
import { AuditAccessDenied, AuditLogsManager } from "@/components/AuditLogsManager";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { confirmAction, confirmDelete, confirmRejectionEmail } from "@/lib/swal";
import {
  ADMIN_ROLE_META,
  AdminUserProfile,
  DEFAULT_SUPER_ADMIN_USER,
  clearStoredAdminUser,
  getStoredAdminUser,
  getUserInitials,
  hasPermission,
  isCheckinOnlyUser,
  normalizeAdminUser,
  saveStoredAdminUser,
} from "@/lib/rbac";

type SectionTab =
  | "overview"
  | "analytics"
  | "ctas"
  | "legal"
  | "maintenance"
  | "contact"
  | "impact"
  | "events"
  | "checkin"
  | "speakers"
  | "sponsors"
  | "gallery"
  | "volunteers"
  | "certificates"
  | "goodies"
  | "calls"
  | "newsletter"
  | "archives"
  | "editions"
  | "lost-found"
  | "automations"
  | "users"
  | "audit-logs";

const NAV_GROUPS: {
  title: string;
  items: { id: SectionTab; label: string; icon: React.ElementType; badge?: boolean; contactBadge?: boolean }[];
}[] = [
  {
    title: "PILOTAGE",
    items: [
      { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
      { id: "analytics", label: "Statistiques", icon: BarChart3 },
      { id: "ctas", label: "Boutons CTA & Liens", icon: MousePointerClick },
      { id: "legal", label: "Mentions légales & Confidentialité", icon: Scale },
      { id: "maintenance", label: "Mode maintenance", icon: Wrench },
      { id: "contact", label: "Contact & Réseaux", icon: MessageCircle, contactBadge: true },
      { id: "impact", label: "Impact communautaire", icon: TrendingUp },
    ],
  },
  {
    title: "CONTENU & COMMUNAUTÉ",
    items: [
      { id: "events", label: "Événements & Agenda", icon: Calendar },
      { id: "checkin", label: "Participants & Check-in", icon: QrCode },
      { id: "speakers", label: "Speakers", icon: Mic },
      { id: "sponsors", label: "Sponsors & Partenaires", icon: Handshake },
      { id: "gallery", label: "Galerie Médias", icon: ImageIcon },
      { id: "volunteers", label: "Bénévoles", icon: Users },
      { id: "certificates", label: "Attestations PDF", icon: Award },
      { id: "goodies", label: "Boutique Goodies", icon: ShoppingBag },
      { id: "editions", label: "Éditions", icon: Layers },
      { id: "archives", label: "Archives DevFest", icon: Archive },
      { id: "lost-found", label: "Objets perdus", icon: PackageSearch },
    ],
  },
  {
    title: "RECRUTEMENT & DIFFUSION",
    items: [
      { id: "calls", label: "Calls & Candidatures", icon: Megaphone, badge: true },
      { id: "newsletter", label: "Newsletter & Alertes", icon: Mail },
    ],
  },
  {
    title: "CONTRÔLE",
    items: [
      { id: "automations", label: "Automatisations & J-", icon: Bell },
      { id: "users", label: "Utilisateurs & Rôles", icon: Shield },
      { id: "audit-logs", label: "Journal d'activité", icon: ScrollText },
    ],
  },
];

const TAB_LABELS: Record<SectionTab, string> = {
  impact: "Impact communautaire",
  overview: "Vue d'ensemble",
  analytics: "Statistiques",
  ctas: "Boutons CTA & Inscriptions",
  legal: "Mentions légales & Confidentialité",
  maintenance: "Mode maintenance",
  contact: "Contact & Réseaux",
  events: "Événements & Agenda",
  checkin: "Participants & Check-in",
  speakers: "Speakers par événement",
  sponsors: "Sponsors & Partenaires",
  gallery: "Galerie Photos & Vidéos",
  volunteers: "Bénévoles & Équipe",
  certificates: "Attestations PDF (Participants & Bénévoles)",
  goodies: "Boutique Goodies",
  calls: "Calls & Candidatures",
  newsletter: "Newsletter (Hostinger natif + MailerLite)",
  editions: "Éditions · Cycle de vie",
  archives: "Archives DevFest",
  "lost-found": "Objets perdus & trouvés",
  automations: "Automatisations & J-",
  users: "Utilisateurs Admin & Rôles",
  "audit-logs": "Journal d'activité",
};

const PAGE_SIZE = 6;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function normalizeAdminEvent(
  raw: Record<string, unknown>,
  idx: number,
  local?: AdminEvent
): AdminEvent {
  const str = (v: unknown, fallback = "") =>
    v === null || v === undefined || v === "" ? fallback : String(v);
  const bool = (v: unknown, fallback: boolean) => {
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    if (typeof v === "string") return ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());
    return fallback;
  };
  const id = str(raw.id, local?.id ?? `evt-${idx + 1}`);
  const status = str(raw.status, local?.status ?? "upcoming") === "past" ? "past" : "upcoming";
  const modeRaw = str(raw.registrationMode ?? raw.registration_mode, local?.registrationMode ?? "");
  const capacityRaw = raw.capacity ?? local?.capacity;
  const capacity =
    capacityRaw === null || capacityRaw === undefined || capacityRaw === ""
      ? undefined
      : Number(capacityRaw);
  const maxCapRaw = raw.maxCapacity ?? raw.max_capacity ?? local?.maxCapacity;
  const maxCapacity =
    maxCapRaw === null || maxCapRaw === undefined || maxCapRaw === "" || Number(maxCapRaw) <= 0
      ? null
      : Number(maxCapRaw);
  const daysRaw = Number(raw.daysCount ?? raw.days_count ?? local?.daysCount ?? 1);
  const daysCount = Number.isFinite(daysRaw) && daysRaw >= 1 ? Math.min(14, Math.floor(daysRaw)) : 1;
  const waitlistCount = Number(raw.waitlistCount ?? raw.waitlist_count ?? local?.waitlistCount ?? 0) || 0;
  const certsRaw = raw.certificatesEnabled ?? raw.certificates_enabled;
  const certificatesEnabled = certsRaw === undefined || certsRaw === null ? (local?.certificatesEnabled ?? true) : bool(certsRaw, true);
  const remRaw = raw.remainingSpots ?? raw.remaining_spots;
  const remainingSpots =
    remRaw === null || remRaw === undefined || remRaw === "" ? null : Number(remRaw);
  return {
    ...(local ?? {}),
    id,
    slug: str(raw.slug, local?.slug ?? id),
    title: str(raw.title, local?.title ?? "Événement GDG Lomé"),
    subtitle: str(raw.subtitle, local?.subtitle ?? "") || undefined,
    category: str(raw.category, local?.category ?? "Meetup"),
    date: str(raw.date ?? raw.event_date, local?.date ?? "").slice(0, 10),
    startTime: str(raw.startTime ?? raw.start_time, local?.startTime ?? "09:00").slice(0, 5),
    endTime: str(raw.endTime ?? raw.end_time, local?.endTime ?? "16:00").slice(0, 5),
    venue: str(raw.venue, local?.venue ?? "Lomé, Togo"),
    address: str(raw.address, local?.address ?? "") || undefined,
    capacity: capacity !== undefined && Number.isFinite(capacity) ? capacity : undefined,
    maxCapacity,
    daysCount,
    waitlistCount,
    remainingSpots,
    certificatesEnabled,
    format: str(raw.format, local?.format ?? "Présentiel"),
    description: str(raw.description, local?.description ?? ""),
    status,
    registrationMode: modeRaw === "internal" ? "internal" : modeRaw === "external" ? "external" : local?.registrationMode ?? "external",
    registrationUrl: str(raw.registrationUrl ?? raw.registration_url, local?.registrationUrl ?? ""),
    registrationLabel: str(raw.registrationLabel ?? raw.registration_label, local?.registrationLabel ?? "S'inscrire"),
    registrationActive: bool(raw.registrationActive ?? raw.registration_active, local?.registrationActive ?? status === "upcoming"),
    image: str(raw.image ?? raw.coverImage ?? raw.cover_image, local?.image ?? ""),
    featured: bool(raw.featured, local?.featured ?? false),
  };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [tab, setTabState] = useState<SectionTab>("overview");
  // Mode maintenance du site public : bandeau d'avertissement en haut de la console tant qu'il est actif.
  const [maintenanceState, setMaintenanceState] = useState<MaintenanceFields | null>(null);
  // Messages de contact non lus (badge « Contact & Réseaux »).
  const [contactUnread, setContactUnread] = useState(0);
  const [maintenanceDisabling, setMaintenanceDisabling] = useState(false);
  // Navigation synchronisée avec ?section=… : un accès direct par URL reste possible et passe par le même contrôle de permission.
  const setTab = useCallback((next: SectionTab) => {
    setTabState(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "overview") url.searchParams.delete("section");
      else url.searchParams.set("section", next);
      window.history.replaceState(window.history.state, "", url.toString());
    }
  }, []);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("section");
    if (requested && Object.prototype.hasOwnProperty.call(TAB_LABELS, requested)) {
      setTabState(requested as SectionTab);
    }
  }, []);
  const [mobileMenu, setMobileMenu] = useState(false);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);

  // On short screens the nav scrolls internally: keep the active item in view.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      [desktopNavRef.current, mobileNavRef.current].forEach((nav) => {
        const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
        if (nav && active && nav.scrollHeight > nav.clientHeight) {
          active.scrollIntoView({ block: "nearest" });
        }
      });
    });
    return () => window.cancelAnimationFrame(id);
  }, [tab, mobileMenu]);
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
    maxCapacity: "",
    daysCount: "1",
    certificatesEnabled: true,
    status: "upcoming" as "upcoming" | "past",
    registrationMode: "internal" as "external" | "internal",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    image: "",
    featured: true,
    notifySubscribers: true,
  });
  const [evtSearch, setEvtSearch] = useState("");
  const [evtStatusFilter, setEvtStatusFilter] = useState("all");
  const [evtPage, setEvtPage] = useState(1);
  const [viewRegsEvtId, setViewRegsEvtId] = useState<string | null>(null);

  // Gallery form & table state (Photos + Vidéos par liens)
  const [galMediaTab, setGalMediaTab] = useState<"photo" | "video">("photo");
  const [newPhoto, setNewPhoto] = useState({ src: "", caption: "", edition: "DevFest 2026" });
  const [newVideo, setNewVideo] = useState({
    caption: "",
    description: "",
    videoUrl: "",
    src: "",
    edition: "DevFest 2026",
  });
  const detectAdminVideo = (url: string) => {
    const u = url.trim();
    const yt = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
    if (yt) return { provider: "youtube", label: "YouTube", thumb: "https://img.youtube.com/vi/" + yt[1] + "/hqdefault.jpg" };
    const drv = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([A-Za-z0-9_-]{10,})/i);
    if (drv) return { provider: "drive", label: "Google Drive", thumb: "https://drive.google.com/thumbnail?id=" + drv[1] + "&sz=w800" };
    if (/vimeo\.com\/(?:video\/)?\d+/i.test(u)) return { provider: "vimeo", label: "Vimeo", thumb: "" };
    return { provider: "direct", label: "Lien vidéo", thumb: "" };
  };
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
    email: "",
    isCoreTeam: false,
    linkedinUrl: "",
    xUrl: "",
    instagramUrl: "",
    githubUrl: "",
    roles: [] as string[],
    cellules: [] as string[],
    eventIds: [] as string[],
  });
  const [newRoleName, setNewRoleName] = useState("");
  const [newCelluleName, setNewCelluleName] = useState("");
  const [volSearch, setVolSearch] = useState("");
  const [volCelluleFilter, setVolCelluleFilter] = useState("all");
  const [volPage, setVolPage] = useState(1);

  const [goodiesSubTab, setGoodiesSubTab] = useState<"catalog" | "promos" | "orders">("catalog");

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
  const [currentUser, setCurrentUser] = useState<AdminUserProfile>(
    () => getStoredAdminUser() ?? DEFAULT_SUPER_ADMIN_USER
  );
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const mustChangePassword = Boolean(API_URL && currentUser.mustChangePassword);

  const canAccessSection = (id: SectionTab, u: AdminUserProfile): boolean => {
    // Strict role-filtered sidebar for Check-in volunteers: ONLY Participants & Check-in!
    if (isCheckinOnlyUser(u)) {
      return id === "checkin";
    }
    if (id === "overview" || id === "analytics") return true;
    if (u.role === "super_admin") return true;
    if (id === "users") return false;
    if (id === "audit-logs") return hasPermission(u, "view_audit_logs");
    if (id === "ctas") return hasPermission(u, "manage_settings");
    if (id === "legal") return hasPermission(u, "manage_settings") || u.role === "viewer";
    if (id === "maintenance") return hasPermission(u, "manage_settings");
    if (id === "contact") return hasPermission(u, "manage_settings") || u.role === "viewer";
    if (id === "impact") return hasPermission(u, "manage_settings") || hasPermission(u, "manage_archives") || hasPermission(u, "manage_events") || u.role === "viewer";
    if (id === "automations") return hasPermission(u, "manage_automations");
    if (u.role === "viewer") return true;
    if (id === "events") return hasPermission(u, "manage_events");
    if (id === "checkin") return hasPermission(u, "manage_checkin") || hasPermission(u, "manage_events");
    if (id === "speakers") return hasPermission(u, "manage_speakers");
    if (id === "sponsors") return hasPermission(u, "manage_sponsors");
    if (id === "gallery") return hasPermission(u, "manage_gallery");
    if (id === "volunteers") return hasPermission(u, "manage_volunteers");
    if (id === "certificates") return hasPermission(u, "manage_volunteers") || hasPermission(u, "manage_events");
    if (id === "goodies") return hasPermission(u, "manage_goodies");
    if (id === "archives") return hasPermission(u, "manage_archives");
    if (id === "editions") return hasPermission(u, "manage_archives") || hasPermission(u, "manage_events");
    if (id === "lost-found") return hasPermission(u, "manage_events");
    if (id === "calls") return hasPermission(u, "manage_calls");
    if (id === "newsletter") return hasPermission(u, "manage_newsletter");
    return false;
  };

  const visibleNavGroups = useMemo(() => {
    return NAV_GROUPS.map((grp) => ({
      ...grp,
      items: grp.items.filter((item) => canAccessSection(item.id, currentUser)),
    })).filter((grp) => grp.items.length > 0);
  }, [currentUser]);

  const isReadOnlyUser = currentUser.role === "viewer";

  useEffect(() => {
    if (isCheckinOnlyUser(currentUser)) {
      if (tab !== "checkin") {
        setTab("checkin");
      }
      return;
    }
    if (!canAccessSection(tab, currentUser)) {
      const firstAllowed = visibleNavGroups[0]?.items[0]?.id;
      if (firstAllowed && firstAllowed !== tab) {
        setTab(firstAllowed);
      }
    }
  }, [currentUser, tab, setTab, visibleNavGroups]);

  const authHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    };
  };

  const syncSettingsToApi = async (nextSettings: AdminDataBundle["settings"]) => {
    if (!API_URL) return;
    setApiSyncStatus("syncing");
    try {
      const res = await fetch(API_URL + "/settings", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(nextSettings),
      });
      if (res.status === 401) {
        localStorage.removeItem("gdg-admin-token");
        router.replace("/");
        return;
      }
      setApiSyncStatus(res.ok ? "connected" : "error");
    } catch {
      setApiSyncStatus("error");
    }
  };

  const syncCallToApi = async (updatedCall: AdminCallConfig) => {
    if (!API_URL) return;
    setApiSyncStatus("syncing");
    try {
      const res = await fetch(API_URL + "/admin/calls/" + encodeURIComponent(updatedCall.type), {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(updatedCall),
      });
      if (res.status === 401) {
        localStorage.removeItem("gdg-admin-token");
        router.replace("/");
        return;
      }
      setApiSyncStatus(res.ok ? "connected" : "error");
    } catch {
      setApiSyncStatus("error");
    }
  };


  const syncSponsorToApi = async (sponsor: AdminSponsorItem, isEdit: boolean) => {
    if (!API_URL) return;
    setApiSyncStatus("syncing");
    try {
      const res = await fetch(
        isEdit
          ? API_URL + "/sponsors/" + encodeURIComponent(sponsor.id)
          : API_URL + "/sponsors",
        {
          method: isEdit ? "PUT" : "POST",
          headers: authHeaders(),
          body: JSON.stringify(sponsor),
        }
      );
      if (res.status === 401) {
        localStorage.removeItem("gdg-admin-token");
        router.replace("/");
        return;
      }
      setApiSyncStatus(res.ok ? "connected" : "error");
    } catch {
      setApiSyncStatus("error");
    }
  };

  const deleteSponsorFromApi = async (id: string) => {
    if (!API_URL) return;
    setApiSyncStatus("syncing");
    try {
      const res = await fetch(API_URL + "/sponsors/" + encodeURIComponent(id), {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.status === 401) {
        localStorage.removeItem("gdg-admin-token");
        router.replace("/");
        return;
      }
      setApiSyncStatus(res.ok ? "connected" : "error");
    } catch {
      setApiSyncStatus("error");
    }
  };

  // Envoi générique vers l'API Hostinger (source de vérité du site public)
  const syncToApi = async (
    path: string,
    method: "POST" | "PUT" | "DELETE",
    body?: unknown
  ): Promise<{ ok: boolean; data: Record<string, unknown> | null }> => {
    if (!API_URL) return { ok: false, data: null };
    setApiSyncStatus("syncing");
    try {
      const res = await fetch(API_URL + path, {
        method,
        headers: authHeaders(),
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 401) {
        localStorage.removeItem("gdg-admin-token");
        router.replace("/");
        return { ok: false, data: null };
      }
      const json = await res.json().catch(() => null);
      setApiSyncStatus(res.ok ? "connected" : "error");
      if (!res.ok) {
        notify(
          "Enregistrement local effectué, mais la synchronisation avec le site public a échoué" +
            (json?.error ? " : " + String(json.error) : ".")
        );
      }
      return { ok: res.ok, data: json?.data ?? null };
    } catch {
      setApiSyncStatus("error");
      notify("Enregistrement local effectué, mais l'API du site public est injoignable.");
      return { ok: false, data: null };
    }
  };

  const speakerPayload = (spk: AdminSpeaker) => ({
    id: spk.id,
    eventId: spk.eventId,
    name: spk.name,
    role: spk.role,
    company: spk.company,
    topic: spk.topic,
    timeSlot: spk.timeSlot,
    bio: spk.bio,
    photo: spk.photo,
  });

  useEffect(() => {
    const token = localStorage.getItem("gdg-admin-token");
    if (!token) {
      router.replace("/");
      return;
    }
    const loaded = loadLocalAdminData();
    setData(loaded);

    if (!API_URL) return;

    let cancelled = false;
    (async () => {
      try {
        const headers = {
          Accept: "application/json",
          Authorization: "Bearer " + token,
        };
        const [
          meRes,
          settingsRes,
          callsRes,
          appsRes,
          sponsorsRes,
          eventsRes,
          subsRes,
          bcsRes,
          speakersRes,
          volunteersRes,
          goodiesRes,
          archivesRes,
          galleryRes,
          automationsRes,
        ] = await Promise.all([
          fetch(API_URL + "/auth/me", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/settings", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/calls", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/admin/applications", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/sponsors", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/events", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/admin/newsletter/subscribers", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/admin/newsletter/broadcasts", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/speakers", { cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/volunteers", { headers, cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/goodies", { cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/archives", { cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/gallery", { cache: "no-store" }).catch(() => null),
          fetch(API_URL + "/automations", { headers, cache: "no-store" }).catch(() => null),
        ]);

        if (cancelled) return;
        if ((meRes && (meRes.status === 401 || meRes.status === 403)) || (appsRes && appsRes.status === 401)) {
          localStorage.removeItem("gdg-admin-token");
          clearStoredAdminUser();
          router.replace("/");
          return;
        }
        if (meRes && meRes.ok) {
          const meJson = await meRes.json().catch(() => null);
          if (meJson?.data?.user) {
            const freshUser = normalizeAdminUser(meJson.data.user);
            setCurrentUser(freshUser);
            saveStoredAdminUser(freshUser);
          }
        }

        const settingsJson = settingsRes && settingsRes.ok ? await settingsRes.json().catch(() => null) : null;
        const callsJson = callsRes && callsRes.ok ? await callsRes.json().catch(() => null) : null;
        const appsJson = appsRes && appsRes.ok ? await appsRes.json().catch(() => null) : null;
        const sponsorsJson = sponsorsRes && sponsorsRes.ok ? await sponsorsRes.json().catch(() => null) : null;
        const eventsJson = eventsRes && eventsRes.ok ? await eventsRes.json().catch(() => null) : null;
        const subsJson = subsRes && subsRes.ok ? await subsRes.json().catch(() => null) : null;
        const bcsJson = bcsRes && bcsRes.ok ? await bcsRes.json().catch(() => null) : null;
        const speakersJson = speakersRes && speakersRes.ok ? await speakersRes.json().catch(() => null) : null;
        const volunteersJson = volunteersRes && volunteersRes.ok ? await volunteersRes.json().catch(() => null) : null;
        const goodiesJson = goodiesRes && goodiesRes.ok ? await goodiesRes.json().catch(() => null) : null;
        const archivesJson = archivesRes && archivesRes.ok ? await archivesRes.json().catch(() => null) : null;
        const galleryJson = galleryRes && galleryRes.ok ? await galleryRes.json().catch(() => null) : null;
        const automationsJson = automationsRes && automationsRes.ok ? await automationsRes.json().catch(() => null) : null;

        if (cancelled) return;

        setData((prev) => {
          const remoteSettings = settingsJson?.data;
          const remoteCalls = Array.isArray(callsJson?.data) ? callsJson.data : null;
          const remoteApps = Array.isArray(appsJson?.data) ? appsJson.data : null;
          const remoteSponsors = Array.isArray(sponsorsJson?.data) ? sponsorsJson.data : null;
          const remoteEvents = Array.isArray(eventsJson?.data) ? eventsJson.data : null;
          const remoteSubs = Array.isArray(subsJson?.data) ? subsJson.data : null;
          const remoteBcs = Array.isArray(bcsJson?.data) ? bcsJson.data : null;
          const remoteSpeakers = Array.isArray(speakersJson?.data) ? speakersJson.data : null;
          const remoteVolunteers = Array.isArray(volunteersJson?.data) ? volunteersJson.data : null;
          const remoteGoodies = Array.isArray(goodiesJson?.data) ? goodiesJson.data : null;
          const remoteArchives = Array.isArray(archivesJson?.data) ? archivesJson.data : null;
          const remoteGallery = Array.isArray(galleryJson?.data) ? galleryJson.data : null;
          const remoteAutomations = Array.isArray(automationsJson?.data) ? automationsJson.data : null;
          const str = (v: unknown, d = "") => (v === null || v === undefined ? d : String(v));

          const nextSettings = remoteSettings
            ? {
                ...prev.settings,
                ...remoteSettings,
                homeCtas:
                  Array.isArray(remoteSettings.homeCtas) && remoteSettings.homeCtas.length > 0
                    ? remoteSettings.homeCtas
                    : prev.settings.homeCtas,
                sponsorTiers:
                  Array.isArray(remoteSettings.sponsorTiers) && remoteSettings.sponsorTiers.length > 0
                    ? remoteSettings.sponsorTiers
                    : prev.settings.sponsorTiers,
              }
            : prev.settings;

          const nextCalls =
            remoteCalls && remoteCalls.length > 0
              ? prev.calls.map((def) => {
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

          const merged: AdminDataBundle = {
            ...prev,
            settings: nextSettings,
            calls: nextCalls,
            applications: remoteApps ?? prev.applications,
            sponsors: remoteSponsors && remoteSponsors.length > 0 ? remoteSponsors : prev.sponsors,
            newsletterSubscribers: remoteSubs ?? prev.newsletterSubscribers,
            newsletterBroadcasts: remoteBcs ?? prev.newsletterBroadcasts,
            // Speakers : la base peut être vide tant qu'aucun speaker n'a été publié ;
            // dans ce cas on garde la liste locale (publiée à la première modification).
            speakers:
              remoteSpeakers && remoteSpeakers.length > 0
                ? remoteSpeakers.map((r: Record<string, unknown>) => ({
                    id: str(r.id),
                    eventId: str(r.eventId ?? r.event_id),
                    name: str(r.name),
                    role: str(r.role),
                    company: str(r.company),
                    topic: str(r.topic),
                    timeSlot: str(r.timeSlot ?? r.time_slot),
                    bio: str(r.bio),
                    photo: str(r.photo),
                  }))
                : prev.speakers,
            volunteers:
              remoteVolunteers && remoteVolunteers.length > 0
                ? remoteVolunteers.map((r: Record<string, unknown>) => ({
                    id: str(r.id),
                    slug: str(r.slug),
                    name: str(r.name),
                    role: str(r.role),
                    badge: str(r.badge, "Bénévole"),
                    cellule: str(r.cellule, "Organisation"),
                    editions: Array.isArray(r.editions) ? r.editions.map(String) : [],
                    bio: str(r.bio),
                    contribution: str(r.contribution),
                    photo: str(r.photo),
                    roles: Array.isArray(r.roles) ? r.roles.map(String) : undefined,
                    cellules: Array.isArray(r.cellules) ? r.cellules.map(String) : undefined,
                    eventIds: Array.isArray(r.eventIds) ? r.eventIds.map(String) : [],
                    isCoreTeam: Boolean(r.isCoreTeam ?? r.is_core_team),
                    linkedinUrl: str(r.linkedinUrl ?? r.linkedin_url ?? (r.socials as Record<string, unknown> | undefined)?.linkedin),
                    xUrl: str(r.xUrl ?? r.x_url ?? (r.socials as Record<string, unknown> | undefined)?.x),
                    instagramUrl: str(r.instagramUrl ?? r.instagram_url ?? (r.socials as Record<string, unknown> | undefined)?.instagram),
                    githubUrl: str(r.githubUrl ?? r.github_url ?? (r.socials as Record<string, unknown> | undefined)?.github),
                    socials:
                      r.socials && typeof r.socials === "object"
                        ? (r.socials as AdminVolunteer["socials"])
                        : undefined,
                    email: str(r.email),
                  }))
                : prev.volunteers,
            goodies:
              remoteGoodies && remoteGoodies.length > 0
                ? remoteGoodies.map((r: Record<string, unknown>) => ({
                    id: str(r.id),
                    name: str(r.name),
                    category: str(r.category, "Textile"),
                    priceLabel: str(r.priceLabel ?? r.price_label),
                    promoPriceLabel: str(r.promoPriceLabel ?? r.promo_price_label) || undefined,
                    onPromo: Boolean(r.onPromo ?? r.on_promo),
                    status: (str(r.status, "Disponible") as AdminDataBundle["goodies"][number]["status"]),
                    sizes: Array.isArray(r.sizes) ? r.sizes.map(String) : [],
                    description: str(r.description),
                    image: str(r.image),
                  }))
                : prev.goodies,
            archives: remoteArchives && remoteArchives.length > 0 ? (remoteArchives as AdminDataBundle["archives"]) : prev.archives,
            gallery:
              remoteGallery && remoteGallery.length > 0
                ? remoteGallery.map((r: Record<string, unknown>) => ({
                    id: str(r.id),
                    src: str(r.src),
                    caption: str(r.caption),
                    description: str(r.description),
                    edition: str(r.edition, "DevFest 2026"),
                    mediaType: (str(r.mediaType || r.media_type, "photo") === "video" ? "video" : "photo") as "photo" | "video",
                    videoUrl: str(r.videoUrl || r.video_url) || undefined,
                    videoProvider: str(r.videoProvider || r.video_provider) || undefined,
                  }))
                : prev.gallery,
            automations:
              remoteAutomations && remoteAutomations.length > 0
                ? remoteAutomations.map((r: Record<string, unknown>) => ({
                    id: Number(r.id),
                    rule_key: r.rule_key ? str(r.rule_key) : undefined,
                    name: str(r.name),
                    trigger_type: str(r.trigger_type, "event_j_minus"),
                    category: (r.category ? str(r.category) : undefined) as AdminDataBundle["automations"][number]["category"],
                    description: r.description ? str(r.description) : undefined,
                    enabled: Boolean(Number(r.enabled)),
                    days_before: r.days_before === null || r.days_before === undefined ? null : Number(r.days_before),
                    channel: str(r.channel, "email") as AdminDataBundle["automations"][number]["channel"],
                    target: str(r.target),
                    template_subject: str(r.template_subject || r.subject),
                    template_body: str(r.template_body || r.body),
                    cta_label: r.cta_label ? str(r.cta_label) : r.ctaLabel ? str(r.ctaLabel) : null,
                    cta_url: r.cta_url ? str(r.cta_url) : r.ctaUrl ? str(r.ctaUrl) : null,
                    poster_url: r.poster_url ? str(r.poster_url) : r.posterUrl ? str(r.posterUrl) : null,
                    require_poster: Boolean(Number(r.require_poster ?? r.requirePoster ?? 0)),
                    updated_at: r.updated_at ? str(r.updated_at) : null,
                    interval_days:
                      r.interval_days === null || r.interval_days === undefined ? null : Number(r.interval_days),
                    is_recurring: Boolean(r.is_recurring ?? r.isRecurring ?? false),
                    is_countdown: Boolean(r.is_countdown ?? false),
                    last_run_at: r.last_run_at ? str(r.last_run_at) : null,
                    next_run_at: r.next_run_at ? str(r.next_run_at) : null,
                    audience_count: r.audience_count === undefined || r.audience_count === null ? undefined : Number(r.audience_count),
                  }))
                : prev.automations,
            events:
              remoteEvents && remoteEvents.length > 0
                ? remoteEvents.map((raw: Record<string, unknown>, idx: number) => {
                    const local = prev.events.find((x) => x.id === raw.id || x.slug === raw.slug);
                    return normalizeAdminEvent(raw, idx, local);
                  })
                : prev.events,
          };
          saveLocalAdminData(merged);
          return merged;
        });

        setApiSyncStatus(settingsRes?.ok || callsRes?.ok ? "connected" : "error");
      } catch {
        if (!cancelled) setApiSyncStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const canManageMaintenance =
    !isReadOnlyUser && (currentUser.role === "super_admin" || hasPermission(currentUser, "manage_settings"));

  const canSeeContact = canAccessSection("contact", currentUser);
  const refreshContactUnread = useCallback(async () => {
    if (!API_URL || !canSeeContact) return;
    try {
      const res = await fetch(API_URL + "/admin/contact-messages", { headers: authHeaders(), cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      const u = json?.data?.unreadCount;
      if (typeof u === "number") setContactUnread(u);
    } catch {
      // silencieux : le badge est indicatif
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSeeContact]);

  useEffect(() => {
    if (!currentUser) return;
    void refreshContactUnread();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshContactUnread();
    }, 60000);
    return () => window.clearInterval(id);
  }, [currentUser, refreshContactUnread]);

  const refreshMaintenanceState = useCallback(async () => {
    const next = await fetchMaintenance(API_URL);
    if (next) setMaintenanceState(next);
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    void refreshMaintenanceState();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshMaintenanceState();
    }, 60000);
    return () => window.clearInterval(id);
  }, [currentUser, refreshMaintenanceState, tab]);

  const disableMaintenanceFromBanner = async () => {
    if (!canManageMaintenance) return;
    const ok = await confirmAction({
      title: "Remettre le site en ligne ?",
      text: "Le mode maintenance sera désactivé et le site public redeviendra visible par tous les visiteurs.",
      confirmText: "Remettre en ligne",
    });
    if (!ok) return;
    setMaintenanceDisabling(true);
    try {
      const res = await fetch(API_URL + "/settings", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ maintenanceMode: false, maintenanceOnly: true }),
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        notify("La désactivation du mode maintenance a échoué.");
        return;
      }
      await refreshMaintenanceState();
      notify("Site remis en ligne.");
    } catch {
      notify("La désactivation du mode maintenance a échoué.");
    } finally {
      setMaintenanceDisabling(false);
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const persist = (next: AdminDataBundle, msg?: string) => {
    if (isReadOnlyUser) {
      notify("Action bloquée : le rôle Lecteur est en consultation seule.");
      return;
    }
    const settingsChanged = next.settings !== data.settings;
    setData(next);
    saveLocalAdminData(next);
    if (settingsChanged) {
      void syncSettingsToApi(next.settings);
    }
    if (msg) notify(msg);
  };

  const handleUploadImage = async (file: File): Promise<string> => {
    if (API_URL) {
      try {
        const token = localStorage.getItem("gdg-admin-token") || "";
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(API_URL + "/upload", {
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
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        persist({ ...INITIAL_ADMIN_DATA, ...parsed }, "Configuration importée avec succès.");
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

  const galleryPhotosOnly = useMemo(
    () => data.gallery.filter((g) => g.mediaType !== "video"),
    [data.gallery]
  );
  const galleryVideosOnly = useMemo(
    () => data.gallery.filter((g) => g.mediaType === "video"),
    [data.gallery]
  );

  const filteredGallery = useMemo(() => {
    const q = galSearch.trim().toLowerCase();
    const base = galMediaTab === "video" ? galleryVideosOnly : galleryPhotosOnly;
    return base.filter((g) => {
      if (galEditionFilter !== "all" && g.edition !== galEditionFilter) return false;
      if (!q) return true;
      return (
        g.caption.toLowerCase().includes(q) ||
        (g.description || "").toLowerCase().includes(q) ||
        g.edition.toLowerCase().includes(q) ||
        (g.videoUrl || "").toLowerCase().includes(q)
      );
    });
  }, [galleryPhotosOnly, galleryVideosOnly, galMediaTab, galSearch, galEditionFilter]);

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
      maxCapacity: "",
      daysCount: "1",
    certificatesEnabled: true,
      status: "upcoming",
      registrationMode: "internal",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      image: "",
      featured: true,
      notifySubscribers: true,
    });
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtForm.title.trim()) return;
    const slug = evtForm.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const isEdit = Boolean(editingEvtId);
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
      capacity: evtForm.maxCapacity.trim() ? Number(evtForm.maxCapacity) || undefined : Number(evtForm.capacity) || undefined,
      maxCapacity: evtForm.maxCapacity.trim() && Number(evtForm.maxCapacity) > 0 ? Number(evtForm.maxCapacity) : null,
      daysCount: Math.max(1, Math.min(14, Number(evtForm.daysCount) || 1)),
      certificatesEnabled: evtForm.certificatesEnabled,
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

    let notificationsSent = 0;
    let waitlistNotified = 0;
    if (API_URL) {
      setApiSyncStatus("syncing");
      try {
        const res = await fetch(
          isEdit ? API_URL + "/events/" + encodeURIComponent(evt.id) : API_URL + "/admin/events",
          {
            method: isEdit ? "PUT" : "POST",
            headers: authHeaders(),
            body: JSON.stringify({
              ...evt,
              notifySubscribers: !isEdit && evtForm.notifySubscribers,
            }),
          }
        );
        if (res.status === 401) {
          localStorage.removeItem("gdg-admin-token");
          router.replace("/");
          return;
        }
        if (res.ok) {
          const json = await res.json().catch(() => null);
          notificationsSent = Number(json?.data?.notificationsSent ?? 0);
          waitlistNotified = Number(json?.data?.waitlistNotified ?? 0);
          setApiSyncStatus("connected");
        } else {
          setApiSyncStatus("error");
        }
      } catch {
        setApiSyncStatus("error");
      }
    }

    const nextEvents = isEdit
      ? data.events.map((x) => (x.id === editingEvtId ? evt : x))
      : [evt, ...data.events];
    const msg = isEdit
      ? waitlistNotified > 0
        ? "Événement mis à jour · " + waitlistNotified + " personne(s) en liste d'attente notifiée(s) par email."
        : "Événement mis à jour."
      : notificationsSent > 0
      ? "Événement créé · " + notificationsSent + " abonné(s) newsletter notifié(s) par email."
      : "Événement créé.";
    persist({ ...data, events: nextEvents }, msg);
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
      email: "",
      isCoreTeam: false,
      linkedinUrl: "",
      xUrl: "",
      instagramUrl: "",
      githubUrl: "",
      roles: [],
      cellules: [],
      eventIds: [],
    });
  };

  const handleSaveVolunteer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!volForm.name.trim()) return;
    const roles = volForm.roles.length ? volForm.roles : [volForm.role || (volForm.isCoreTeam ? "Organisateur" : "Bénévole")];
    const cellules = volForm.cellules.length ? volForm.cellules : [volForm.cellule || "Organisation"];
    const slug = volForm.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const linkedinUrl = volForm.linkedinUrl.trim();
    const xUrl = volForm.xUrl.trim();
    const instagramUrl = volForm.instagramUrl.trim();
    const githubUrl = volForm.githubUrl.trim();
    const item = {
      id: editingVolId || "vol-" + Date.now(),
      slug,
      name: volForm.name.trim(),
      role: roles.join(" · "),
      badge: volForm.isCoreTeam ? "Organisateur" : (roles[0] || "Bénévole"),
      isCoreTeam: volForm.isCoreTeam,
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
        "https://devfest-beta.vercel.app/images/devfest-2026-16.jpg",
      email: volForm.email.trim().toLowerCase(),
      linkedinUrl,
      xUrl,
      instagramUrl,
      githubUrl,
      socials: {
        ...(linkedinUrl ? { linkedin: linkedinUrl } : {}),
        ...(xUrl ? { x: xUrl } : {}),
        ...(instagramUrl ? { instagram: instagramUrl } : {}),
        ...(githubUrl ? { github: githubUrl } : {}),
      },
    };
    const nextVols = editingVolId
      ? data.volunteers.map((v) => (v.id === editingVolId ? item : v))
      : [item, ...data.volunteers];
    persist({ ...data, volunteers: nextVols }, editingVolId ? "Bénévole mis à jour." : "Bénévole ajouté.");
    void syncToApi(
      editingVolId ? "/volunteers/" + encodeURIComponent(editingVolId) : "/volunteers",
      editingVolId ? "PUT" : "POST",
      item
    );
    resetVolForm();
  };

  const CALL_TYPE_LABELS: Record<string, string> = {
    partenariat: "Partenariat & Sponsoring",
    benevoles: "Call for Bénévoles",
    speakers: "Call for Speakers",
    medias: "Call for Médias",
    "community-partners": "Community Partners",
  };

  // Call Decision Handler (Retenir / Refuser + emails automatiques)
  const handleDecideApplication = async (
    app: AdminCallApplication,
    decision: "accepted" | "rejected"
  ): Promise<boolean> => {
    let rejectionReason = "";
    if (decision === "rejected") {
      const confirmation = await confirmRejectionEmail({
        candidateName: app.fullName,
        candidateEmail: app.email,
        callLabel: CALL_TYPE_LABELS[app.callType] ?? app.callType,
      });
      if (!confirmation.confirmed) return false;
      rejectionReason = confirmation.note;
    }
    const decidedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
    const nextApps = data.applications.map((a) =>
      a.id === app.id ? { ...a, status: decision, decidedAt } : a
    );

    let emailSent: boolean | null = null;
    let emailSkipped: string | null = null;
    let syncedVolFromApi: AdminVolunteer | null = null;
    let apiOk = true;
    if (API_URL) {
      const token = localStorage.getItem("gdg-admin-token") || "";
      try {
        const res = await fetch(API_URL + "/applications/" + encodeURIComponent(app.id) + "/decision", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
          },
          body: JSON.stringify({
            decision,
            templates: data.decisionTemplates,
            ...(decision === "rejected" && rejectionReason
              ? { rejectionReason, reviewNote: rejectionReason }
              : {}),
          }),
        });
        const json = await res.json().catch(() => null);
        apiOk = res.ok && json?.ok !== false;
        if (apiOk && json?.data) {
          emailSent = Boolean(json.data.emailSent ?? json.data.email_sent);
          emailSkipped = json.data.emailSkipped ?? null;
          if (json.data.volunteer && typeof json.data.volunteer === "object") {
            syncedVolFromApi = json.data.volunteer as AdminVolunteer;
          }
        }
      } catch {
        apiOk = false;
      }
    }

    if (!apiOk) {
      notify("La décision n'a pas pu être enregistrée. Veuillez réessayer.");
      return false;
    }

    const nextLogs = [
      {
        id: Date.now(),
        rule_name: decision === "accepted" ? "Email auto · Candidature Retenue" : "Email auto · Refus candidature (remerciement)",
        event_slug: app.callType,
        recipient: app.email,
        channel: "email",
        status: (emailSent === false && emailSkipped !== "already_rejected" ? "failed" : "sent") as "sent" | "failed",
        sent_at: decidedAt,
      },
      ...data.logs,
    ];

    let msg: string;
    if (decision === "accepted") {
      msg =
        emailSent === false
          ? "Candidature retenue · L'email de confirmation n'a pas pu être envoyé à " + app.email
          : "Candidature retenue et email de confirmation envoyé à " + app.email;
    } else if (emailSkipped === "already_rejected") {
      msg = "Candidature déjà refusée · Aucun nouvel email envoyé";
    } else if (emailSent === false) {
      msg = "Candidature refusée · L'email de remerciement n'a pas pu être envoyé à " + app.email;
    } else {
      msg = "Candidature refusée · Email de remerciement envoyé";
    }
    let nextVolunteers = data.volunteers;
    if (decision === "accepted" && app.callType === "benevoles") {
      const extra = app.extra || {};
      const linkedinUrl = syncedVolFromApi?.linkedinUrl || app.linkedinUrl || app.socials?.linkedin || extra.linkedinUrl || "";
      const xUrl = syncedVolFromApi?.xUrl || app.xUrl || app.socials?.x || extra.xUrl || "";
      const instagramUrl = syncedVolFromApi?.instagramUrl || app.instagramUrl || app.socials?.instagram || extra.instagramUrl || "";
      const githubUrl = syncedVolFromApi?.githubUrl || app.githubUrl || app.socials?.github || extra.githubUrl || "";
      const existingIdx = nextVolunteers.findIndex(
        (v) =>
          (syncedVolFromApi && v.id === syncedVolFromApi.id) ||
          (v.email && app.email && v.email.toLowerCase() === app.email.toLowerCase())
      );
      const newVolEntry: AdminVolunteer = syncedVolFromApi
        ? {
            ...syncedVolFromApi,
            email: app.email,
            linkedinUrl,
            xUrl,
            instagramUrl,
            githubUrl,
          }
        : {
            id: "vol-" + Date.now(),
            slug: app.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            name: app.fullName,
            role: app.roleOrTitle || "Bénévole GDG Lomé",
            badge: "Bénévole",
            isCoreTeam: false,
            cellule: extra.cellule || "Organisation",
            roles: [app.roleOrTitle || "Bénévole GDG Lomé"],
            cellules: [extra.cellule || "Organisation"],
            eventIds: [],
            editions: ["GDG Lomé " + new Date().getFullYear()],
            bio: app.details || "Bénévole actif de la communauté GDG Lomé.",
            contribution: "Membre actif de la communauté GDG Lomé.",
            photo: "https://devfest-beta.vercel.app/images/devfest-2026-16.jpg",
            email: app.email.toLowerCase(),
            linkedinUrl,
            xUrl,
            instagramUrl,
            githubUrl,
            socials: {
              ...(linkedinUrl ? { linkedin: linkedinUrl } : {}),
              ...(xUrl ? { x: xUrl } : {}),
              ...(instagramUrl ? { instagram: instagramUrl } : {}),
              ...(githubUrl ? { github: githubUrl } : {}),
            },
          };
      nextVolunteers =
        existingIdx >= 0
          ? nextVolunteers.map((v, i) => (i === existingIdx ? { ...v, ...newVolEntry } : v))
          : [newVolEntry, ...nextVolunteers];
    }
    persist({ ...data, applications: nextApps, volunteers: nextVolunteers, logs: nextLogs }, msg);
    return true;
  };

  // Newsletter Broadcast Handler (Hostinger natif + MailerLite optionnel)
  const handleSendBroadcast = async (payload: {
    subject: string;
    body: string;
    posterUrl?: string;
  }) => {
    let activeCount = data.newsletterSubscribers.filter((s) => s.active).length;
    let via: "native" | "native+mailerlite" | "mailerlite" | "local" = API_URL ? "native" : "local";
    if (API_URL) {
      setApiSyncStatus("syncing");
      try {
        const res = await fetch(API_URL + "/admin/newsletter/broadcast", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (json?.data?.via) via = json.data.via;
          if (typeof json?.data?.recipients === "number") activeCount = json.data.recipients;
          setApiSyncStatus("connected");
        } else {
          setApiSyncStatus("error");
        }
      } catch {
        setApiSyncStatus("error");
      }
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
    const viaLabel =
      via === "native+mailerlite"
        ? "Hostinger natif + MailerLite"
        : via === "native"
        ? "Hostinger natif"
        : via === "mailerlite"
        ? "MailerLite"
        : "Mode local";
    persist(
      { ...data, newsletterBroadcasts: [nextBc, ...data.newsletterBroadcasts] },
      "Newsletter diffusée à " + activeCount + " abonné(s) (" + viaLabel + ")."
    );
  };

  const handleLogout = () => {
    localStorage.removeItem("gdg-admin-token");
    clearStoredAdminUser();
    router.replace("/");
  };

  const [liveRegs, setLiveRegs] = useState<typeof data.registrations | null>(null);

  useEffect(() => {
    if (!viewRegsEvtId || !API_URL) {
      setLiveRegs(null);
      return;
    }
    let cancelled = false;
    fetch(API_URL + "/admin/events/" + encodeURIComponent(viewRegsEvtId) + "/registrations", {
      headers: authHeaders(),
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && Array.isArray(json?.data)) {
          setLiveRegs(json.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [viewRegsEvtId]);

  const handleUpdateRegistrationStatus = async (
    regId: string,
    newStatus: "approved" | "rejected"
  ) => {
    if (API_URL) {
      try {
        const res = await fetch(API_URL + "/admin/registrations/" + encodeURIComponent(regId), {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({ status: newStatus }),
        });
        if (res.ok) {
          setLiveRegs((prev) =>
            prev ? prev.map((r) => (r.id === regId ? { ...r, status: newStatus } : r)) : prev
          );
          notify(
            newStatus === "approved"
              ? "Inscription approuvée · Email de confirmation envoyé au participant."
              : "Inscription refusée · Email envoyé au participant."
          );
          return;
        }
      } catch {
        // fall back to local update
      }
    }
    persist(
      {
        ...data,
        registrations: data.registrations.map((r) =>
          r.id === regId ? { ...r, status: newStatus } : r
        ),
      },
      newStatus === "approved" ? "Inscription approuvée." : "Inscription refusée."
    );
  };

  const regsModalEvent = viewRegsEvtId
    ? data.events.find((e) => e.id === viewRegsEvtId)
    : null;
  const regsModalList = viewRegsEvtId
    ? liveRegs ?? data.registrations.filter((r) => r.eventId === viewRegsEvtId)
    : [];

  return (
    <div className="min-h-screen flex bg-[#F5F7FD] text-[#161519]">
      {/* Dark Sidebar (#111318) strictly in GDG palette */}
      {/* Dark Sidebar (#111318) strictly in GDG palette */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-30 h-dvh max-h-dvh overflow-hidden w-[268px] shrink-0 flex-col bg-[#111318] text-white border-r border-white/10">
        <div className="flex shrink-0 items-center gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] border border-white/10">
            <img src="/images/logos/gdg-mark.png" alt="Logo GDG Lomé" className="h-5 w-auto object-contain" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-tight tracking-tight text-white">GDG Lomé</p>
            <p className="text-[10px] font-medium text-slate-400 tracking-[0.14em] uppercase mt-0.5">
              Console Admin
            </p>
          </div>
        </div>

        <nav
          ref={desktopNavRef}
          aria-label="Navigation principale"
          className="flex-1 min-h-0 overflow-y-auto px-3 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleNavGroups.map((grp, gi) => (
            <div key={grp.title}>
              <p className={(gi > 0 ? "mt-1.5 " : "mt-0 ") + "mb-0.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400/90"}>
                {grp.title}
              </p>
              <ul className="space-y-0.5">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setTab(item.id)}
                        aria-current={active ? "page" : undefined}
                        className={
                          "flex w-full items-center justify-between rounded-lg px-3 py-[5px] text-[13px] font-medium leading-5 transition-colors " +
                          (active
                            ? "bg-[#4285F4] text-white"
                            : "text-slate-200 hover:bg-white/[0.06] hover:text-white")
                        }
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className={"h-4 w-4 shrink-0 " + (active ? "text-white" : "text-slate-400")} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.contactBadge && contactUnread > 0 && (
                          <span className="rounded-full bg-[#EA4335] px-1.5 text-[10.5px] font-semibold leading-[18px] text-white" aria-label={contactUnread + " nouveau(x) message(s)"}>
                            {contactUnread}
                          </span>
                        )}
                        {item.badge && pendingAppsCount > 0 && (
                          <span className="rounded-full bg-[#EA4335] px-1.5 text-[10.5px] font-semibold leading-[18px] text-white">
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

        <div className="shrink-0 space-y-0.5 border-t border-white/10 px-3 py-2">
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4285F4]/20 text-[11px] font-semibold text-[#8AB4F8] border border-[#4285F4]/30">
              {getUserInitials(currentUser.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium leading-tight text-white truncate">{currentUser.name}</p>
              <p className="text-[11px] leading-tight text-slate-400 truncate mt-0.5">
                {ADMIN_ROLE_META[currentUser.role].label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPasswordDialogOpen(true)}
            className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-1 text-[12.5px] font-medium leading-5 text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <KeyRound className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="whitespace-nowrap">Changer mon mot de passe</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1 text-[13px] font-medium leading-5 text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <LogOut className="h-4 w-4 text-slate-400" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="flex h-dvh w-[300px] max-w-[85vw] flex-col bg-[#111318] text-white">
            <div className="flex h-14 shrink-0 items-center justify-between px-4 border-b border-white/10">
              <span className="flex items-center gap-2.5">
                <img src="/images/logos/gdg-mark.png" alt="Logo GDG Lomé" className="h-5 w-auto object-contain" />
                <span className="text-sm font-semibold">GDG Lomé · Admin</span>
              </span>
              <button type="button" onClick={() => setMobileMenu(false)} className="p-1 text-white/70" aria-label="Fermer le menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav
              ref={mobileNavRef}
              aria-label="Navigation principale"
              className="flex-1 min-h-0 overflow-y-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {visibleNavGroups.map((grp, gi) => (
                <div key={grp.title}>
                  <p className={(gi > 0 ? "mt-3 " : "mt-0.5 ") + "mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400/90"}>
                    {grp.title}
                  </p>
                  <ul className="space-y-0.5">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setTab(item.id);
                              setMobileMenu(false);
                            }}
                            aria-current={active ? "page" : undefined}
                            className={
                              "flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium leading-5 " +
                              (active ? "bg-[#4285F4] text-white" : "text-slate-200")
                            }
                          >
                            <span className="flex items-center gap-2.5 truncate">
                              <Icon className={"h-4 w-4 shrink-0 " + (active ? "text-white" : "text-slate-400")} />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.contactBadge && contactUnread > 0 && (
                          <span className="rounded-full bg-[#EA4335] px-1.5 text-[10.5px] font-semibold leading-[18px] text-white" aria-label={contactUnread + " nouveau(x) message(s)"}>
                            {contactUnread}
                          </span>
                        )}
                        {item.badge && pendingAppsCount > 0 && (
                              <span className="rounded-full bg-[#EA4335] px-1.5 text-[10.5px] font-semibold leading-[18px] text-white">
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
            <div className="shrink-0 border-t border-white/10 px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4285F4]/20 text-[11px] font-semibold text-[#8AB4F8] border border-[#4285F4]/30">
                  {getUserInitials(currentUser.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium leading-tight text-white truncate">{currentUser.name}</p>
                  <p className="text-[11px] leading-tight text-slate-400 truncate mt-0.5">
                    {ADMIN_ROLE_META[currentUser.role].label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenu(false);
                    setPasswordDialogOpen(true);
                  }}
                  aria-label="Changer mon mot de passe"
                  title="Changer mon mot de passe"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <KeyRound className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <LogOut className="h-4 w-4 text-slate-400" />
                  Déconnexion
                </button>
              </div>
            </div>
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
      <div className="flex-1 flex flex-col min-w-0 w-full min-h-screen lg:pl-[268px]">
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

        {maintenanceState?.maintenanceMode && (
          <div className="mx-4 sm:mx-6 mt-4 max-w-[1400px] xl:mx-auto xl:w-full">
            <MaintenanceWarningBanner
              active={maintenanceState.maintenanceMode}
              eta={maintenanceState.maintenanceEta}
              canManage={canManageMaintenance}
              disabling={maintenanceDisabling}
              onOpen={() => setTab("maintenance")}
              onDisable={() => void disableMaintenanceFromBanner()}
            />
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1400px] w-full mx-auto">
          {isReadOnlyUser && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F9AB00]/40 bg-[#FEF7E0] px-4 py-2.5 text-xs font-semibold text-[#B06000]">
              <Shield className="h-4 w-4 shrink-0" />
              <span>
                Mode Lecture seule ({ADMIN_ROLE_META[currentUser.role].label}) : vous pouvez consulter les données mais les modifications sont désactivées.
              </span>
            </div>
          )}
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
                          offLabel="OFF · Désactivé (Visible, non cliquable)"
                          ariaLabel={"Affichage du bouton " + cta.slot}
                        />
                        <StatusBadge positive={cta.enabled}>
                            Statut actuel : {cta.enabled ? "Activé (Visible)" : "Désactivé (Visible, non cliquable)"}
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
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      placeholder="Capacité max (vide = illimité)"
                      title="Capacité maximale (laisser vide pour illimité)"
                      value={evtForm.maxCapacity}
                      onChange={(e) => setEvtForm({ ...evtForm, maxCapacity: e.target.value, capacity: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <select
                      aria-label="Durée en jours"
                      value={evtForm.daysCount}
                      onChange={(e) => setEvtForm({ ...evtForm, daysCount: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold text-[#161519]"
                    >
                      <option value="1">Durée : 1 jour</option>
                      <option value="2">Durée : 2 jours</option>
                      <option value="3">Durée : 3 jours</option>
                      <option value="4">Durée : 4 jours</option>
                      <option value="5">Durée : 5 jours</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#161519]">Attestations de participation</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#5F6368]">
                      {evtForm.certificatesEnabled
                        ? "Activées : les participants de cet événement recevront une attestation."
                        : "Désactivées : aucune attestation de participation ne sera générée ni envoyée pour cet événement."}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={evtForm.certificatesEnabled}
                    aria-label="Attestations de participation"
                    onClick={() => setEvtForm({ ...evtForm, certificatesEnabled: !evtForm.certificatesEnabled })}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]/40 ${
                      evtForm.certificatesEnabled ? "bg-[#4285F4]" : "bg-[#D1D5DB]"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        evtForm.certificatesEnabled ? "translate-x-[22px]" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>

                {!editingEvtId && (
                  <label className="flex items-center gap-2 rounded-xl border border-[#E8F0FE] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#161519] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={evtForm.notifySubscribers}
                      onChange={(e) =>
                        setEvtForm({ ...evtForm, notifySubscribers: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#4285F4]"
                    />
                    <span>
                      Notifier automatiquement les abonnés newsletter par email (avec affiche)
                    </span>
                  </label>
                )}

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
                                {regCount}{ev.maxCapacity ? " / " + ev.maxCapacity : ""} inscrit{regCount > 1 ? "s" : ""}
                              </button>
                              {(ev.daysCount ?? 1) > 1 && (
                                <span className="ml-1.5 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
                                  {ev.daysCount} jours
                                </span>
                              )}
                              {(ev.waitlistCount ?? 0) > 0 && (
                                <span className="ml-1.5 rounded-full bg-[#FEF7E0] px-2 py-0.5 text-[10px] font-bold text-[#B06000]">
                                  {ev.waitlistCount} en attente
                                </span>
                              )}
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
                                    capacity: ev.capacity ? String(ev.capacity) : "",
                                    maxCapacity: ev.maxCapacity ? String(ev.maxCapacity) : "",
                                    daysCount: String(ev.daysCount || 1),
                                    certificatesEnabled: ev.certificatesEnabled !== false,
                                    status: ev.status,
                                    registrationMode: ev.registrationMode || "external",
                                    registrationUrl: ev.registrationUrl,
                                    image: ev.image,
                                    featured: Boolean(ev.featured),
                                    notifySubscribers: false,
                                  });
                                }}
                                className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold"
                              >
                                <Edit3 className="h-3 w-3" />
                                Éditer
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const confirmed = await confirmDelete({
                                    title: "Supprimer l'événement ?",
                                    subject: "l'événement",
                                    itemName: ev.title,
                                  });
                                  if (!confirmed) return;
                                  persist(
                                    { ...data, events: data.events.filter((x) => x.id !== ev.id) },
                                    "Événement supprimé."
                                  );
                                  void syncToApi("/events/" + encodeURIComponent(ev.id), "DELETE");
                                }}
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

          {/* SPONSORS & PARTENAIRES */}
          {tab === "sponsors" && (
            <SponsorsManager
              sponsors={data.sponsors}
              events={data.events}
              onUploadImage={handleUploadImage}
              onSaveSponsor={(sp: AdminSponsorItem, isEdit: boolean) => {
                const nextSponsors = isEdit
                  ? data.sponsors.map((x) => (x.id === sp.id ? sp : x))
                  : [sp, ...data.sponsors];
                persist(
                  { ...data, sponsors: nextSponsors },
                  isEdit ? "Sponsor mis à jour." : "Sponsor ajouté."
                );
                void syncSponsorToApi(sp, isEdit);
              }}
              onDeleteSponsor={async (id: string) => {
                const sponsor = data.sponsors.find((x) => x.id === id);
                const confirmed = await confirmDelete({
                  title: "Supprimer le sponsor ?",
                  subject: "le sponsor",
                  itemName: sponsor?.name,
                });
                if (!confirmed) return;
                persist(
                  { ...data, sponsors: data.sponsors.filter((x) => x.id !== id) },
                  "Sponsor supprimé."
                );
                void deleteSponsorFromApi(id);
              }}
            />
          )}

          {/* STATISTIQUES & AUDIENCE */}
          {tab === "analytics" && <AnalyticsDashboard apiUrl={API_URL} />}

          {/* MENTIONS LÉGALES & CONFIDENTIALITÉ */}
          {tab === "legal" && (
            <LegalPagesManager
              apiUrl={API_URL}
              authHeaders={authHeaders}
              canEdit={!isReadOnlyUser && (currentUser.role === "super_admin" || hasPermission(currentUser, "manage_settings"))}
              onNotify={notify}
              onUnauthorized={handleLogout}
            />
          )}

          {/* MODE MAINTENANCE */}
          {tab === "maintenance" && (
            <MaintenanceManager
              apiUrl={API_URL}
              authHeaders={authHeaders}
              canEdit={canManageMaintenance}
              onNotify={notify}
              onUnauthorized={handleLogout}
              onStateChange={setMaintenanceState}
            />
          )}

          {/* CONTACT & RÉSEAUX */}
          {tab === "contact" && (
            <ContactManager
              apiUrl={API_URL}
              authHeaders={authHeaders}
              canEdit={!isReadOnlyUser && (currentUser.role === "super_admin" || hasPermission(currentUser, "manage_settings"))}
              onNotify={notify}
              onUnauthorized={handleLogout}
              onUnreadChange={setContactUnread}
            />
          )}

          {/* IMPACT COMMUNAUTAIRE */}
          {tab === "impact" && (
            <ImpactManager
              apiUrl={API_URL}
              authHeaders={authHeaders}
              canEdit={
                !isReadOnlyUser &&
                (currentUser.role === "super_admin" ||
                  hasPermission(currentUser, "manage_settings") ||
                  hasPermission(currentUser, "manage_archives") ||
                  hasPermission(currentUser, "manage_events"))
              }
              canDelete={currentUser.role === "super_admin" || hasPermission(currentUser, "can_delete")}
              onNotify={notify}
              onUnauthorized={handleLogout}
            />
          )}

          {/* OBJETS PERDUS & TROUVÉS */}
          {tab === "lost-found" && (
            <LostFoundManager
              apiUrl={API_URL}
              events={data.events}
              canDelete={hasPermission(currentUser, "can_delete")}
              isReadOnly={isReadOnlyUser}
              onUploadImage={handleUploadImage}
              onNotify={notify}
            />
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
                // Publie toute la liste affichée : la base peut être vide au départ,
                // sinon le site public perdrait les autres speakers.
                void (async () => {
                  for (const s of next) {
                    const r = await syncToApi("/admin/speakers", "POST", speakerPayload(s));
                    if (!r.ok) break;
                  }
                })();
              }}
              onDeleteSpeaker={async (id) => {
                const speaker = data.speakers.find((s) => s.id === id);
                const confirmed = await confirmDelete({
                  title: "Supprimer le speaker ?",
                  subject: "le speaker",
                  itemName: speaker?.name,
                });
                if (!confirmed) return;
                persist(
                  { ...data, speakers: data.speakers.filter((s) => s.id !== id) },
                  "Speaker supprimé."
                );
                void syncToApi("/admin/speakers/" + encodeURIComponent(id), "DELETE");
              }}
            />
          )}

          {/* GALLERY TABLE WITH SEARCH, EDITION FILTER & PAGINATION */}
          {tab === "gallery" && (
            <div className="space-y-6">
              {/* Sélecteur Photos / Vidéos */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE4ED] bg-white px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGalMediaTab("photo");
                      setGalPage(1);
                    }}
                    className={
                      "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold border transition " +
                      (galMediaTab === "photo"
                        ? "border-[#161519] bg-[#161519] text-white"
                        : "border-[#DFE4ED] bg-white text-[#3C4043] hover:bg-[#F8FAFC]")
                    }
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Photos ({galleryPhotosOnly.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGalMediaTab("video");
                      setGalPage(1);
                    }}
                    className={
                      "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold border transition " +
                      (galMediaTab === "video"
                        ? "border-[#161519] bg-[#161519] text-white"
                        : "border-[#DFE4ED] bg-white text-[#3C4043] hover:bg-[#F8FAFC]")
                    }
                  >
                    <Film className="h-3.5 w-3.5" />
                    Vidéos ({galleryVideosOnly.length})
                  </button>
                </div>
                <p className="text-xs text-[#5F6368]">
                  {galMediaTab === "video"
                    ? "Ajoutez des liens YouTube ou Google Drive : 0 stockage serveur, lecture pop-up et carrousel auto-défilant sur /galerie."
                    : "Les photos ajoutées ici s'affichent immédiatement sur la page /galerie."}
                </p>
              </div>

              {galMediaTab === "photo" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPhoto.src.trim() || !newPhoto.caption.trim()) return;
                    const item = {
                      id: "g-" + Date.now(),
                      src: newPhoto.src.trim(),
                      caption: newPhoto.caption.trim(),
                      edition: newPhoto.edition.trim() || "DevFest 2026",
                      mediaType: "photo" as const,
                    };
                    persist({ ...data, gallery: [item, ...data.gallery] }, "Photo ajoutée à la galerie.");
                    void (async () => {
                      const idMap = new Map<string, string>();
                      const unpublished = data.gallery.filter((g) => !/^\d+$/.test(g.id));
                      for (const g of [...unpublished].reverse()) {
                        const r = await syncToApi("/admin/gallery", "POST", {
                          src: g.src,
                          caption: g.caption,
                          description: g.description || "",
                          edition: g.edition,
                          mediaType: g.mediaType || "photo",
                          videoUrl: g.videoUrl || "",
                        });
                        if (!r.ok) return;
                        if (r.data?.id !== undefined && r.data?.id !== null) idMap.set(g.id, String(r.data.id));
                      }
                      const created = await syncToApi("/admin/gallery", "POST", {
                        src: item.src,
                        caption: item.caption,
                        edition: item.edition,
                        mediaType: "photo",
                      });
                      const newId = created.data?.id;
                      if (created.ok && newId !== undefined && newId !== null) idMap.set(item.id, String(newId));
                      if (idMap.size > 0) {
                        setData((prev) => {
                          const merged = {
                            ...prev,
                            gallery: prev.gallery.map((g) => (idMap.has(g.id) ? { ...g, id: idMap.get(g.id)! } : g)),
                          };
                          saveLocalAdminData(merged);
                          return merged;
                        });
                      }
                    })();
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
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newVideo.caption.trim() || !newVideo.videoUrl.trim()) return;
                    const meta = detectAdminVideo(newVideo.videoUrl);
                    const thumb = newVideo.src.trim() || meta.thumb;
                    const item = {
                      id: "v-" + Date.now(),
                      src: thumb,
                      caption: newVideo.caption.trim(),
                      description: newVideo.description.trim(),
                      edition: newVideo.edition.trim() || "DevFest 2026",
                      mediaType: "video" as const,
                      videoUrl: newVideo.videoUrl.trim(),
                      videoProvider: meta.provider,
                    };
                    persist({ ...data, gallery: [item, ...data.gallery] }, "Vidéo ajoutée au tableau.");
                    void (async () => {
                      const created = await syncToApi("/admin/gallery", "POST", {
                        caption: item.caption,
                        description: item.description,
                        videoUrl: item.videoUrl,
                        src: item.src,
                        edition: item.edition,
                        mediaType: "video",
                      });
                      const newId = created.data?.id;
                      if (created.ok && newId !== undefined && newId !== null) {
                        setData((prev) => {
                          const merged = {
                            ...prev,
                            gallery: prev.gallery.map((g) => (g.id === item.id ? { ...g, id: String(newId) } : g)),
                          };
                          saveLocalAdminData(merged);
                          return merged;
                        });
                      }
                    })();
                    setNewVideo({ caption: "", description: "", videoUrl: "", src: "", edition: "DevFest 2026" });
                  }}
                  className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4"
                >
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                        Titre de la vidéo *
                      </label>
                      <input
                        type="text"
                        required
                        value={newVideo.caption}
                        onChange={(e) => setNewVideo({ ...newVideo, caption: e.target.value })}
                        placeholder="Ex. Aftermovie DevFest Lomé 2026"
                        className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                        Lien de la vidéo (YouTube, Shorts, Google Drive, Vimeo ou MP4) *
                      </label>
                      <input
                        type="url"
                        required
                        value={newVideo.videoUrl}
                        onChange={(e) => setNewVideo({ ...newVideo, videoUrl: e.target.value })}
                        placeholder="https://www.youtube.com/watch?v=... ou https://drive.google.com/file/d/..."
                        className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                        Édition
                      </label>
                      <input
                        type="text"
                        value={newVideo.edition}
                        onChange={(e) => setNewVideo({ ...newVideo, edition: e.target.value })}
                        className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-7">
                      <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                        Petite description
                      </label>
                      <input
                        type="text"
                        value={newVideo.description}
                        onChange={(e) => setNewVideo({ ...newVideo, description: e.target.value })}
                        placeholder="Ex. Remerciements aux sponsors, speakers et bénévoles du DevFest Lomé."
                        className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                        Miniature (optionnel, auto YouTube/Drive)
                      </label>
                      <input
                        type="text"
                        value={newVideo.src}
                        onChange={(e) => setNewVideo({ ...newVideo, src: e.target.value })}
                        placeholder="Auto si vide"
                        className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-end">
                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Ajouter la vidéo
                      </button>
                    </div>
                  </div>
                  {newVideo.videoUrl.trim() !== "" && (() => {
                    const preview = detectAdminVideo(newVideo.videoUrl);
                    const previewThumb = newVideo.src.trim() || preview.thumb;
                    return (
                      <div className="flex items-center gap-3 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3">
                        {previewThumb ? (
                          <img src={previewThumb} alt="Aperçu miniature" className="h-12 w-20 rounded-lg object-cover border border-[#DFE4ED]" />
                        ) : (
                          <div className="flex h-12 w-20 items-center justify-center rounded-lg bg-[#111827] text-white">
                            <Film className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 text-xs">
                          <span className="inline-flex rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1A56DB]">
                            Plateforme détectée : {preview.label}
                          </span>
                          <p className="mt-1 text-[11px] text-[#5F6368]">
                            Recommandé pour les vidéos lourdes : 0 stockage serveur et chargement instantané.
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </form>
              )}

              <DataTableShell
                title={galMediaTab === "video" ? "Tableau des vidéos (Liens enregistrés)" : "Galerie Photos (Tableau paginé)"}
                count={filteredGallery.length}
                search={galSearch}
                onSearchChange={setGalSearch}
                searchPlaceholder={galMediaTab === "video" ? "Rechercher titre, description ou lien..." : "Rechercher légende ou édition..."}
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
                {galMediaTab === "video" ? (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
                      <tr>
                        <th className="px-4 py-3 font-bold">Aperçu</th>
                        <th className="px-4 py-3 font-bold">Titre &amp; Description</th>
                        <th className="px-4 py-3 font-bold">Lien / Plateforme</th>
                        <th className="px-4 py-3 font-bold">Édition</th>
                        <th className="px-4 py-3 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE4ED]">
                      {filteredGallery.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#5F6368]">
                            Aucune vidéo enregistrée pour le moment. Tant que le tableau est vide, la section vidéo reste masquée sur le site public.
                          </td>
                        </tr>
                      ) : (
                        filteredGallery
                          .slice((galPage - 1) * PAGE_SIZE, galPage * PAGE_SIZE)
                          .map((vid) => {
                            const meta = detectAdminVideo(vid.videoUrl || "");
                            const thumb = vid.src || meta.thumb;
                            return (
                              <tr key={vid.id} className="hover:bg-[#F8FAFC]">
                                <td className="px-4 py-2.5">
                                  <div className="relative h-12 w-20 overflow-hidden rounded-lg border border-[#DFE4ED] bg-[#111827]">
                                    {thumb ? (
                                      <img src={thumb} alt={vid.caption} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} className="h-full w-full object-cover" />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center text-white/70">
                                        <Film className="h-4 w-4" />
                                      </div>
                                    )}
                                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                                      <Play className="h-4 w-4 fill-white text-white" />
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 max-w-xs">
                                  <p className="font-bold text-[#161519]">{vid.caption}</p>
                                  {vid.description && (
                                    <p className="mt-0.5 text-[11px] text-[#5F6368] line-clamp-2">{vid.description}</p>
                                  )}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className="inline-flex rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[10px] font-bold text-[#1A56DB]">
                                    {meta.label}
                                  </span>
                                  {vid.videoUrl && (
                                    <a
                                      href={vid.videoUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-1 block max-w-[200px] truncate text-[11px] text-[#4285F4] hover:underline"
                                    >
                                      {vid.videoUrl}
                                    </a>
                                  )}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className="inline-flex rounded-full bg-[#F1F3F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#3C4043]">
                                    {vid.edition}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const confirmed = await confirmDelete({
                                        title: "Supprimer la vidéo ?",
                                        subject: "la vidéo",
                                        itemName: vid.caption || undefined,
                                      });
                                      if (!confirmed) return;
                                      persist(
                                        { ...data, gallery: data.gallery.filter((x) => x.id !== vid.id) },
                                        "Vidéo supprimée."
                                      );
                                      if (/^\d+$/.test(vid.id)) {
                                        void syncToApi("/admin/gallery/" + encodeURIComponent(vid.id), "DELETE");
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2.5 py-1 text-[11px] font-semibold text-[#C5221F]"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Supprimer
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                      )}
                    </tbody>
                  </table>
                ) : (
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
                                className="h-12 w-16 rounded-lg object-cover border border-[#DFE4ED]"
                              />
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-[#161519]">{ph.caption}</td>
                            <td className="px-4 py-2.5">
                              <span className="inline-flex rounded-full bg-[#F1F3F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#3C4043]">
                                {ph.edition}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  const confirmed = await confirmDelete({
                                    title: "Supprimer la photo ?",
                                    subject: "la photo",
                                    itemName: ph.caption || undefined,
                                  });
                                  if (!confirmed) return;
                                  persist(
                                    { ...data, gallery: data.gallery.filter((x) => x.id !== ph.id) },
                                    "Photo supprimée."
                                  );
                                  if (/^\d+$/.test(ph.id)) {
                                    void syncToApi("/admin/gallery/" + encodeURIComponent(ph.id), "DELETE");
                                  }
                                }}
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
                )}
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
                    type="email"
                    placeholder="E-mail (pour rappels staff)"
                    aria-label="E-mail (pour rappels staff)"
                    value={volForm.email}
                    onChange={(e) => setVolForm({ ...volForm, email: e.target.value })}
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

                {/* Type de membre : Core Team / Organisateur vs Bénévole */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#161519]">Type de membre</p>
                    <p className="text-[11px] text-[#5F6368]">
                      Les membres Core Team / Organisateurs restent affichés en tête de chaque édition.
                    </p>
                  </div>
                  <div className="inline-flex rounded-full border border-[#DFE4ED] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setVolForm({ ...volForm, isCoreTeam: false })}
                      className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                        !volForm.isCoreTeam ? "bg-[#34A853] text-white" : "text-[#5F6368] hover:text-[#161519]"
                      }`}
                    >
                      Bénévole
                    </button>
                    <button
                      type="button"
                      onClick={() => setVolForm({ ...volForm, isCoreTeam: true })}
                      className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                        volForm.isCoreTeam ? "bg-[#4285F4] text-white" : "text-[#5F6368] hover:text-[#161519]"
                      }`}
                    >
                      Core Team / Organisateur
                    </button>
                  </div>
                </div>

                {/* Réseaux sociaux (LinkedIn, X, Instagram, GitHub) */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase text-[#5F6368]">
                    Réseaux sociaux (affichés sur la fiche publique)
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      type="text"
                      placeholder="LinkedIn (URL ou profil)"
                      aria-label="LinkedIn"
                      value={volForm.linkedinUrl}
                      onChange={(e) => setVolForm({ ...volForm, linkedinUrl: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="X / Twitter (@pseudo ou URL)"
                      aria-label="X (Twitter)"
                      value={volForm.xUrl}
                      onChange={(e) => setVolForm({ ...volForm, xUrl: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Instagram (@pseudo ou URL)"
                      aria-label="Instagram"
                      value={volForm.instagramUrl}
                      onChange={(e) => setVolForm({ ...volForm, instagramUrl: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="GitHub (@pseudo ou URL)"
                      aria-label="GitHub"
                      value={volForm.githubUrl}
                      onChange={(e) => setVolForm({ ...volForm, githubUrl: e.target.value })}
                      className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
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
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="font-bold text-[#161519]">{v.name}</p>
                                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${v.isCoreTeam ? "bg-[#E8F0FE] text-[#1A56DB]" : "bg-[#E6F4EA] text-[#137333]"}`}>
                                      {v.isCoreTeam ? "Core Team" : "Bénévole"}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5F6368]">{v.editions.join(", ")}</p>
                                  {(v.linkedinUrl || v.socials?.linkedin || v.xUrl || v.socials?.x || v.instagramUrl || v.socials?.instagram || v.githubUrl || v.socials?.github) && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {(v.linkedinUrl || v.socials?.linkedin) && (
                                        <a href={v.linkedinUrl || v.socials?.linkedin} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1A56DB] hover:border-[#4285F4]">LinkedIn</a>
                                      )}
                                      {(v.xUrl || v.socials?.x) && (
                                        <a href={v.xUrl || v.socials?.x} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#161519] hover:border-[#161519]">X</a>
                                      )}
                                      {(v.instagramUrl || v.socials?.instagram) && (
                                        <a href={v.instagramUrl || v.socials?.instagram} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#EA4335] hover:border-[#EA4335]">Instagram</a>
                                      )}
                                      {(v.githubUrl || v.socials?.github) && (
                                        <a href={v.githubUrl || v.socials?.github} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#374151] hover:border-[#111827]">GitHub</a>
                                      )}
                                    </div>
                                  )}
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
                                    email: v.email || "",
                                    isCoreTeam: Boolean(v.isCoreTeam),
                                    linkedinUrl: v.linkedinUrl || v.socials?.linkedin || "",
                                    xUrl: v.xUrl || v.socials?.x || "",
                                    instagramUrl: v.instagramUrl || v.socials?.instagram || "",
                                    githubUrl: v.githubUrl || v.socials?.github || "",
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
                                onClick={async () => {
                                  const confirmed = await confirmDelete({
                                    title: "Supprimer le bénévole ?",
                                    subject: "le bénévole",
                                    itemName: v.name,
                                  });
                                  if (!confirmed) return;
                                  persist(
                                    { ...data, volunteers: data.volunteers.filter((x) => x.id !== v.id) },
                                    "Bénévole supprimé."
                                  );
                                  void syncToApi("/volunteers/" + encodeURIComponent(v.id), "DELETE");
                                }}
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

          {/* GOODIES TABLE & PROMO CODES */}
          {tab === "goodies" && (
            <div className="space-y-6">
              {(() => {
                const boutiqueOn = data.settings.boutiqueEnabled !== false;
                const setBoutiqueEnabled = (next: boolean) => {
                  persist(
                    { ...data, settings: { ...data.settings, boutiqueEnabled: next } },
                    next
                      ? "Boutique réactivée : elle est de nouveau visible sur le site public."
                      : "Boutique désactivée : elle est masquée du site public."
                  );
                };
                return (
                  <section
                    aria-label="Visibilité de la boutique"
                    className="flex flex-col gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between print:hidden"
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                          boutiqueOn
                            ? "border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]"
                            : "border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]"
                        }`}
                      >
                        <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-bold text-[#161519]">Boutique Goodies sur le site public</h2>
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              boutiqueOn
                                ? "border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]"
                                : "border-[#E0E3E7] bg-[#F1F3F4] text-[#5F6368]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${boutiqueOn ? "bg-[#34A853]" : "bg-[#9AA0A6]"}`}
                              aria-hidden="true"
                            />
                            {boutiqueOn ? "Boutique ouverte au public" : "Boutique désactivée"}
                          </span>
                        </div>
                        <p className="max-w-2xl text-xs leading-relaxed text-[#5F6368]">
                          {boutiqueOn
                            ? "La boutique est visible dans la barre de navigation, le menu mobile et le pied de page, et les visiteurs peuvent réserver des goodies."
                            : "Le lien Boutique est masqué de la barre de navigation, du menu mobile et du pied de page. Un accès direct à /boutique affiche « Boutique temporairement fermée » sans prise de commande."}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isReadOnlyUser}
                      onClick={async () => {
                        if (boutiqueOn) {
                          const ok = await confirmAction({
                            title: "Désactiver la boutique ?",
                            text: "Le lien Boutique sera masqué du site public et les visiteurs ne pourront plus passer de commande jusqu'à la réactivation.",
                            confirmText: "Désactiver la boutique",
                            cancelText: "Annuler",
                            danger: true,
                          });
                          if (!ok) return;
                          setBoutiqueEnabled(false);
                        } else {
                          setBoutiqueEnabled(true);
                        }
                      }}
                      className={`inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        boutiqueOn
                          ? "border-[#F3C7C3] bg-white text-[#C5221F] hover:bg-[#FCE8E6]"
                          : "border-[#1E8E3E] bg-[#1E8E3E] text-white hover:bg-[#137333]"
                      }`}
                    >
                      {boutiqueOn ? "Désactiver la boutique" : "Réactiver la boutique"}
                    </button>
                  </section>
                );
              })()}
              <div className="inline-flex items-center rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-1 print:hidden">
                <button
                  type="button"
                  onClick={() => setGoodiesSubTab("catalog")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    goodiesSubTab === "catalog"
                      ? "bg-white text-[#161519] shadow-xs"
                      : "text-[#5F6368] hover:text-[#161519]"
                  }`}
                >
                  Catalogue Goodies
                </button>
                <button
                  type="button"
                  onClick={() => setGoodiesSubTab("promos")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    goodiesSubTab === "promos"
                      ? "bg-white text-[#161519] shadow-xs"
                      : "text-[#5F6368] hover:text-[#161519]"
                  }`}
                >
                  Codes promo
                </button>
                <button
                  type="button"
                  onClick={() => setGoodiesSubTab("orders")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    goodiesSubTab === "orders"
                      ? "bg-white text-[#161519] shadow-xs"
                      : "text-[#5F6368] hover:text-[#161519]"
                  }`}
                >
                  Commandes &amp; CA
                </button>
              </div>

              {goodiesSubTab === "promos" ? (
                <PromoCodesManager
                  apiUrl={API_URL}
                  canDelete={hasPermission(currentUser, "can_delete")}
                  isReadOnly={isReadOnlyUser}
                  onNotify={notify}
                />
              ) : goodiesSubTab === "orders" ? (
                <OrdersManager
                  apiUrl={API_URL}
                  canDelete={hasPermission(currentUser, "can_delete")}
                  isReadOnly={isReadOnlyUser}
                  onNotify={notify}
                />
              ) : (
                <>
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
                  void syncToApi("/goodies", "POST", g);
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
                              onClick={async () => {
                                const confirmed = await confirmDelete({
                                  title: "Supprimer l'article ?",
                                  subject: "l'article",
                                  itemName: g.name,
                                });
                                if (!confirmed) return;
                                persist(
                                  { ...data, goodies: data.goodies.filter((x) => x.id !== g.id) },
                                  "Article supprimé."
                                );
                                void syncToApi("/goodies/" + encodeURIComponent(g.id), "DELETE");
                              }}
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
                </>
              )}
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
                persist(
                  {
                    ...data,
                    calls: data.calls.map((c) => (c.type === updated.type ? updated : c)),
                  },
                  "Configuration du Call mise à jour."
                );
                void syncCallToApi(updated);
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
                if (API_URL && added.length > 0) {
                  fetch(API_URL + "/admin/newsletter/subscribers/import", {
                    method: "POST",
                    headers: authHeaders(),
                    body: JSON.stringify({ subscribers: added.map((a) => ({ email: a.email, name: a.name })) }),
                  }).catch(() => {});
                }
                persist(
                  {
                    ...data,
                    newsletterSubscribers: [...added, ...data.newsletterSubscribers],
                  },
                  added.length + " nouveaux abonnés importés depuis le CSV (doublons ignorés)."
                );
              }}
              onDeleteSubscriber={async (id) => {
                const subscriber = data.newsletterSubscribers.find((s) => s.id === id);
                const confirmed = await confirmDelete({
                  title: "Retirer l'abonné ?",
                  text:
                    "Retirer définitivement " +
                    (subscriber ? "« " + (subscriber.name || subscriber.email) + " » (" + subscriber.email + ")" : "cet abonné") +
                    " de la newsletter ? Cette action est irréversible.",
                  confirmText: "Retirer définitivement",
                });
                if (!confirmed) return;
                if (API_URL) {
                  fetch(API_URL + "/admin/newsletter/subscribers/" + encodeURIComponent(id), {
                    method: "DELETE",
                    headers: authHeaders(),
                  }).catch(() => {});
                }
                persist(
                  {
                    ...data,
                    newsletterSubscribers: data.newsletterSubscribers.filter((s) => s.id !== id),
                  },
                  "Abonné retiré."
                );
              }}
              onSendBroadcast={handleSendBroadcast}
              onUpdateMailerLite={(cfg: MailerLiteConfig) =>
                persist({ ...data, mailerLite: cfg }, "Configuration MailerLite sauvegardée.")
              }
            />
          )}

          {/* ÉDITIONS · CYCLE DE VIE */}
          {tab === "checkin" && (
            <CheckinManager
              apiUrl={API_URL}
              events={data.events}
              authHeaders={authHeaders}
              onToast={(msg) => setToast(msg)}
            />
          )}

          {tab === "certificates" && (
            <CertificatesManager
              apiUrl={API_URL}
              readOnly={isReadOnlyUser}
              onNotify={(msg) => setToast(msg)}
            />
          )}

          {tab === "editions" && (
            <EditionsManager
              apiUrl={API_URL}
              authHeaders={authHeaders}
              onUploadImage={handleUploadImage}
              onNotify={notify}
              onUnauthorized={handleLogout}
              isReadOnly={isReadOnlyUser}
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
            <AutomationsManager
              automations={data.automations}
              apiUrl={API_URL}
              currentUserEmail={currentUser.email || "info@gdglome.org"}
              isReadOnly={isReadOnlyUser}
              onSaveRule={async (updatedRule) => {
                const next = data.automations.map((r) =>
                  r.id === updatedRule.id ? updatedRule : r
                );
                persist({ ...data, automations: next }, "Règle d'automatisation mise à jour.");
                await syncToApi("/automations/" + updatedRule.id, "PUT", updatedRule);
              }}
              onUploadImage={handleUploadImage}
              onNotify={notify}
            />
          )}

          {tab === "audit-logs" &&
            (hasPermission(currentUser, "view_audit_logs") ? (
              <AuditLogsManager authHeaders={authHeaders} onUnauthorized={handleLogout} />
            ) : (
              <AuditAccessDenied />
            ))}

          {tab === "users" && currentUser.role === "super_admin" && (
            <AdminUsersManager
              currentUser={currentUser}
              authHeaders={authHeaders}
              onNotify={notify}
              onUnauthorized={handleLogout}
            />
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
                      <th className="px-3 py-2 font-bold">Statut</th>
                      <th className="px-3 py-2 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE4ED]">
                    {regsModalList.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-bold">{r.fullName}</td>
                        <td className="px-3 py-2 text-[#4285F4]">{r.email}</td>
                        <td className="px-3 py-2">
                          <span
                            className={
                              "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold " +
                              (r.status === "rejected"
                                ? "bg-[#FCE8E6] text-[#C5221F]"
                                : r.status === "pending"
                                ? "bg-[#FEF7E0] text-[#B06000]"
                                : "bg-[#E6F4EA] text-[#137333]")
                            }
                          >
                            {r.status === "rejected"
                              ? "Refusée"
                              : r.status === "pending"
                              ? "En attente"
                              : "Approuvée"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right space-x-1.5 whitespace-nowrap">
                          {r.status !== "approved" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateRegistrationStatus(r.id, "approved")}
                              className="rounded-lg bg-[#34A853] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#2a8f46]"
                            >
                              Approuver
                            </button>
                          )}
                          {r.status !== "rejected" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateRegistrationStatus(r.id, "rejected")}
                              className="rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2.5 py-1 text-[11px] font-bold text-[#C5221F] hover:bg-[#FCE8E6]"
                            >
                              Refuser
                            </button>
                          )}
                        </td>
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
      <ChangePasswordDialog
        open={mustChangePassword || passwordDialogOpen}
        forced={mustChangePassword}
        userEmail={currentUser.email}
        onClose={() => setPasswordDialogOpen(false)}
        onChanged={(updated) => {
          const nextUser = updated
            ? { ...updated, mustChangePassword: false }
            : { ...currentUser, mustChangePassword: false };
          setCurrentUser(nextUser);
          saveStoredAdminUser(nextUser);
          // Garde la fenêtre ouverte pour afficher la confirmation.
          setPasswordDialogOpen(true);
        }}
        onLogout={handleLogout}
        onUnauthorized={handleLogout}
      />
</div>
  );
}
