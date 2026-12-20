"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Bell,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Link2,
  Star,
  LogOut,
  Menu,
  Pencil,
  Play,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  API_URL,
  AdminArchive,
  AdminDataBundle,
  AdminEvent,
  AdminGoodie,
  AdminVolunteer,
  INITIAL_ADMIN_DATA,
  loadLocalAdminData,
  saveLocalAdminData,
} from "@/lib/admin-store";

type SectionTab =
  | "registration"
  | "events"
  | "volunteers"
  | "goodies"
  | "gallery"
  | "archives"
  | "automations";

const NAV_ITEMS: { id: SectionTab; label: string; icon: React.ElementType }[] = [
  { id: "registration", label: "Lien d'inscription", icon: Link2 },
  { id: "events", label: "Événements", icon: Calendar },
  { id: "volunteers", label: "Bénévoles", icon: Users },
  { id: "goodies", label: "Boutique Goodies", icon: ShoppingBag },
  { id: "gallery", label: "Galerie Photos", icon: ImageIcon },
  { id: "archives", label: "Archives DevFest", icon: Archive },
  { id: "automations", label: "Automatisations & J-", icon: Bell },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<SectionTab>("registration");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [data, setData] = useState<AdminDataBundle>(INITIAL_ADMIN_DATA);
  const [toast, setToast] = useState<string>("");
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "event" | "volunteer" | "goodie" | "gallery";
    id: string;
    label: string;
  } | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);

  // Quick-add form states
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
  });
  const [newGoodie, setNewGoodie] = useState({
    name: "",
    category: "Textile",
    priceLabel: "5 000 F CFA",
    promoPriceLabel: "",
    onPromo: false,
    image: "",
    status: "Disponible" as "Disponible" | "Précommande" | "Épuisé",
  });
  const [newPhoto, setNewPhoto] = useState({ src: "", caption: "", edition: "DevFest 2026" });
  const [newArch, setNewArch] = useState({
    year: 2025,
    title: "DevFest Lomé 2025",
    theme: "Construire avec l'IA et le Cloud",
    dates: "Novembre 2025",
    attendees: "450+",
  });

  useEffect(() => {
    const token = localStorage.getItem("gdg-admin-token");
    if (!token) {
      router.replace("/");
      return;
    }
    setData(loadLocalAdminData());
  }, [router]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  const persist = (next: AdminDataBundle, message?: string) => {
    setData(next);
    saveLocalAdminData(next);
    if (message) notify(message);
  };

  const logout = () => {
    localStorage.removeItem("gdg-admin-token");
    router.push("/");
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdg-lome-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    notify("Export JSON téléchargé.");
  };

  const importJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        persist({ ...INITIAL_ADMIN_DATA, ...parsed }, "Données JSON importées.");
      } catch {
        notify("Fichier JSON invalide.");
      }
    };
    reader.readAsText(file);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "event") {
      persist(
        { ...data, events: data.events.filter((e) => e.id !== deleteTarget.id) },
        "Événement supprimé."
      );
    } else if (deleteTarget.kind === "volunteer") {
      persist(
        {
          ...data,
          volunteers: data.volunteers.filter((v) => v.id !== deleteTarget.id),
        },
        "Bénévole supprimé."
      );
    } else if (deleteTarget.kind === "gallery") {
      persist({ ...data, gallery: (data.gallery || []).filter((p) => p.id !== deleteTarget.id) }, "Photo supprimée de la galerie.");
    } else if (deleteTarget.kind === "goodie") {
      persist(
        { ...data, goodies: data.goodies.filter((g) => g.id !== deleteTarget.id) },
        "Goodie supprimé."
      );
    }
    setDeleteTarget(null);
  };

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvt.title.trim()) return;
    const slug = newEvt.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const item: AdminEvent = {
      id: "evt-" + Date.now(),
      slug,
      title: newEvt.title.trim(),
      category: newEvt.category,
      date: newEvt.date,
      startTime: newEvt.startTime,
      endTime: newEvt.endTime,
      venue: newEvt.venue,
      format: "Présentiel",
      description: "Événement communautaire GDG Lomé.",
      status: "upcoming",
      registrationUrl: newEvt.registrationUrl,
      registrationLabel: "S'inscrire",
      registrationActive: true,
      image: "/images/gallery/devfest-2026-01.webp",
    };
    persist({ ...data, events: [item, ...data.events] }, "Événement ajouté.");
    setNewEvt({ ...newEvt, title: "" });
  };

  const addVolunteer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVol.name.trim()) return;
    const slug = newVol.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const item: AdminVolunteer = {
      id: "vol-" + Date.now(),
      slug,
      name: newVol.name.trim(),
      role: newVol.role,
      badge: "Bénévole",
      cellule: newVol.cellule,
      editions: newVol.editions.split(",").map((s) => s.trim()).filter(Boolean),
      contribution: newVol.contribution || "Contribution active au sein de la cellule.",
      photo: "/images/leads/seti-afanou.webp",
    };
    persist({ ...data, volunteers: [item, ...data.volunteers] }, "Bénévole ajouté.");
    setNewVol({ ...newVol, name: "", contribution: "" });
  };

  const addGoodie = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoodie.name.trim()) return;
    const item: AdminGoodie = {
      id: "gd-" + Date.now(),
      name: newGoodie.name.trim(),
      category: newGoodie.category,
      priceLabel: newGoodie.priceLabel,
                            promoPriceLabel: newGoodie.promoPriceLabel || undefined,
                            onPromo: Boolean(newGoodie.onPromo && newGoodie.promoPriceLabel),
      status: newGoodie.status,
      sizes: newGoodie.category === "Textile" ? ["S", "M", "L", "XL"] : [],
      description: "Goodie officiel GDG Lomé.",
      image: "/images/goodies/tshirt.webp",
    };
    persist({ ...data, goodies: [item, ...data.goodies] }, "Goodie ajouté.");
    setNewGoodie({ ...newGoodie, name: "" });
  };

  const addArchive = (e: React.FormEvent) => {
    e.preventDefault();
    const item: AdminArchive = {
      year: Number(newArch.year),
      title: newArch.title.trim(),
      theme: newArch.theme.trim(),
      dates: newArch.dates.trim(),
      attendees: newArch.attendees.trim(),
      speakersCount: 15,
      summary: "Édition archivée GDG Lomé.",
    };
    const filtered = data.archives.filter((a) => a.year !== item.year);
    persist({ ...data, archives: [item, ...filtered] }, "Archive enregistrée.");
  };

  const triggerManualReminders = () => {
    const newLog = {
      id: Date.now(),
      rule_name: "Vérification manuelle rappels J-7 / J-3 / J-1 / Jour J",
      event_slug: data.events[0]?.slug || "build-with-ai-lome-2027",
      recipient: data.automations[0]?.target || "info@gdglome.org",
      channel: "email",
      status: "sent" as const,
      sent_at: new Date().toISOString().replace("T", " ").slice(0, 19),
    };
    persist(
      { ...data, logs: [newLog, ...data.logs] },
      "Rappels J- exécutés et journalisés."
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-[#DFE4ED]">
        <img src="/images/logos/gdg-mark.png" alt="GDG Lomé" className="h-7 w-auto" />
        <div>
          <p className="text-sm font-bold text-[#111827] leading-tight">GDG Lomé</p>
          <p className="text-[11px] text-[#5F6368]">Administration</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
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
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[#E8F0FE] text-[#1A56DB]"
                  : "text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logout pinned at bottom */}
      <div className="p-3 border-t border-[#DFE4ED]">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#C5221F] hover:bg-[#FCE8E6] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Se déconnecter
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7FD]">
      {/* Desktop full-height sidebar (100dvh) */}
      <aside className="hidden lg:block w-64 shrink-0 h-[100dvh] sticky top-0 bg-white border-r border-[#DFE4ED]">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenu && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenu(false)}
        >
          <div
            className="w-72 h-full bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DFE4ED] px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFE4ED] cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827]">
              {NAV_ITEMS.find((i) => i.id === tab)?.label}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                API_URL
                  ? "bg-[#E6F4EA] text-[#137333]"
                  : "bg-[#FEF7E0] text-[#B06000]"
              }`}
            >
              {API_URL ? "Connecté à l'API Hostinger" : "Mode local · prêt pour API PHP"}
            </span>

            <button
              type="button"
              onClick={exportJson}
              title="Exporter en JSON"
              aria-label="Exporter en JSON"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#161519] hover:border-[#4285F4] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#161519] hover:border-[#4285F4] cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Import
              <input type="file" accept=".json" onChange={importJson} className="hidden" />
            </label>
          </div>
        </header>

        <main className="p-4 sm:p-8 space-y-6 max-w-6xl w-full mx-auto">
          {toast && (
            <div className="rounded-xl bg-[#111827] text-white px-4 py-2.5 text-sm font-medium">
              {toast}
            </div>
          )}

          {/* DeoxA_vzRbo V14 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Événements", value: data.events.length, icon: Calendar, bg: "#E8F0FE", color: "#4285F4" },
              { label: "Bénévoles & Leads", value: data.volunteers.length, icon: Users, bg: "#FCE8E6", color: "#EA4335" },
              { label: "Goodies Boutique", value: data.goodies.length, icon: ShoppingBag, bg: "#E6F4EA", color: "#34A853" },
              { label: "Règles actives", value: data.automations.filter((r) => r.enabled).length, icon: Bell, bg: "#FEF7E0", color: "#D97706" },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="kpi-card rounded-2xl p-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#5F6368]">{k.label}</p>
                    <p className="text-3xl font-bold text-[#111827] mt-1">{k.value}</p>
                  </div>
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full shrink-0"
                    style={{ backgroundColor: k.bg, color: k.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* TAB 1: GLOBAL REGISTRATION CTA CONTROL */}
          {tab === "registration" && (
            <section className="rounded-2xl bg-white border border-[#DFE4ED] p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFE4ED] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#111827]">
                    Bouton principal d&apos;inscription (Site public)
                  </h2>
                  <p className="text-xs text-[#5F6368] mt-0.5">
                    Activez/désactivez le lien de redirection et modifiez son libellé en un clic.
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
                        ? "Lien d'inscription désactivé."
                        : "Lien d'inscription activé."
                    )
                  }
                  className={`rounded-full px-4 py-2 text-xs font-bold text-white cursor-pointer transition-colors ${
                    data.settings.registrationActive ? "bg-[#34A853]" : "bg-[#EA4335]"
                  }`}
                >
                  {data.settings.registrationActive ? "ACTIF · Cliquer pour désactiver" : "DÉSACTIVÉ · Cliquer pour activer"}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#161519]">
                    URL de redirection (Bevy, Billetterie, Formulaire)
                  </label>
                  <input
                    type="url"
                    value={data.settings.registrationUrl}
                    onChange={(e) =>
                      persist({
                        ...data,
                        settings: { ...data.settings, registrationUrl: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#DFE4ED] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#161519]">
                    Texte du bouton quand actif
                  </label>
                  <input
                    type="text"
                    value={data.settings.registrationLabel}
                    onChange={(e) =>
                      persist({
                        ...data,
                        settings: { ...data.settings, registrationLabel: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#DFE4ED] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-[#161519]">
                    Texte affiché quand désactivé
                  </label>
                  <input
                    type="text"
                    value={data.settings.registrationClosedLabel}
                    onChange={(e) =>
                      persist({
                        ...data,
                        settings: { ...data.settings, registrationClosedLabel: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#DFE4ED] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#F5F7FD] border border-[#DFE4ED] p-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#5F6368]">
                  Aperçu sur le site public :
                </span>
                {data.settings.registrationActive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4285F4] px-4 py-2 text-xs font-semibold text-white">
                    {data.settings.registrationLabel}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-[#DFE4ED] bg-white px-4 py-2 text-xs font-semibold text-[#5F6368] opacity-70">
                    {data.settings.registrationClosedLabel}
                  </span>
                )}
              </div>
            </section>
          )}

          {/* TAB 2: EVENTS CRUD */}
          {tab === "events" && (
            <section className="space-y-5">
              <form onSubmit={addEvent} className="rounded-2xl bg-white border border-[#DFE4ED] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  required
                  placeholder="Titre de l'événement"
                  value={newEvt.title}
                  onChange={(e) => setNewEvt({ ...newEvt, title: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm lg:col-span-2"
                />
                <input
                  type="date"
                  value={newEvt.date}
                  onChange={(e) => setNewEvt({ ...newEvt, date: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Lieu"
                  value={newEvt.venue}
                  onChange={(e) => setNewEvt({ ...newEvt, venue: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Lien d'inscription"
                  value={newEvt.registrationUrl}
                  onChange={(e) => setNewEvt({ ...newEvt, registrationUrl: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm lg:col-span-3"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#2B6EE0] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Ajouter
                </button>
              </form>

              <div className="rounded-2xl bg-white border border-[#DFE4ED] overflow-hidden">
                <div className="divide-y divide-[#DFE4ED]">
                  {data.events.map((evt) => (
                    <div key={evt.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#111827]">{evt.title}</p>
                        <p className="text-xs text-[#5F6368]">
                          {evt.date} · {evt.startTime}–{evt.endTime} · {evt.venue}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            persist(
                              {
                                ...data,
                                events: data.events.map((e) =>
                                  e.id === evt.id
                                    ? { ...e, registrationActive: !e.registrationActive }
                                    : e
                                ),
                              },
                              "Statut d'inscription mis à jour."
                            )
                          }
                          className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                            evt.registrationActive
                              ? "bg-[#E6F4EA] text-[#137333]"
                              : "bg-[#FCE8E6] text-[#C5221F]"
                          }`}
                        >
                          {evt.registrationActive ? "Inscription ON" : "Inscription OFF"}
                        </button>
                        <button
                          type="button"
                          title="Aperçu"
                          aria-label="Aperçu de l'événement"
                          onClick={() => setPreviewText(`${evt.title} — ${evt.date} à ${evt.venue} (${evt.registrationUrl || "aucun lien"})`)}
                          className="p-2 rounded-lg hover:bg-[#F5F7FD] text-[#5F6368] cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Modifier le lien"
                          aria-label="Modifier le lien d'inscription"
                          onClick={() => {
                            const url = prompt("Nouveau lien d'inscription :", evt.registrationUrl);
                            if (url !== null) {
                              persist(
                                {
                                  ...data,
                                  events: data.events.map((e) =>
                                    e.id === evt.id ? { ...e, registrationUrl: url } : e
                                  ),
                                },
                                "Lien mis à jour."
                              );
                            }
                          }}
                          className="p-2 rounded-lg hover:bg-[#E8F0FE] text-[#4285F4] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Supprimer"
                          aria-label="Supprimer l'événement"
                          onClick={() =>
                            setDeleteTarget({ kind: "event", id: evt.id, label: evt.title })
                          }
                          className="p-2 rounded-lg hover:bg-[#FCE8E6] text-[#EA4335] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* TAB 3: VOLUNTEERS CRUD */}
          {tab === "volunteers" && (
            <section className="space-y-5">
              <form onSubmit={addVolunteer} className="rounded-2xl bg-white border border-[#DFE4ED] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  required
                  placeholder="Nom complet"
                  value={newVol.name}
                  onChange={(e) => setNewVol({ ...newVol, name: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Cellule (Logistique, Tech…)"
                  value={newVol.cellule}
                  onChange={(e) => setNewVol({ ...newVol, cellule: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Éditions (ex. DevFest 2026)"
                  value={newVol.editions}
                  onChange={(e) => setNewVol({ ...newVol, editions: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#2B6EE0] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Ajouter
                </button>
              </form>

              <div className="rounded-2xl bg-white border border-[#DFE4ED] divide-y divide-[#DFE4ED]">
                {data.volunteers.map((vol) => (
                  <div key={vol.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-[#111827]">{vol.name}</p>
                      <p className="text-xs text-[#5F6368]">
                        {vol.cellule} · {vol.editions.join(", ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Voir la contribution"
                        aria-label="Voir la contribution"
                        onClick={() => setPreviewText(`${vol.name} (${vol.cellule}) : ${vol.contribution}`)}
                        className="p-2 rounded-lg hover:bg-[#F5F7FD] text-[#5F6368] cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Supprimer"
                        aria-label="Supprimer le bénévole"
                        onClick={() =>
                          setDeleteTarget({ kind: "volunteer", id: vol.id, label: vol.name })
                        }
                        className="p-2 rounded-lg hover:bg-[#FCE8E6] text-[#EA4335] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 4: GOODIES CRUD */}
          {tab === "goodies" && (
            <section className="space-y-5">
              <form onSubmit={addGoodie} className="rounded-2xl bg-white border border-[#DFE4ED] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  required
                  placeholder="Nom du goodie"
                  value={newGoodie.name}
                  onChange={(e) => setNewGoodie({ ...newGoodie, name: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Prix (ex. 5 000 F CFA)"
                  value={newGoodie.priceLabel}
                  onChange={(e) => setNewGoodie({ ...newGoodie, priceLabel: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <select
                  value={newGoodie.status}
                  onChange={(e) =>
                    setNewGoodie({
                      ...newGoodie,
                      status: e.target.value as "Disponible" | "Précommande" | "Épuisé",
                    })
                  }
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm bg-white"
                >
                  <option value="Disponible">Disponible</option>
                  <option value="Précommande">Précommande</option>
                  <option value="Épuisé">Épuisé</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#2B6EE0] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Ajouter
                </button>
              </form>

              <div className="rounded-2xl bg-white border border-[#DFE4ED] divide-y divide-[#DFE4ED]">
                {data.goodies.map((g) => (
                  <div key={g.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-[#111827]">{g.name}</p>
                      <p className="text-xs text-[#5F6368]">
                        {g.category} · {g.priceLabel} · {g.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Supprimer"
                      aria-label="Supprimer le goodie"
                      onClick={() =>
                        setDeleteTarget({ kind: "goodie", id: g.id, label: g.name })
                      }
                      className="p-2 rounded-lg hover:bg-[#FCE8E6] text-[#EA4335] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 5: ARCHIVES */}
          {tab === "gallery" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#DFE4ED] bg-white p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#111013]">
                  Ajouter une photo à la Galerie
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={newPhoto.caption}
                    onChange={(e) => setNewPhoto({ ...newPhoto, caption: e.target.value })}
                    placeholder="Légende / titre de la photo"
                    className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  />
                  <select
                    value={newPhoto.edition}
                    onChange={(e) => setNewPhoto({ ...newPhoto, edition: e.target.value })}
                    className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
                  >
                    <option value="DevFest 2026">DevFest 2026</option>
                    <option value="Google I/O Extended">Google I/O Extended</option>
                    <option value="DevFest 2025">DevFest 2025</option>
                    <option value="Build with AI">Build with AI</option>
                    <option value="Meetup GDG Lomé">Meetup GDG Lomé</option>
                  </select>
                  <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#4285F4] bg-[#F5F7FD] px-3 py-2 text-xs font-semibold text-[#4285F4] cursor-pointer">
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
                    className="flex-1 min-w-[220px] rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm outline-none focus:border-[#4285F4]"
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
                    className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0] cursor-pointer"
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
                    className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/10] bg-[#F5F7FD] overflow-hidden">
                      <img
                        src={photo.src}
                        alt={photo.caption}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#1967D2]">
                          {photo.edition}
                        </span>
                        <p className="mt-1 text-xs font-semibold text-[#111013] truncate">
                          {photo.caption}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="Supprimer cette photo"
                        aria-label="Supprimer cette photo"
                        onClick={() =>
                          setDeleteTarget({
                            kind: "gallery",
                            id: photo.id,
                            label: photo.caption,
                          })
                        }
                        className="rounded-lg p-1.5 text-[#5F6368] hover:bg-[#FCE8E6] hover:text-[#C5221F] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "archives" && (
            <section className="space-y-5">
              <form onSubmit={addArchive} className="rounded-2xl bg-white border border-[#DFE4ED] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="number"
                  value={newArch.year}
                  onChange={(e) => setNewArch({ ...newArch, year: Number(e.target.value) })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Titre"
                  value={newArch.title}
                  onChange={(e) => setNewArch({ ...newArch, title: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Thème"
                  value={newArch.theme}
                  onChange={(e) => setNewArch({ ...newArch, theme: e.target.value })}
                  className="rounded-xl border border-[#DFE4ED] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#2B6EE0] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Enregistrer
                </button>
              </form>

              <div className="rounded-2xl bg-white border border-[#DFE4ED] divide-y divide-[#DFE4ED]">
                {data.archives.map((a) => (
                  <div key={a.year} className="p-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#111827]">
                        {a.title} ({a.year})
                      </p>
                      <p className="text-xs text-[#5F6368]">
                        {a.theme} · {a.attendees} participants · {a.speakersCount} intervenants
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 6: AUTOMATIONS & ALERTS (J-7 / J-3 / J-1 / Jour J + Sponsors/Partners/Registrations) */}
          {tab === "automations" && (
            <section className="space-y-6">
              <div className="rounded-2xl bg-white border border-[#DFE4ED] p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#111827]">
                    Automatisations, Alertes &amp; Rappels J-
                  </h2>
                  <p className="text-xs text-[#5F6368] mt-0.5">
                    Déclenchées automatiquement par l&apos;API PHP et le Cron Hostinger (J-7, J-3, J-1, Jour J, inscriptions, sponsors, partenaires).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={triggerManualReminders}
                  className="inline-flex items-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Exécuter les rappels J-
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-[#DFE4ED] divide-y divide-[#DFE4ED]">
                {data.automations.map((rule) => (
                  <div key={rule.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-sm text-[#111827]">{rule.name}</p>
                        {rule.days_before !== null && (
                          <span className="rounded-full bg-[#E8F0FE] text-[#1A56DB] px-2 py-0.5 text-[11px] font-bold">
                            J-{rule.days_before}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5F6368] mt-0.5 truncate">
                        Canal : {rule.channel} → {rule.target}
                      </p>
                      {rule.trigger_type === "event_j_minus" && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                          {rule.poster_url ? (
                            <img
                              src={rule.poster_url}
                              alt={"Affiche " + rule.name}
                              className="h-12 w-12 rounded-lg object-cover border border-[#DFE4ED]"
                            />
                          ) : (
                            <span className="rounded-lg border border-dashed border-[#DFE4ED] bg-[#F5F7FD] px-2.5 py-1 text-[11px] font-medium text-[#5F6368]">
                              Aucune affiche attachée
                            </span>
                          )}
                          <label className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3 py-1 text-[11px] font-semibold text-[#161519] hover:border-[#4285F4] cursor-pointer">
                            <Upload className="h-3 w-3 text-[#4285F4]" />
                            {rule.poster_url ? "Changer l'affiche" : "Uploader l'affiche"}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(ev) => {
                                const file = ev.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  persist(
                                    {
                                      ...data,
                                      automations: data.automations.map((r) =>
                                        r.id === rule.id
                                          ? { ...r, poster_url: String(reader.result) }
                                          : r
                                      ),
                                    },
                                    "Affiche attachée à « " + rule.name + " »."
                                  );
                                };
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
                                  ? "Envoi autorisé même sans affiche."
                                  : "Attente de l'affiche activée avant envoi."
                              )
                            }
                            className={
                              "rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer " +
                              (rule.require_poster
                                ? "bg-[#FEF7E0] text-[#B06000]"
                                : "bg-[#F0F3FA] text-[#5F6368]")
                            }
                          >
                            {rule.require_poster
                              ? "Attendre l'affiche avant envoi : ON"
                              : "Attendre l'affiche : OFF"}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        title="Modifier la cible email/webhook"
                        aria-label="Modifier la cible"
                        onClick={() => {
                          const t = prompt("Nouvelle cible (email ou URL webhook) :", rule.target);
                          if (t !== null && t.trim()) {
                            persist(
                              {
                                ...data,
                                automations: data.automations.map((r) =>
                                  r.id === rule.id ? { ...r, target: t.trim() } : r
                                ),
                              },
                              "Cible mise à jour."
                            );
                          }
                        }}
                        className="p-2 rounded-lg hover:bg-[#E8F0FE] text-[#4285F4] cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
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
                            `Règle « ${rule.name} » ${rule.enabled ? "désactivée" : "activée"}.`
                          )
                        }
                        className={`rounded-full px-3.5 py-1 text-xs font-bold cursor-pointer ${
                          rule.enabled
                            ? "bg-[#E6F4EA] text-[#137333]"
                            : "bg-[#F0F3FA] text-[#5F6368]"
                        }`}
                      >
                        {rule.enabled ? "Actif" : "Inactif"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Recent Logs */}
              <div className="rounded-2xl bg-white border border-[#DFE4ED] p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#111827]">
                  Journal des derniers envois
                </h3>
                <div className="divide-y divide-[#DFE4ED] text-xs">
                  {data.logs.slice(0, 8).map((log) => (
                    <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#111827]">{log.rule_name}</p>
                        <p className="text-[#5F6368]">
                          {log.event_slug} → {log.recipient} ({log.channel})
                        </p>
                      </div>
                      <span className="rounded-full bg-[#E6F4EA] text-[#137333] px-2.5 py-0.5 font-semibold">
                        {log.sent_at}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Preview Modal */}
      {previewText && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setPreviewText(null)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#111827]">Aperçu rapide</h3>
              <button
                type="button"
                onClick={() => setPreviewText(null)}
                aria-label="Fermer"
                className="p-1 rounded-lg hover:bg-[#F5F7FD] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-[#5F6368] leading-relaxed">{previewText}</p>
          </div>
        </div>
      )}

      {/* Blurred-backdrop Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="max-w-sm w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl border border-[#DFE4ED]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#111827]">Confirmer la suppression</h3>
            <p className="text-sm text-[#5F6368]">
              Voulez-vous vraiment supprimer <strong>{deleteTarget.label}</strong> ? Cette action est irréversible.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-[#DFE4ED] px-4 py-2 text-xs font-semibold text-[#161519] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-full bg-[#EA4335] hover:bg-[#c5221f] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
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
