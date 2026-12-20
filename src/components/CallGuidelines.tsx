import React from "react";
import {
  CalendarCheck,
  Check,
  ClipboardList,
  FileCheck2,
  Gift,
  Handshake,
  Info,
  Layers,
  Megaphone,
  Mic,
  Users,
} from "lucide-react";
import type { CallType } from "@/lib/types";

interface GuidelineCard {
  icon: React.ElementType;
  color: string;
  title: string;
  items: string[];
}

interface GuidelineSpec {
  intro: string;
  cards: GuidelineCard[];
}

const CALL_GUIDELINES: Partial<Record<CallType, GuidelineSpec>> = {
  benevoles: {
    intro:
      "Lisez attentivement ces critères et consignes avant de remplir le formulaire de candidature.",
    cards: [
      {
        icon: ClipboardList,
        color: "#34A853",
        title: "Critères d’éligibilité",
        items: [
          "Résider à Lomé ou dans ses environs",
          "Être disponible avant l’événement et le jour J",
          "Faire preuve d’esprit d’équipe et de ponctualité",
          "Aucune barrière de niveau technique : tout le monde est bienvenu",
        ],
      },
      {
        icon: Layers,
        color: "#4285F4",
        title: "Cellules & missions",
        items: [
          "Accueil & Check-in",
          "Logistique",
          "Communication & Design",
          "Technique & Web",
          "Photo & Vidéo",
          "Partenariats",
        ],
      },
      {
        icon: Gift,
        color: "#F9AB00",
        title: "Consignes & avantages",
        items: [
          "Briefing obligatoire avant l’événement",
          "T-shirt et badge officiel du bénévole",
          "Attestation de bénévolat GDG Lomé",
          "Accès aux sessions et au networking",
        ],
      },
    ],
  },
  speakers: {
    intro:
      "Choisissez le format adapté à votre sujet et préparez une soumission complète avant de remplir le formulaire.",
    cards: [
      {
        icon: Mic,
        color: "#F9AB00",
        title: "Formats & durées",
        items: [
          "Keynote : 30 min",
          "Talk technique : 25 min + 5 min de questions-réponses",
          "Workshop / Codelab pratique : 60 min",
          "Lightning Talk : 10 min",
        ],
      },
      {
        icon: ClipboardList,
        color: "#4285F4",
        title: "Thématiques & critères",
        items: [
          "Thématiques : IA & Gemini, Cloud & DevOps, Android / Flutter, Web, Firebase, Sécurité, Produit",
          "Un contenu concret, avec des démonstrations appréciées",
          "Zéro pitch commercial",
        ],
      },
      {
        icon: FileCheck2,
        color: "#34A853",
        title: "Consignes de soumission",
        items: [
          "Un titre clair",
          "Un résumé structuré",
          "Le niveau précisé : Débutant, Intermédiaire ou Avancé",
          "Des slides prêts 7 jours avant l’événement",
        ],
      },
    ],
  },
  medias: {
    intro:
      "Vérifiez votre éligibilité et les conditions d’accréditation avant de déposer votre demande.",
    cards: [
      {
        icon: Users,
        color: "#EA4335",
        title: "Profils éligibles",
        items: [
          "Presse tech ou généraliste",
          "Chaînes YouTube et TV",
          "Podcasts",
          "Photographes et vidéastes",
          "Créateurs de contenu actifs",
        ],
      },
      {
        icon: ClipboardList,
        color: "#4285F4",
        title: "Critères d’accréditation",
        items: [
          "Des liens vers vos publications ou réalisations récentes",
          "Un plan de couverture prévu avant, pendant et après l’événement",
        ],
      },
      {
        icon: Megaphone,
        color: "#34A853",
        title: "Consignes & accès",
        items: [
          "Badge presse officiel",
          "Accès à la zone médias et aux interviews des speakers",
          "Respect de la charte visuelle GDG Lomé et mention officielle @GDGLome",
        ],
      },
    ],
  },
  "community-partners": {
    intro:
      "Découvrez les communautés concernées, les engagements mutuels et les consignes avant de proposer votre partenariat.",
    cards: [
      {
        icon: Users,
        color: "#4285F4",
        title: "Communautés éligibles",
        items: [
          "Clubs tech universitaires",
          "Communautés GDG, WTM et GDSC",
          "Associations de développeurs et hubs d’innovation",
          "Communautés design, data et IA au Togo et en Afrique de l’Ouest",
        ],
      },
      {
        icon: Handshake,
        color: "#34A853",
        title: "Engagements mutuels",
        items: [
          "Relayer la communication sur vos canaux",
          "Mobiliser vos membres",
          "Co-animer, si vous le souhaitez, un atelier ou un panel",
        ],
      },
      {
        icon: CalendarCheck,
        color: "#F9AB00",
        title: "Consignes & visibilité",
        items: [
          "Logo en haute définition à fournir après validation",
          "Visibilité sur le site et les supports officiels",
          "Pass dédiés pour les leads de votre communauté",
        ],
      },
    ],
  },
};

export function CallGuidelines({ callType }: { callType: CallType }) {
  const spec = CALL_GUIDELINES[callType];
  if (!spec) return null;

  return (
    <section
      aria-labelledby={"call-guidelines-" + callType}
      className="mb-10 rounded-3xl border p-5 sm:p-7 md:p-8"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-subtle)" }}
    >
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4285F4]">
            <Info className="h-3.5 w-3.5" />
            À lire avant de candidater
          </span>
          <h2
            id={"call-guidelines-" + callType}
            className="mt-2 font-apf text-2xl font-bold leading-tight md:text-3xl"
            style={{ color: "var(--title)" }}
          >
            Critères, informations &amp; consignes
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
          {spec.intro}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 md:gap-5">
        {spec.cards.map((card, index) => {
          const Icon = card.icon;
          return (
            <article
              key={card.title}
              className="flex flex-col rounded-2xl border p-5 md:p-6"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ backgroundColor: card.color + "1A", color: card.color === "#F9AB00" ? "#B06000" : card.color }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-apf text-xs font-bold" style={{ color: "var(--muted)" }}>
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-4 font-apf text-base font-bold" style={{ color: "var(--title)" }}>
                {card.title}
              </h3>
              <span
                className="mt-3 block h-0.5 w-8 rounded-full"
                style={{ backgroundColor: card.color }}
                aria-hidden="true"
              />
              <ul className="mt-4 space-y-2.5">
                {card.items.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-relaxed"
                    style={{ color: "var(--ink)" }}
                  >
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: card.color === "#F9AB00" ? "#B06000" : card.color }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
