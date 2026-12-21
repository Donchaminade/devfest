"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MessageCircle,
  Send,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { CallGuidelines } from "@/components/CallGuidelines";
import { GeneralSponsorsShowcase } from "@/components/SponsorsShowcase";
import {
  SponsorDeckBanner,
  SponsorPricingGrid,
  resolveSponsorTiers,
} from "@/components/SponsoringOffer";
import type { SponsorTier } from "@/lib/types";
import { useSiteData } from "@/lib/store";
import { submitCallApplication } from "@/lib/api";
import { DEFAULT_CLOSED_NOTICE, formatCallDateTime, getCallStatus } from "@/lib/calls";
import { DEFAULT_WHATSAPP_COMMUNITY_URL } from "@/lib/seed-data";
import type { CallType } from "@/lib/types";

interface CallFieldSpec {
  key: string;
  label: string;
  placeholder: string;
  options?: string[];
}

const CALL_SPECS: Record<
  CallType,
  {
    accent: "blue" | "red" | "yellow" | "green";
    kicker: string;
    orgLabel: string;
    orgPlaceholder: string;
    roleLabel: string;
    rolePlaceholder: string;
    detailsLabel: string;
    detailsPlaceholder: string;
    highlights: string[];
    extraFields: CallFieldSpec[];
  }
