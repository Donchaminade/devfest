"use client";

import React, { useState } from "react";
import { confirmDelete } from "@/lib/swal";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { OnOffRadio, StatusBadge } from "./OnOffRadio";
import {
  AdminSponsorAccent,
  AdminSponsorTier,
  DEFAULT_SPONSOR_DECK_URL,
  DEFAULT_SPONSOR_TIERS,
} from "@/lib/admin-store";

export interface SponsoringValue {
  sponsorDeckUrl: string;
  sponsorDeckEnabled: boolean;
  sponsorTiers: AdminSponsorTier[];
}

interface SponsoringManagerProps {
  value: SponsoringValue;
  onSave: (value: SponsoringValue) => void;
}

const ACCENTS: { id: AdminSponsorAccent; label: string; hex: string }[] = [
  { id: "blue", label: "Bleu", hex: "#4285F4" },
  { id: "red", label: "Rouge", hex: "#EA4335" },
  { id: "yellow", label: "Jaune", hex: "#F9AB00" },
  { id: "green", label: "Vert", hex: "#34A853" },
];

const accentHex = (a: AdminSponsorAccent) => ACCENTS.find((x) => x.id === a)?.hex || "#4285F4";

export function SponsoringManager({ value, onSave }: SponsoringManagerProps) {
  const [deckUrl, setDeckUrl] = useState(value.sponsorDeckUrl);
  const [deckEnabled, setDeckEnabled] = useState(value.sponsorDeckEnabled);
  const [tiers, setTiers] = useState<AdminSponsorTier[]>(value.sponsorTiers);
  const [perksDraft, setPerksDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(value.sponsorTiers.map((t) => [t.id, t.perks.join("\n")]))
  );
  const [savedMsg, setSavedMsg] = useState("");

  const flash = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(""), 3000);
  };

  const buildTiers = (): AdminSponsorTier[] =>
    tiers.map((t) => ({
      ...t,
      name: t.name.trim() || "Pack sans nom",
      price: t.price.trim(),
      subtitle: t.subtitle.trim(),
      badge: t.badge?.trim() || undefined,
      perks: (perksDraft[t.id] ?? t.perks.join("\n"))
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
    }));

  const saveAll = (msg: string, overrides?: Partial<SponsoringValue>) => {
    const next: SponsoringValue = {
      sponsorDeckUrl: deckUrl.trim(),
      sponsorDeckEnabled: deckEnabled,
      sponsorTiers: buildTiers(),
      ...overrides,
    };
    setTiers(next.sponsorTiers);
    setPerksDraft(Object.fromEntries(next.sponsorTiers.map((t) => [t.id, t.perks.join("\n")])));
    onSave(next);
    flash(msg);
  };

  const toggleDeck = () => {
    const nextEnabled = !deckEnabled;
    setDeckEnabled(nextEnabled);
    onSave({
      sponsorDeckUrl: deckUrl.trim(),
      sponsorDeckEnabled: nextEnabled,
      sponsorTiers: buildTiers(),
    });
    flash(nextEnabled ? "Boutons du dossier affichés sur /partenariat." : "Boutons du dossier masqués sur /partenariat.");
  };

  const updateTier = (id: string, patch: Partial<AdminSponsorTier>) =>
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const addTier = () => {
    const id = "tier-" + Date.now().toString(36);
    const accents: AdminSponsorAccent[] = ["blue", "red", "yellow", "green"];
    setTiers((prev) => [
      ...prev,
      {
        id,
        name: "Nouveau pack",
        price: "",
        subtitle: "",
        accent: accents[prev.length % accents.length],
        highlighted: false,
        perks: [],
      },
    ]);
    setPerksDraft((prev) => ({ ...prev, [id]: "" }));
  };

  const removeTier = async (id: string) => {
    const tier = tiers.find((t) => t.id === id);
    const confirmed = await confirmDelete({
      title: "Supprimer ce pack ?",
      subject: "le pack de sponsoring",
      itemName: tier?.name,
      text:
        "Supprimer le pack de sponsoring" +
        (tier?.name ? " « " + tier.name + " »" : "") +
        " de la grille ? La suppression sera appliquée après enregistrement de la grille.",
      confirmText: "Supprimer le pack",
    });
    if (!confirmed) return;
    setTiers((prev) => prev.filter((t) => t.id !== id));
    setPerksDraft((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const visible = deckEnabled && deckUrl.trim() !== "";

  return (
    <section className="rounded-2xl border border-[#DFE4ED] bg-white p-4 md:p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#161519]">Dossier de Sponsoring &amp; Grille Tarifaire</h2>
          <p className="text-xs text-[#5F6368]">
            Affiché sur la page publique <code>/partenariat</code>, avant le formulaire de partenariat.
          </p>
        </div>
        {savedMsg && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3 py-1 text-[11px] font-bold text-[#137333]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {savedMsg}
          </span>
        )}
      </div>

      {/* Dossier de sponsoring */}
      <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#161519]">
            <FileText className="h-4 w-4 text-[#4285F4]" />
            Dossier de sponsoring (Google Drive / PDF)
          </p>
          <OnOffRadio
            name="sponsor-deck-enabled"
            value={deckEnabled}
            onChange={(next) => {
              if (next !== deckEnabled) toggleDeck();
            }}
            onLabel="ON · Activé (Visible)"
            offLabel="OFF · Désactivé (Masqué)"
            ariaLabel="Affichage du dossier de sponsoring sur /partenariat"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge positive={deckEnabled}>
            Statut actuel : {deckEnabled ? "Activé (Visible)" : "Désactivé (Masqué)"}
          </StatusBadge>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">
              Lien Google Drive public (ou URL PDF directe)
            </label>
            <input
              type="url"
              value={deckUrl}
              onChange={(e) => setDeckUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/.../view"
              className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
          <button
            type="button"
            onClick={() => saveAll("Dossier de sponsoring enregistré.")}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
          >
            <Save className="h-3.5 w-3.5" />
            Enregistrer le dossier
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span
            className={
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold " +
              (visible ? "bg-[#E6F4EA] text-[#137333]" : "bg-[#F1F3F4] text-[#5F6368]")
            }
          >
            <span className={"h-1.5 w-1.5 rounded-full " + (visible ? "bg-[#34A853]" : "bg-[#9AA0A6]")} />
            {visible
              ? "Visible sur /partenariat : boutons « Lire le dossier » et « Télécharger le PDF »"
              : deckEnabled
                ? "Masqué : ajoutez un lien pour afficher les boutons"
                : "Masqué sur /partenariat (OFF)"}
          </span>
          {deckUrl.trim() && (
            <>
              <a
                href={deckUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#4285F4] hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Tester le lien
              </a>
            </>
          )}
          <span className="inline-flex items-center gap-1 text-[#5F6368]">
            <Download className="h-3 w-3" />
            Partage Drive : « Tous les utilisateurs disposant du lien »
          </span>
        </div>
        {deckUrl.trim() === DEFAULT_SPONSOR_DECK_URL && (
          <p className="text-[11px] text-[#137333]">
            Dossier officiel GDG DevFest Lomé 2026 actif (PDF hébergé directement sur le site).
          </p>
        )}
      </div>

      {/* Grille des packs */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#161519]">Grille des Packs Sponsoring</p>
            <p className="text-[11px] text-[#5F6368]">
              {tiers.length} pack{tiers.length > 1 ? "s" : ""} · un avantage par ligne
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addTier}
              className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-bold text-[#161519]"
            >
              <Plus className="h-3.5 w-3.5 text-[#4285F4]" />
              Ajouter un pack
            </button>
            <button
              type="button"
              onClick={() => saveAll("Grille des packs enregistrée.")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#34A853] px-4 py-2 text-xs font-bold text-white hover:bg-[#2a8f46]"
            >
              <Save className="h-3.5 w-3.5" />
              Enregistrer la grille
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {tiers.map((t) => (
            <div key={t.id} className="relative overflow-hidden rounded-xl border border-[#DFE4ED] bg-white p-3.5 pt-4 space-y-2.5">
              <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: accentHex(t.accent) }} />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      title={a.label}
                      aria-label={"Couleur " + a.label}
                      onClick={() => updateTier(t.id, { accent: a.id })}
                      className={
                        "h-4 w-4 rounded-full border-2 transition-transform " +
                        (t.accent === a.id ? "scale-110 border-[#161519]" : "border-white")
                      }
                      style={{ backgroundColor: a.hex }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => removeTier(t.id)}
                  title="Supprimer ce pack"
                  className="inline-flex items-center rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 p-1.5 text-[#C5221F]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">Nom du pack</label>
                <input
                  type="text"
                  value={t.name}
                  onChange={(e) => updateTier(t.id, { name: e.target.value })}
                  className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">Prix</label>
                <input
                  type="text"
                  value={t.price}
                  onChange={(e) => updateTier(t.id, { price: e.target.value })}
                  placeholder="Ex. 500 000 FCFA"
                  className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">Sous-titre</label>
                <input
                  type="text"
                  value={t.subtitle}
                  onChange={(e) => updateTier(t.id, { subtitle: e.target.value })}
                  className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">Badge</label>
                  <input
                    type="text"
                    value={t.badge || ""}
                    onChange={(e) => updateTier(t.id, { badge: e.target.value })}
                    placeholder="Recommandé"
                    className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">Mis en avant</label>
                  <button
                    type="button"
                    onClick={() => updateTier(t.id, { highlighted: !t.highlighted })}
                    className={
                      "inline-flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold " +
                      (t.highlighted ? "bg-[#FEF7E0] text-[#B06000]" : "adm-btn-soft border border-[#DFE4ED] bg-white text-[#5F6368]")
                    }
                  >
                    <Star className={"h-3 w-3 " + (t.highlighted ? "fill-[#F9AB00] text-[#F9AB00]" : "")} />
                    {t.highlighted ? "Oui" : "Non"}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">Avantages (un par ligne)</label>
                <textarea
                  rows={5}
                  value={perksDraft[t.id] ?? t.perks.join("\n")}
                  onChange={(e) => setPerksDraft((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          ))}
        </div>
        {tiers.length === 0 && (
          <p className="rounded-xl border border-dashed border-[#DFE4ED] p-4 text-center text-xs text-[#5F6368]">
            Aucun pack. Cliquez sur « Ajouter un pack » ou{" "}
            <button
              type="button"
              className="font-bold text-[#4285F4] underline"
              onClick={() => {
                setTiers(DEFAULT_SPONSOR_TIERS);
                setPerksDraft(Object.fromEntries(DEFAULT_SPONSOR_TIERS.map((t) => [t.id, t.perks.join("\n")])));
              }}
            >
              restaurer les packs indicatifs
            </button>
            .
          </p>
        )}
      </div>
    </section>
  );
}
