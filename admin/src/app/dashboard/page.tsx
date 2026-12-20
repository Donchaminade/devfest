"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MousePointerClick,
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
  AdminDataBundle,
  INITIAL_ADMIN_DATA,
  loadLocalAdminData,
  DEFAULT_VOLUNTEER_ROLES,
  DEFAULT_VOLUNTEER_CELLULES,
  saveLocalAdminData,
} from "@/lib/admin-store";

type SectionTab =
  | "overview"
  | "ctas"
  | "events"
  | "gallery"
  | "volunteers"
  | "goodies"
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
      { id: "gallery", label: "Galerie Photos", icon: ImageIcon },
      { id: "volunteers", label: "Bénévoles", icon: Users },
      { id: "goodies", label: "Boutique Goodies", icon: ShoppingBag },
      { id: "archives", label: "Archives DevFest", icon: Archive },
    ],
  },
  {
    title: "CONTRÔLE",
    items: [
      { id: "automations", label: "Automatisations & J-", icon: Bell, badge: true },
    ],
  },
];

const TAB_LABELS: Record<SectionTab, string> = {
  overview: "Vue d'ensemble",
  ctas: "Boutons CTA & Inscriptions",
  events: "Événements & Agenda",
  gallery: "Galerie Photos",
  volunteers: "Bénévoles & Équipe",
  goodies: "Boutique Goodies",
  archives: "Archives DevFest",
  automations: "Automatisations & J-",
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<SectionTab>("overview");
  const [period, setPeriod] = useState<"30j" | "90j" | "all">("all");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [data, setData] = useState<AdminDataBundle>(INITIAL_ADMIN_DATA);
  const [toast, setToast] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "event" | "volunteer" | "goodie" | "gallery";
    id: string;
    label: string;
  } | null>(null);

  const [newEvt, setNewEvt] = useState({
    title: "",
    category: "Meetup",
    date: "2027-06-15",
    startTime: "09:00",
    endTime: "15:00",
    venue: "Lomé, Togo",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    image: "",
    featured: true,
  });
  const [newVol, setNewVol] = useState({
    name: "",
    role: "Bénévole GDG Lomé",
    cellule: "Logistique",
    editions: "DevFest 2026",
    bio: "",
    contribution: "",
    photo: "",
    roles: [] as string[],
    cellules: [] as string[],
  });
  const [editingVolId, setEditingVolId] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newCelluleName, setNewCelluleName] = useState("");
  const [newGoodie, setNewGoodie] = useState({
    name: "",
    category: "Textile",
    priceLabel: "5 000 F CFA",
    promoPriceLabel: "",
    onPromo: false,
    image: "",
    status: "Disponible" as "Disponible" | "Précommande" | "Épuisé",
  });
  const [newPhoto, setNewPhoto] = useState({
    src: "",
    caption: "",
    edition: "DevFest 2026",
  });

  useEffect(() => {
    const token = localStorage.getItem("gdg-admin-token");
    if (!token) {
      router.replace("/");
      return;
    }
    const loaded = loadLocalAdminData();
    if (!loaded.settings.homeCtas || loaded.settings.homeCtas.length === 0) {
      loaded.settings.homeCtas = INITIAL_ADMIN_DATA.settings.homeCtas;
    }
    if (!loaded.gallery) {
      loaded.gallery = INITIAL_ADMIN_DATA.gallery;
    }
    setData(loaded);
  }, [router]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const persist = (next: AdminDataBundle, msg: string) => {
    setData(next);
    saveLocalAdminData(next);
    showToast(msg);
  };

  const handleLogout = () => {
    localStorage.removeItem("gdg-admin-token");
    router.replace("/");
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdg-lome-admin-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Sauvegarde JSON exportée.");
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
        showToast("Fichier JSON invalide.");
      }
    };
    reader.readAsText(file);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "event") {
      persist(
        { ...data, events: data.events.filter((x) => x.id !== deleteTarget.id) },
        "Événement supprimé."
      );
    } else if (deleteTarget.kind === "volunteer") {
      persist(
        { ...data, volunteers: data.volunteers.filter((x) => x.id !== deleteTarget.id) },
        "Bénévole supprimé."
      );
    } else if (deleteTarget.kind === "goodie") {
      persist(
        { ...data, goodies: data.goodies.filter((x) => x.id !== deleteTarget.id) },
        "Article supprimé de la boutique."
      );
    } else if (deleteTarget.kind === "gallery") {
      persist(
        { ...data, gallery: (data.gallery || []).filter((x) => x.id !== deleteTarget.id) },
        "Photo supprimée de la galerie."
      );
    }
    setDeleteTarget(null);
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

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#111318] text-slate-300">
      {/* Subtle 4-color Google trim at top of dark sidebar */}
      <div className="grid grid-cols-4 h-[3px] w-full shrink-0" aria-hidden="true">
        <div className="bg-[#4285F4]" />
        <div className="bg-[#EA4335]" />
        <div className="bg-[#F9AB00]" />
        <div className="bg-[#34A853]" />
      </div>

      {/* Brand Header */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-white/[0.06]">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] border border-white/10">
          <svg viewBox="0 0 36 24" className="h-4 w-auto" aria-hidden="true">
            <path d="M12.6 2.3L2.8 12l9.8 9.7" stroke="#4285F4" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M23.4 2.3L33.2 12l-9.8 9.7" stroke="#34A853" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-white leading-tight truncate">GDG Lomé</p>
          <p className="text-[11px] text-slate-400 truncate">Console d&apos;administration</p>
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenu(false);
                    }}
                    className={
                      "flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer " +
                      (active
                        ? "bg-[#4285F4] text-white shadow-sm"
                        : "text-slate-400 hover:bg-white/[0.06] hover:text-white")
                    }
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && pendingPostersCount > 0 && (
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[10px] font-bold " +
                          (active
                            ? "bg-white/20 text-white"
                            : "bg-[#4285F4] text-white")
                        }
                      >
                        {pendingPostersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom User Profile & Logout */}
      <div className="border-t border-white/[0.06] p-4 space-y-3">
        <div className="flex items-center gap-3">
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
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-[#EA4335]/15 hover:border-[#EA4335]/40 hover:text-[#F28B82] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Déconnexion
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] text-[#111318]">
      {/* Desktop Fixed Dark Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-[100dvh]">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenu(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Crisp White Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200/80 px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="text-slate-400 font-medium">Admin</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {TAB_LABELS[tab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
              {API_URL ? "API Hostinger" : "Mode local"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34A853]/25 bg-[#E6F4EA] px-3 py-1 text-[11px] font-semibold text-[#137333]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34A853]" />
              Synchronisé
            </span>
            <button
              type="button"
              onClick={() => setTab("automations")}
              aria-label="Voir les alertes et affiches en attente"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:border-[#4285F4] hover:text-[#4285F4] cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {pendingPostersCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4285F4] px-1 text-[9px] font-bold text-white">
                  {pendingPostersCount}
                </span>
              )}
            </button>
            <a
              href="https://devfest-beta.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              title="Ouvrir le site public"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#4285F4] hover:text-[#4285F4]"
            >
              Site public
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto space-y-6">
          {toast && (
            <div className="flex items-center gap-2 rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-4 py-2.5 text-xs font-semibold text-[#137333]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {toast}
            </div>
          )}

          {/* TAB 1: VUE D'ENSEMBLE (Default SaaS Dashboard matching Chaminade's reference in GDG Google colors!) */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Top Greeting + Quick Actions */}
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    DIMANCHE 20 DÉCEMBRE 2026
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
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#4285F4] cursor-pointer shadow-2xs"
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
                          : "text-slate-500 hover:text-slate-800")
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#4285F4] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#4285F4] cursor-pointer">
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

          {/* TAB 2: BOUTONS CTA & LIENS D'INSCRIPTION (Individual ON/OFF + Redirect URL per Home CTA!) */}
          {tab === "ctas" && (
            <div className="space-y-6">
              {/* Individual Home CTA Buttons Manager */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Boutons CTA de la page d&apos;accueil
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Activez ou désactivez chaque bouton individuellement et modifiez son lien de redirection.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#4285F4]">
                    {activeCtasCount} / {(data.settings.homeCtas || []).length} actifs
                  </span>
                </div>

                <div className="space-y-3">
                  {(data.settings.homeCtas || []).map((cta) => (
                    <div
                      key={cta.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-[#111318] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                            {cta.slot}
                          </span>
                          <span
                            className={
                              "rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
                              (cta.enabled
                                ? "bg-[#E6F4EA] text-[#137333]"
                                : "bg-[#FCE8E6] text-[#C5221F]")
                            }
                          >
                            {cta.enabled ? "Actif" : "Désactivé"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            persist(
                              {
                                ...data,
                                settings: {
                                  ...data.settings,
                                  homeCtas: (data.settings.homeCtas || []).map((b) =>
                                    b.id === cta.id ? { ...b, enabled: !b.enabled } : b
                                  ),
                                },
                              },
                              cta.enabled
                                ? `Bouton « ${cta.label} » désactivé.`
                                : `Bouton « ${cta.label} » activé.`
                            )
                          }
                          className={
                            "rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer " +
                            (cta.enabled
                              ? "bg-[#4285F4] text-white hover:bg-[#2b6ee0]"
                              : "border border-slate-300 bg-white text-slate-700 hover:border-[#4285F4]")
                          }
                        >
                          {cta.enabled ? "Désactiver" : "Activer"}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Libellé du bouton
                          </label>
                          <input
                            value={cta.label}
                            onChange={(e) =>
                              persist(
                                {
                                  ...data,
                                  settings: {
                                    ...data.settings,
                                    homeCtas: (data.settings.homeCtas || []).map((b) =>
                                      b.id === cta.id ? { ...b, label: e.target.value } : b
                                    ),
                                  },
                                },
                                "Libellé mis à jour."
                              )
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#4285F4]"
                          />
                        </div>
                        <div className="md:col-span-6">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Lien de redirection (URL interne /agenda ou https://...)
                          </label>
                          <input
                            value={cta.url}
                            onChange={(e) =>
                              persist(
                                {
                                  ...data,
                                  settings: {
                                    ...data.settings,
                                    homeCtas: (data.settings.homeCtas || []).map((b) =>
                                      b.id === cta.id ? { ...b, url: e.target.value } : b
                                    ),
                                  },
                                },
                                "Lien de redirection mis à jour."
                              )
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#4285F4]"
                          />
                        </div>
                        <div className="md:col-span-2 flex items-end pb-1.5">
                          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cta.openInNewTab}
                              onChange={(e) =>
                                persist(
                                  {
                                    ...data,
                                    settings: {
                                      ...data.settings,
                                      homeCtas: (data.settings.homeCtas || []).map((b) =>
                                        b.id === cta.id
                                          ? { ...b, openInNewTab: e.target.checked }
                                          : b
                                      ),
                                    },
                                  },
                                  "Option d'ouverture mise à jour."
                                )
                              }
                              className="rounded accent-[#4285F4]"
                            />
                            Nouvel onglet
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Global Registration Navbar CTA */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Bouton global d&apos;inscription (Barre de navigation)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Si désactivé, affiche le message de fermeture sur le site public.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      persist(
                        {
                          ...data,
                          settings: {
                            ...data.settings,
                            registrationActive: !data.settings.registrationActive,
                          },
                        },
                        data.settings.registrationActive
                          ? "Inscriptions globales désactivées."
                          : "Inscriptions globales activées."
                      )
                    }
                    className={
                      "rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer " +
                      (data.settings.registrationActive
                        ? "bg-[#34A853] text-white"
                        : "bg-slate-200 text-slate-700")
                    }
                  >
                    {data.settings.registrationActive ? "Inscriptions : ON" : "Inscriptions : OFF"}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      URL d&apos;inscription (Bevy, Google Form, billetterie...)
                    </label>
                    <input
                      value={data.settings.registrationUrl}
                      onChange={(e) =>
                        persist(
                          {
                            ...data,
                            settings: { ...data.settings, registrationUrl: e.target.value },
                          },
                          "URL globale enregistrée."
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Message si inscriptions fermées
                    </label>
                    <input
                      value={data.settings.registrationClosedLabel}
                      onChange={(e) =>
                        persist(
                          {
                            ...data,
                            settings: {
                              ...data.settings,
                              registrationClosedLabel: e.target.value,
                            },
                          },
                          "Message enregistré."
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ÉVÉNEMENTS & AGENDA */}
          {tab === "events" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Ajouter un événement &amp; son affiche
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={newEvt.title}
                    onChange={(e) => setNewEvt({ ...newEvt, title: e.target.value })}
                    placeholder="Titre de l'événement"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <input
                    type="date"
                    value={newEvt.date}
                    onChange={(e) => setNewEvt({ ...newEvt, date: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <input
                    value={newEvt.venue}
                    onChange={(e) => setNewEvt({ ...newEvt, venue: e.target.value })}
                    placeholder="Lieu (ex: Blue Zone, Lomé)"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#4285F4] bg-[#E8F0FE]/40 px-3.5 py-2 text-xs font-semibold text-[#4285F4] cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {newEvt.image ? "Affiche sélectionnée ✓" : "Uploader l'affiche de l'événement"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(ev) => {
                        const f = ev.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setNewEvt((prev) => ({ ...prev, image: String(r.result) }));
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newEvt.title.trim()) return;
                      persist(
                        {
                          ...data,
                          events: [
                            {
                              id: "evt-" + Date.now(),
                              slug: newEvt.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                              title: newEvt.title.trim(),
                              category: newEvt.category,
                              date: newEvt.date,
                              startTime: newEvt.startTime,
                              endTime: newEvt.endTime,
                              venue: newEvt.venue,
                              format: "Présentiel",
                              description: "",
                              status: "upcoming",
                              registrationUrl: newEvt.registrationUrl,
                              registrationLabel: "S'inscrire",
                              registrationActive: true,
                              image: newEvt.image || "/images/posters/build-with-ai-2027.svg",
                              featured: newEvt.featured,
                            },
                            ...data.events,
                          ],
                        },
                        "Événement ajouté à l'agenda."
                      );
                      setNewEvt({ ...newEvt, title: "", image: "" });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Publier l&apos;événement
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {data.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{ev.title}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-xs text-slate-500">
                          {ev.date} · {ev.venue}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            persist(
                              {
                                ...data,
                                events: data.events.map((e) =>
                                  e.id === ev.id ? { ...e, featured: !e.featured } : e
                                ),
                              },
                              ev.featured
                                ? "Retiré des prochains rendez-vous."
                                : "Mis en avant dans Prochains rendez-vous."
                            )
                          }
                          className={
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer " +
                            (ev.featured
                              ? "bg-[#FEF7E0] text-[#B06000]"
                              : "bg-slate-100 text-slate-600")
                          }
                        >
                          <Star className="h-3 w-3" />
                          {ev.featured ? "À la une (Accueil)" : "Mettre à la une"}
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ kind: "event", id: ev.id, label: ev.title })
                      }
                      aria-label="Supprimer l'événement"
                      className="rounded-xl p-2 text-slate-400 hover:bg-[#FCE8E6] hover:text-[#EA4335] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: GALERIE PHOTOS */}
          {tab === "gallery" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Ajouter une photo à la Galerie
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={newPhoto.caption}
                    onChange={(e) => setNewPhoto({ ...newPhoto, caption: e.target.value })}
                    placeholder="Légende de la photo"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <select
                    value={newPhoto.edition}
                    onChange={(e) => setNewPhoto({ ...newPhoto, edition: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  >
                    <option value="DevFest 2026">DevFest 2026</option>
                    <option value="Google I/O Extended">Google I/O Extended</option>
                    <option value="DevFest 2025">DevFest 2025</option>
                    <option value="Build with AI">Build with AI</option>
                  </select>
                  <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#4285F4] bg-[#E8F0FE]/40 px-3 py-2 text-xs font-semibold text-[#4285F4] cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {newPhoto.src ? "Photo sélectionnée ✓" : "Uploader une photo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(ev) => {
                        const f = ev.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setNewPhoto((prev) => ({ ...prev, src: String(r.result) }));
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    value={newPhoto.src.startsWith("data:") ? "" : newPhoto.src}
                    onChange={(e) => setNewPhoto({ ...newPhoto, src: e.target.value })}
                    placeholder="Ou coller une URL d'image (https://...)"
                    className="flex-1 min-w-[220px] rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPhoto.src.trim()) return;
                      persist(
                        {
                          ...data,
                          gallery: [
                            {
                              id: "gal-" + Date.now(),
                              src: newPhoto.src.trim(),
                              caption: newPhoto.caption.trim() || "Instant GDG Lomé",
                              edition: newPhoto.edition,
                            },
                            ...(data.gallery || []),
                          ],
                        },
                        "Photo ajoutée à la galerie."
                      );
                      setNewPhoto({ src: "", caption: "", edition: "DevFest 2026" });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter à la galerie
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(data.gallery || []).map((photo) => (
                  <div
                    key={photo.id}
                    className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden"
                  >
                    <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                      <img src={photo.src} alt={photo.caption} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#4285F4]">
                          {photo.edition}
                        </span>
                        <p className="mt-1 text-xs font-semibold text-slate-900 truncate">
                          {photo.caption}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: "gallery", id: photo.id, label: photo.caption })
                        }
                        aria-label="Supprimer cette photo"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FCE8E6] hover:text-[#EA4335] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: BÉNÉVOLES */}
          {tab === "volunteers" && (() => {
            const roleOptions = Array.isArray(data.settings.volunteerRoles) ? data.settings.volunteerRoles : DEFAULT_VOLUNTEER_ROLES;
            const celluleOptions = Array.isArray(data.settings.volunteerCellules) ? data.settings.volunteerCellules : DEFAULT_VOLUNTEER_CELLULES;
            const addTaxonomy = (kind: "roles" | "cellules", value: string) => {
              const name = value.trim();
              if (!name) return;
              const current = kind === "roles" ? roleOptions : celluleOptions;
              if (current.some((x) => x.toLowerCase() === name.toLowerCase())) return;
              persist(
                {
                  ...data,
                  settings: {
                    ...data.settings,
                    [kind === "roles" ? "volunteerRoles" : "volunteerCellules"]: [...current, name],
                  },
                },
                kind === "roles" ? "Rôle ajouté." : "Cellule ajoutée."
              );
            };
            const removeTaxonomy = (kind: "roles" | "cellules", name: string) => {
              const current = kind === "roles" ? roleOptions : celluleOptions;
              persist(
                {
                  ...data,
                  settings: {
                    ...data.settings,
                    [kind === "roles" ? "volunteerRoles" : "volunteerCellules"]: current.filter((x) => x !== name),
                  },
                },
                kind === "roles" ? "Rôle retiré." : "Cellule retirée."
              );
            };
            const resetVolForm = () => {
              setEditingVolId(null);
              setNewVol({ name: "", role: "", cellule: "", editions: "DevFest 2026", bio: "", contribution: "", photo: "", roles: [], cellules: [] });
            };
            const saveVolunteer = () => {
              if (!newVol.name.trim()) return;
              const roles = newVol.roles.length ? newVol.roles : ["Bénévole"];
              const cellules = newVol.cellules.length ? newVol.cellules : ["Organisation"];
              const editions = newVol.editions
                .split(",")
                .map((ed) => ed.trim())
                .filter(Boolean);
              const payload = {
                name: newVol.name.trim(),
                role: roles.join(" · "),
                roles,
                cellule: cellules[0],
                cellules,
                editions: editions.length ? editions : ["DevFest 2026"],
                bio: newVol.bio,
                contribution: newVol.contribution || newVol.bio || "Contribution communautaire GDG Lomé.",
                photo: newVol.photo || "/images/leads/seti-afanou.webp",
              };
              if (editingVolId) {
                persist(
                  {
                    ...data,
                    volunteers: data.volunteers.map((v) =>
                      v.id === editingVolId
                        ? { ...v, ...payload, badge: v.badge || roles[0] || "Bénévole" }
                        : v
                    ),
                  },
                  "Fiche mise à jour."
                );
              } else {
                persist(
                  {
                    ...data,
                    volunteers: [
                      {
                        id: "vol-" + Date.now(),
                        slug: newVol.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                        badge: roles[0] || "Bénévole",
                        ...payload,
                      },
                      ...data.volunteers,
                    ],
                  },
                  "Bénévole ajouté."
                );
              }
              resetVolForm();
            };
            const chip = (label: string, onRemove: () => void, tone: "blue" | "green") => (
              <span
                key={label}
                className={
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " +
                  (tone === "blue" ? "bg-[#E8F0FE] text-[#1a56c4]" : "bg-[#E6F4EA] text-[#1E7A38]")
                }
              >
                {label}
                <button type="button" onClick={onRemove} aria-label={"Retirer " + label} className="cursor-pointer opacity-70 hover:opacity-100">
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
            return (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Gérer les Cellules &amp; Rôles</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Ces listes alimentent les menus déroulants des fiches bénévoles et organisateurs.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Rôles</h3>
                    <div className="flex flex-wrap gap-2">
                      {roleOptions.map((role) => chip(role, () => removeTaxonomy("roles", role), "blue"))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={newRoleName}
                        onChange={(e) => setNewRoleName(e.target.value)}
                        placeholder="Nouveau rôle"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addTaxonomy("roles", newRoleName);
                          setNewRoleName("");
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#4285F4] px-3 py-2 text-xs font-bold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" /> Ajouter
                      </button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Cellules</h3>
                    <div className="flex flex-wrap gap-2">
                      {celluleOptions.map((cel) => chip(cel, () => removeTaxonomy("cellules", cel), "green"))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={newCelluleName}
                        onChange={(e) => setNewCelluleName(e.target.value)}
                        placeholder="Nouvelle cellule"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addTaxonomy("cellules", newCelluleName);
                          setNewCelluleName("");
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#34A853] px-3 py-2 text-xs font-bold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" /> Ajouter
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editingVolId ? "Modifier la fiche" : "Ajouter un bénévole ou un organisateur"}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    value={newVol.name}
                    onChange={(e) => setNewVol({ ...newVol, name: e.target.value })}
                    placeholder="Nom complet"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <input
                    value={newVol.editions}
                    onChange={(e) => setNewVol({ ...newVol, editions: e.target.value })}
                    placeholder="Éditions (ex. DevFest 2026, DevFest 2023)"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Rôles (plusieurs possibles)</label>
                    <select
                      value=""
                      onChange={(e) => {
                        const value = e.target.value;
                        if (!value || newVol.roles.includes(value)) return;
                        setNewVol({ ...newVol, roles: [...newVol.roles, value] });
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                    >
                      <option value="">Choisir un rôle…</option>
                      {roleOptions.filter((r) => !newVol.roles.includes(r)).map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-2">
                      {newVol.roles.map((role) => chip(role, () => setNewVol({ ...newVol, roles: newVol.roles.filter((x) => x !== role) }), "blue"))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Cellules (plusieurs possibles)</label>
                    <select
                      value=""
                      onChange={(e) => {
                        const value = e.target.value;
                        if (!value || newVol.cellules.includes(value)) return;
                        setNewVol({ ...newVol, cellules: [...newVol.cellules, value] });
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                    >
                      <option value="">Choisir une cellule…</option>
                      {celluleOptions.filter((c) => !newVol.cellules.includes(c)).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-2">
                      {newVol.cellules.map((cel) => chip(cel, () => setNewVol({ ...newVol, cellules: newVol.cellules.filter((x) => x !== cel) }), "green"))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <textarea
                    value={newVol.bio}
                    onChange={(e) => setNewVol({ ...newVol, bio: e.target.value })}
                    placeholder="Bio / À propos"
                    rows={2}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <textarea
                    value={newVol.contribution}
                    onChange={(e) => setNewVol({ ...newVol, contribution: e.target.value })}
                    placeholder="Contribution & impact"
                    rows={2}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#4285F4] bg-[#E8F0FE]/40 px-3.5 py-2 text-xs font-semibold text-[#4285F4]">
                    <Upload className="h-3.5 w-3.5" />
                    {newVol.photo ? "Photo chargée ✓" : "Uploader la photo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () => setNewVol((prev) => ({ ...prev, photo: String(reader.result) }));
                        reader.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={saveVolunteer}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {editingVolId ? "Enregistrer les modifications" : "Ajouter la fiche"}
                  </button>
                  {editingVolId && (
                    <button type="button" onClick={resetVolForm} className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                      Annuler
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {data.volunteers.map((v) => {
                  const roles = v.roles?.length ? v.roles : v.role ? [v.role] : [];
                  const cellules = v.cellules?.length ? v.cellules : v.cellule ? [v.cellule] : [];
                  return (
                    <div key={v.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <img src={v.photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">{v.name}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {roles.map((role) => (
                              <span key={"r" + role} className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1a56c4]">{role}</span>
                            ))}
                            {cellules.map((cel) => (
                              <span key={"c" + cel} className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E7A38]">{cel}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVolId(v.id);
                            setNewVol({
                              name: v.name,
                              role: v.role,
                              cellule: v.cellule,
                              editions: v.editions?.length ? v.editions.join(", ") : "DevFest 2026",
                              bio: v.bio || "",
                              contribution: v.contribution || "",
                              photo: v.photo,
                              roles,
                              cellules,
                            });
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#4285F4]"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: "volunteer", id: v.id, label: v.name })}
                          aria-label="Supprimer ce bénévole"
                          className="cursor-pointer rounded-xl p-2 text-slate-400 hover:bg-[#FCE8E6] hover:text-[#EA4335]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })()}

          {/* TAB 6: BOUTIQUE GOODIES (with Promo price management!) */}
          {tab === "goodies" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Ajouter un goodie (avec gestion Promo)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    value={newGoodie.name}
                    onChange={(e) => setNewGoodie({ ...newGoodie, name: e.target.value })}
                    placeholder="Nom du produit"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <input
                    value={newGoodie.priceLabel}
                    onChange={(e) => setNewGoodie({ ...newGoodie, priceLabel: e.target.value })}
                    placeholder="Prix normal (ex: 5 000 F CFA)"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <input
                    value={newGoodie.promoPriceLabel}
                    onChange={(e) =>
                      setNewGoodie({
                        ...newGoodie,
                        promoPriceLabel: e.target.value,
                        onPromo: Boolean(e.target.value.trim()),
                      })
                    }
                    placeholder="Prix promo (optionnel)"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#EA4335]"
                  />
                  <select
                    value={newGoodie.status}
                    onChange={(e) =>
                      setNewGoodie({
                        ...newGoodie,
                        status: e.target.value as "Disponible" | "Précommande" | "Épuisé",
                      })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  >
                    <option value="Disponible">Disponible</option>
                    <option value="Précommande">Précommande</option>
                    <option value="Épuisé">Épuisé</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#4285F4] bg-[#E8F0FE]/40 px-3.5 py-2 text-xs font-semibold text-[#4285F4] cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {newGoodie.image ? "Photo produit chargée ✓" : "Uploader photo produit"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(ev) => {
                        const f = ev.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setNewGoodie((prev) => ({ ...prev, image: String(r.result) }));
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newGoodie.name.trim()) return;
                      persist(
                        {
                          ...data,
                          goodies: [
                            {
                              id: "gd-" + Date.now(),
                              name: newGoodie.name.trim(),
                              category: newGoodie.category,
                              priceLabel: newGoodie.priceLabel,
                              promoPriceLabel: newGoodie.promoPriceLabel || undefined,
                              onPromo: Boolean(newGoodie.onPromo && newGoodie.promoPriceLabel),
                              status: newGoodie.status,
                              sizes: ["S", "M", "L", "XL"],
                              description: "",
                              image: newGoodie.image || "/images/goodies/tshirt.webp",
                            },
                            ...data.goodies,
                          ],
                        },
                        "Article ajouté à la boutique."
                      );
                      setNewGoodie({ ...newGoodie, name: "", promoPriceLabel: "", onPromo: false, image: "" });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter à la boutique
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {data.goodies.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.category} ·{" "}
                        {item.onPromo && item.promoPriceLabel ? (
                          <>
                            <span className="line-through mr-1.5">{item.priceLabel}</span>
                            <span className="font-bold text-[#EA4335]">
                              {item.promoPriceLabel} (PROMO)
                            </span>
                          </>
                        ) : (
                          item.priceLabel
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          persist(
                            {
                              ...data,
                              goodies: data.goodies.map((g) =>
                                g.id === item.id
                                  ? {
                                      ...g,
                                      onPromo: !g.onPromo,
                                      promoPriceLabel: g.promoPriceLabel || "4 000 F CFA",
                                    }
                                  : g
                              ),
                            },
                            item.onPromo ? "Promo désactivée." : "Promo activée."
                          )
                        }
                        className={
                          "rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer " +
                          (item.onPromo
                            ? "bg-[#FCE8E6] text-[#EA4335]"
                            : "bg-slate-100 text-slate-600")
                        }
                      >
                        {item.onPromo ? "PROMO : ON" : "Activer Promo"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: "goodie", id: item.id, label: item.name })
                        }
                        aria-label="Supprimer cet article"
                        className="rounded-xl p-2 text-slate-400 hover:bg-[#FCE8E6] hover:text-[#EA4335] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: ARCHIVES DEVFEST */}
          {tab === "archives" && (
            <div className="space-y-4">
              {data.archives.map((arch) => (
                <div
                  key={arch.year}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#4285F4]">
                      Édition {arch.year}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">{arch.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {arch.dates} · {arch.attendees} participants · {arch.speakersCount} speakers
                    </p>
                  </div>
                  <a
                    href={`https://devfest-beta.vercel.app/archives/${arch.year}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#4285F4] hover:text-[#4285F4]"
                  >
                    Voir l&apos;archive
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          )}

          {/* TAB 8: AUTOMATISATIONS & J- (with poster upload & "Attendre l'affiche avant envoi") */}
          {tab === "automations" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Automatisations, Alertes &amp; Rappels J-
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Les rappels J-7, J-3, J-1 et Jour J attendent votre affiche si l&apos;option est activée.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    showToast("Test Cron J- simulé : les règles sans affiche ont été ignorées (skipped_no_poster).")
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#34A853] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2b9348] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Exécuter les rappels J-
                </button>
              </div>

              <div className="space-y-3">
                {data.automations.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{rule.name}</p>
                        {rule.days_before !== null && (
                          <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[10px] font-bold text-[#4285F4]">
                            {rule.days_before === 0 ? "Jour J" : `J-${rule.days_before}`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Canal : {rule.channel} → {rule.target}
                      </p>

                      {rule.trigger_type === "event_j_minus" && (
                        <div className="mt-3 flex flex-wrap items-center gap-2.5">
                          {rule.poster_url ? (
                            <img
                              src={rule.poster_url}
                              alt={`Affiche ${rule.name}`}
                              className="h-12 w-12 rounded-xl object-cover border border-slate-200"
                            />
                          ) : (
                            <span className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-500">
                              Aucune affiche attachée
                            </span>
                          )}
                          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-[#4285F4] cursor-pointer">
                            <Upload className="h-3.5 w-3.5 text-[#4285F4]" />
                            {rule.poster_url ? "Changer l'affiche" : "Uploader l'affiche"}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(ev) => {
                                const file = ev.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () =>
                                  persist(
                                    {
                                      ...data,
                                      automations: data.automations.map((r) =>
                                        r.id === rule.id
                                          ? { ...r, poster_url: String(reader.result) }
                                          : r
                                      ),
                                    },
                                    `Affiche attachée à « ${rule.name} ».`
                                  );
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              persist(
                                {
                                  ...data,
                                  automations: data.automations.map((r) =>
                                    r.id === rule.id
                                      ? { ...r, require_poster: !r.require_poster }
                                      : r
                                  ),
                                },
                                rule.require_poster
                                  ? "Envoi autorisé sans affiche."
                                  : "Attente de l'affiche activée avant envoi."
                              )
                            }
                            className={
                              "rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer " +
                              (rule.require_poster
                                ? "bg-[#FEF7E0] text-[#B06000]"
                                : "bg-slate-100 text-slate-600")
                            }
                          >
                            {rule.require_poster
                              ? "Attendre l'affiche avant envoi : ON"
                              : "Attendre l'affiche : OFF"}
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        persist(
                          {
                            ...data,
                            automations: data.automations.map((r) =>
                              r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                            ),
                          },
                          rule.enabled ? "Règle mise en pause." : "Règle activée."
                        )
                      }
                      className={
                        "rounded-full px-3.5 py-1 text-xs font-bold cursor-pointer " +
                        (rule.enabled
                          ? "bg-[#E6F4EA] text-[#137333]"
                          : "bg-slate-100 text-slate-500")
                      }
                    >
                      {rule.enabled ? "Actif" : "En pause"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Blurred-backdrop Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Confirmer la suppression</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Voulez-vous vraiment supprimer <strong>{deleteTarget.label}</strong> ? Cette action est immédiate.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-xl bg-[#EA4335] px-4 py-2 text-xs font-bold text-white hover:bg-[#d3382c] cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