> = {
  partenariat: {
    accent: "blue",
    kicker: "SPONSORING & PARTENARIAT",
    orgLabel: "Entreprise / Organisation",
    orgPlaceholder: "Ex. Agence Togo Digital, Ecobank...",
    roleLabel: "Pack souhaité / Fonction",
    rolePlaceholder: "Ex. Sponsor Gold · Directeur Marketing",
    detailsLabel: "Vos objectifs de partenariat",
    detailsPlaceholder:
      "Présentez votre entreprise, le niveau de sponsoring envisagé (Platine, Gold, Silver, Communauté) ou l'appui logistique proposé.",
    highlights: [
      "Visibilité sur le site officiel, les affiches, la scène et nos réseaux sociaux",
      "Stand dédié, recrutement de talents tech et temps de parole plénier",
      "Suivi transparent avec l'équipe Partenariats GDG Lomé",
    ],
    extraFields: [
      {
        key: "tier",
        label: "Pack souhaité",
        placeholder: "Choisir un niveau",
        options: ["Platine", "Gold", "Silver", "Bronze / In-Kind", "Sur mesure"],
      },
    ],
  },
  benevoles: {
    accent: "green",
    kicker: "CALL FOR BÉNÉVOLES",
    orgLabel: "École / Entreprise / Statut",
    orgPlaceholder: "Ex. Étudiant LBS, Développeur indépendant...",
    roleLabel: "Cellule souhaitée",
    rolePlaceholder: "Ex. Logistique, Communication & Design, Technique...",
    detailsLabel: "Vos motivations et disponibilités",
    detailsPlaceholder:
      "Parlez-nous de votre expérience, des cellules qui vous intéressent et de vos disponibilités sur la saison 2027.",
    highlights: [
      "Intégration directe aux cellules Organisation, Technique, Design, Logistique ou Accueil",
      "Certificat d'engagement communautaire, goodies officiels et mentorat",
      "Décision envoyée automatiquement par email après étude de votre candidature",
    ],
    extraFields: [
      {
        key: "cellule",
        label: "Cellule prioritaire",
        placeholder: "Choisir une cellule",
        options: [
          "Organisation",
          "Technique & Dev",
          "Communication & Design",
          "Logistique",
          "Partenariats & Sponsors",
          "Accueil & Check-in",
          "Photo & Vidéo",
        ],
      },
    ],
  },
  speakers: {
    accent: "yellow",
    kicker: "CALL FOR SPEAKERS",
    orgLabel: "Entreprise / Communauté",
    orgPlaceholder: "Ex. Startup, GDE, Université...",
    roleLabel: "Titre de votre talk / atelier",
    rolePlaceholder: "Ex. Construire un agent Gemini fiable en production",
    detailsLabel: "Résumé de la session (abstract)",
    detailsPlaceholder:
      "Décrivez le sujet, le niveau cible (Débutant / Intermédiaire / Avancé) et ce que les participants repartiront avec.",
    highlights: [
      "Formats : Keynote (30 min), Talk technique (25 min), Codelab pratique (60 min) ou Lightning Talk (10 min)",
      "Thèmes : IA & Gemini, Cloud, Android, Flutter, Web, Sécurité, Produit & Design",
      "Notification automatique Retenu / Recalé par email dès validation du comité programme",
    ],
    extraFields: [
      {
        key: "format",
        label: "Format proposé",
        placeholder: "Choisir un format",
        options: [
          "Talk technique (25 min)",
          "Atelier / Codelab (60 min)",
          "Keynote (30 min)",
          "Lightning Talk (10 min)",
        ],
      },
    ],
  },
  medias: {
    accent: "red",
    kicker: "CALL FOR MÉDIAS",
    orgLabel: "Média / Chaîne / Podcast",
    orgPlaceholder: "Ex. Tech Togo Mag, Chaîne YouTube, Radio...",
    roleLabel: "Type de couverture",
    rolePlaceholder: "Ex. Reportage vidéo, Articles, Photos, Podcast",
    detailsLabel: "Présentation du média & audience",
    detailsPlaceholder:
      "Présentez votre ligne éditoriale, votre audience moyenne et le dispositif prévu le jour de l'événement.",
    highlights: [
      "Badge presse officiel et accès privilégié aux espaces speakers & coulisses",
      "Kit média complet (logos HD, dossier de presse, statistiques officielles)",
      "Co-partage des reportages sur les canaux GDG Lomé",
    ],
    extraFields: [
      {
        key: "mediaType",
        label: "Format média principal",
        placeholder: "Choisir un format",
        options: [
          "Presse en ligne / Blog",
          "Vidéo / YouTube / TV",
          "Photo",
          "Podcast / Radio",
          "Créateur social media",
        ],
      },
    ],
  },
  "community-partners": {
    accent: "blue",
    kicker: "COMMUNITY PARTNERS",
    orgLabel: "Nom de votre communauté / club",
    orgPlaceholder: "Ex. Club Tech UL, Women Techmakers, Python Togo...",
    roleLabel: "Votre rôle dans la communauté",
    rolePlaceholder: "Ex. Lead, Président, Community Manager",
    detailsLabel: "Comment souhaitez-vous collaborer ?",
    detailsPlaceholder:
      "Taille de votre communauté, villes couvertes, actions conjointes envisagées (relais, ateliers, co-organisation).",
    highlights: [
      "Logo affiché sur le site GDG Lomé et nos supports d'événements",
      "Quotas de places réservées pour vos membres actifs",
      "Co-organisation de meetups et échanges de speakers toute l'année",
    ],
    extraFields: [
      {
        key: "communitySize",
        label: "Taille estimée de la communauté",
        placeholder: "Choisir une tranche",
        options: ["Moins de 50 membres", "50 – 200 membres", "200 – 500 membres", "500+ membres"],
      },
    ],
  },
};

export function CallPageClient({ callType }: { callType: CallType }) {
  const { calls, settings } = useSiteData();
  const call = calls.find((c) => c.type === callType) || calls[0];
  const spec = CALL_SPECS[callType];
  const status = getCallStatus(call);
  const whatsappUrl = settings.whatsappCommunityUrl || DEFAULT_WHATSAPP_COMMUNITY_URL;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [roleOrTitle, setRoleOrTitle] = useState("");
  const [details, setDetails] = useState("");
  const [links, setLinks] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [xUrl, setXUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [packConfirmed, setPackConfirmed] = useState<string | null>(null);
  const formAnchorRef = useRef<HTMLDivElement | null>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isPartenariat = callType === "partenariat";
  const sponsorTiers = resolveSponsorTiers(settings);
  const tierNames = sponsorTiers.map((t) => t.name);
  const tierOptions = tierNames.includes("Sur mesure") ? tierNames : [...tierNames, "Sur mesure"];

  useEffect(() => () => {
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
  }, []);

  const chooseTier = (tier: SponsorTier) => {
    setExtra((prev) => ({ ...prev, tier: tier.name }));
    setPackConfirmed(tier.name);
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => setPackConfirmed(null), 4000);
    formAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    const res = await submitCallApplication({
      callType,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      organization: organization.trim(),
      roleOrTitle: roleOrTitle.trim(),
      details: details.trim(),
      links: links.trim(),
      linkedinUrl: linkedinUrl.trim() || undefined,
      xUrl: xUrl.trim() || undefined,
      instagramUrl: instagramUrl.trim() || undefined,
      githubUrl: githubUrl.trim() || undefined,
      extra: {
        ...extra,
        ...(linkedinUrl.trim() ? { linkedinUrl: linkedinUrl.trim() } : {}),
        ...(xUrl.trim() ? { xUrl: xUrl.trim() } : {}),
        ...(instagramUrl.trim() ? { instagramUrl: instagramUrl.trim() } : {}),
        ...(githubUrl.trim() ? { githubUrl: githubUrl.trim() } : {}),
      },
    });
    setSubmitting(false);
    if (res.ok) {
      setSubmittedRef(res.reference);
    } else if (res.error) {
      setSubmitError(res.error);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle={spec.kicker}
        parentBreadcrumb={{ label: "Nous rejoindre", href: "/nous-rejoindre" }}
        breadcrumbLabel={call.title}
        title={call.title}
        subtitle={call.subtitle}
        accent={spec.accent}
      />

      <section className="apf-section">
        <div className="apf-container">
          <div className="mb-6">
            <Link
              href="/nous-rejoindre"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4285F4] transition-colors hover:text-[#2b6ee0] hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour à Nous rejoindre
            </Link>
          </div>

          {isPartenariat && (
            <div className="mb-10 space-y-10">
              <SponsorDeckBanner settings={settings} />
              <SponsorPricingGrid
                tiers={sponsorTiers}
                selectedTier={extra.tier || ""}
                onChoose={chooseTier}
              />
            </div>
          )}

          {!isPartenariat && <CallGuidelines callType={callType} />}

          <div ref={formAnchorRef} className="grid scroll-mt-24 gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              <div className="apf-surface-card p-6 md:p-7 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="etiquette font-bold" style={{ color: "var(--muted)" }}>
                    Statut de l&apos;appel
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                    style={{ backgroundColor: status.softBg, color: status.color }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.color }} />
                    {status.label}
                  </span>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: "var(--ink)" }}>
                  {call.description}
                </p>

                <div
                  className="rounded-2xl border p-4 space-y-2 text-xs"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)" }}
                >
                  <div className="flex items-center gap-2 font-semibold" style={{ color: "var(--title)" }}>
                    <CalendarClock className="h-4 w-4 text-[#4285F4]" />
                    <span>Calendrier de soumission</span>
                  </div>
                  <div className="flex items-center justify-between" style={{ color: "var(--muted)" }}>
                    <span>Ouverture :</span>
                    <span className="font-semibold" style={{ color: "var(--ink)" }}>
                      {formatCallDateTime(call.startsAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between" style={{ color: "var(--muted)" }}>
                    <span>Clôture :</span>
                    <span className="font-semibold" style={{ color: "var(--ink)" }}>
                      {formatCallDateTime(call.endsAt)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 space-y-2.5">
                  <h2 className="font-apf text-sm font-bold" style={{ color: "var(--title)" }}>
                    Ce que vous y gagnez
                  </h2>
                  <ul className="space-y-2">
                    {spec.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm" style={{ color: "var(--ink)" }}>
                        <CheckCircle2 className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="apf-surface-card p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#34A853]">
                    Communauté WhatsApp
                  </p>
                  <p className="text-sm font-semibold mt-0.5" style={{ color: "var(--title)" }}>
                    Une question rapide avant de postuler ?
                  </p>
                </div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#34A853] px-4 py-2 text-xs font-bold text-white hover:bg-[#2a8f46]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              {status.status !== "open" ? (
                <div className="apf-surface-card p-8 md:p-10 text-center space-y-4">
                  <div
                    className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: status.softBg, color: status.color }}
                  >
                    {status.status === "upcoming" ? (
                      <Clock className="h-6 w-6" />
                    ) : (
                      <Lock className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
                      style={{ backgroundColor: status.softBg, color: status.color }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: status.color }}
                      />
                      {status.label}
                    </span>
                  </div>
                  <h2 className="font-apf text-2xl font-bold" style={{ color: "var(--title)" }}>
                    {status.status === "upcoming"
                      ? "Les candidatures ouvrent bientôt"
                      : status.status === "expired"
                      ? "Délai atteint — Candidatures expirées"
                      : "Candidatures actuellement fermées"}
                  </h2>
                  {status.status === "expired" && call.endsAt && (
                    <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#EA4335]/30 bg-[#FCE8E6]/70 px-3.5 py-1 text-xs font-semibold text-[#A50E0E]">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      Date limite dépassée le {formatCallDateTime(call.endsAt)}
                    </p>
                  )}
                  {status.status === "upcoming" && call.startsAt && (
                    <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#F9AB00]/40 bg-[#FEF7E0]/80 px-3.5 py-1 text-xs font-semibold text-[#7A4300]">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      Ouverture prévue le {formatCallDateTime(call.startsAt)}
                    </p>
                  )}
                  <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                    {call.closedNotice?.trim() || DEFAULT_CLOSED_NOTICE}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <Link
                      href="/nous-rejoindre"
                      className="gdg-btn-outline inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold"
                    >
                      Voir les autres appels
                    </Link>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#34A853] px-5 py-2.5 text-sm font-bold text-white"
                    >
                      Rejoindre WhatsApp
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              ) : submittedRef ? (
                <div className="apf-surface-card p-8 md:p-10 space-y-5 border-t-4 border-t-[#34A853]">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F4EA] text-[#1E8E3E]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="etiquette font-bold text-[#1E8E3E]">Candidature enregistrée</p>
                    <h2 className="font-apf text-2xl font-bold mt-1" style={{ color: "var(--title)" }}>
                      Merci {fullName} !
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                      Votre dossier pour <strong>{call.title}</strong> a bien été transmis à l&apos;équipe GDG Lomé. Vous recevrez automatiquement une notification par email à <strong>{email}</strong> dès que votre candidature sera traitée.
                    </p>
                  </div>
                  <div
                    className="rounded-xl border px-4 py-3 text-xs font-mono-badge flex items-center justify-between"
                    style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)" }}
                  >
                    <span style={{ color: "var(--muted)" }}>Référence dossier</span>
                    <span className="font-bold text-[#4285F4]">{submittedRef}</span>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <Link
                      href="/nous-rejoindre"
                      className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white"
                    >
                      Retour à Nous rejoindre
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedRef(null);
                        setFullName("");
                        setEmail("");
                        setPhone("");
                        setOrganization("");
                        setRoleOrTitle("");
                        setDetails("");
                        setLinks("");
                      }}
                      className="gdg-btn-outline inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold"
                    >
                      Soumettre un autre dossier
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="apf-surface-card p-6 md:p-8 space-y-5">
                  <div>
                    <h2 className="font-apf text-xl font-bold" style={{ color: "var(--title)" }}>
                      {isPartenariat ? "Formulaire de partenariat" : "Formulaire de candidature"}
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                      Remplissez les champs ci-dessous. Tous les dossiers sont suivis depuis notre espace d&apos;organisation.
                    </p>
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-4 py-3 text-xs font-semibold text-[#A50E0E]"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                        Nom complet *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ex. Kofi Mensah"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--ink)",
                        }}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                        Adresse email *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nom@exemple.com"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--ink)",
                        }}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                        Téléphone / WhatsApp *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+228 90 00 00 00"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--ink)",
                        }}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                        {spec.orgLabel}
                      </label>
                      <input
                        type="text"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder={spec.orgPlaceholder}
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--ink)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                        {spec.roleLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        value={roleOrTitle}
                        onChange={(e) => setRoleOrTitle(e.target.value)}
                        placeholder={spec.rolePlaceholder}
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--ink)",
                        }}
                      />
                    </div>

                    {spec.extraFields.map((field) => (
                      <div key={field.key} className="space-y-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                          {field.label}
                        </label>
                        {field.options ? (
                          <select
                            value={extra[field.key] || ""}
                            onChange={(e) => setExtra((prev) => ({ ...prev, [field.key]: e.target.value }))}
                            className={
                              "w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4] transition-shadow " +
                              (packConfirmed && field.key === "tier" ? "ring-2 ring-[#34A853]" : "")
                            }
                            style={{
                              borderColor: packConfirmed && field.key === "tier" ? "#34A853" : "var(--border)",
                              backgroundColor: "var(--surface-subtle)",
                              color: "var(--ink)",
                            }}
                          >
                            <option value="">{field.placeholder}</option>
                            {(isPartenariat && field.key === "tier"
                              ? extra.tier && !tierOptions.includes(extra.tier)
                                ? [extra.tier, ...tierOptions]
                                : tierOptions
                              : field.options || []
                            ).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={extra[field.key] || ""}
                            onChange={(e) => setExtra((prev) => ({ ...prev, [field.key]: e.target.value }))}
                            placeholder={field.placeholder}
                            className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                            style={{
                              borderColor: "var(--border)",
                              backgroundColor: "var(--surface-subtle)",
                              color: "var(--ink)",
                            }}
                          />
                        )}
                        {isPartenariat && field.key === "tier" && packConfirmed && (
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1E8E3E]" role="status">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pack « {packConfirmed} » sélectionné
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                      {spec.detailsLabel} *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder={spec.detailsPlaceholder}
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface-subtle)",
                        color: "var(--ink)",
                      }}
                    />
                  </div>

                  {callType === "benevoles" && (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                          Vos réseaux sociaux (pour vous contacter)
                        </p>
                        <p className="text-[11px] text-[#5F6368]">
                          Lien complet ou @pseudo — affichés sur votre fiche bénévole GDG Lomé.
                        </p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                            LinkedIn
                          </label>
                          <input
                            type="text"
                            value={linkedinUrl}
                            onChange={(e) => setLinkedinUrl(e.target.value)}
                            placeholder="https://linkedin.com/in/votre-profil"
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#111827] outline-none focus:border-[#4285F4]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                            X (Twitter)
                          </label>
                          <input
                            type="text"
                            value={xUrl}
                            onChange={(e) => setXUrl(e.target.value)}
                            placeholder="@votre_pseudo ou https://x.com/..."
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#111827] outline-none focus:border-[#4285F4]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                            Instagram
                          </label>
                          <input
                            type="text"
                            value={instagramUrl}
                            onChange={(e) => setInstagramUrl(e.target.value)}
                            placeholder="@votre_pseudo ou https://instagram.com/..."
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#111827] outline-none focus:border-[#4285F4]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                            GitHub
                          </label>
                          <input
                            type="text"
                            value={githubUrl}
                            onChange={(e) => setGithubUrl(e.target.value)}
                            placeholder="@votre_pseudo ou https://github.com/..."
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#111827] outline-none focus:border-[#4285F4]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                      Lien portfolio / LinkedIn / Site web (optionnel)
                    </label>
                    <input
                      type="url"
                      value={links}
                      onChange={(e) => setLinks(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[#4285F4]"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface-subtle)",
                        color: "var(--ink)",
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#4285F4] px-7 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#2b6ee0] disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? "Envoi en cours..." : "Envoyer ma candidature"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {isPartenariat && (
        <section className="apf-section pt-0">
          <div className="apf-container">
            <GeneralSponsorsShowcase
              kicker="ILS NOUS ACCOMPAGNENT"
              title="Nos Sponsors, Partenaires & Médias"
              subtitle="Découvrez l'ensemble des entreprises, institutions, communautés et médias qui soutiennent GDG Lomé à travers nos événements."
            />
          </div>
        </section>
      )}
    </div>
  );
}
