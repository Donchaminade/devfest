export interface HomeCtaButton {
  id: string;
  slot: string;
  label: string;
  url: string;
  enabled: boolean;
  openInNewTab: boolean;
}

export interface AdminSettings {
  registrationUrl: string;
  registrationLabel: string;
  registrationActive: boolean;
  registrationClosedLabel: string;
  homeCtas: HomeCtaButton[];
  volunteerRoles?: string[];
  volunteerCellules?: string[];
}

export interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  format: string;
  description: string;
  status: "upcoming" | "past";
  registrationUrl: string;
  registrationLabel: string;
  registrationActive: boolean;
  image: string;
  featured?: boolean;
}

export interface AdminVolunteer {
  id: string;
  slug: string;
  name: string;
  role: string;
  badge: string;
  cellule: string;
  editions: string[];
  bio?: string;
  contribution: string;
  photo: string;
  roles?: string[];
  cellules?: string[];
}

export interface AdminGoodie {
  id: string;
  name: string;
  category: string;
  priceLabel: string;
  promoPriceLabel?: string;
  onPromo?: boolean;
  status: "Disponible" | "Précommande" | "Épuisé";
  sizes: string[];
  description: string;
  image: string;
}

export interface AdminGalleryPhoto {
  id: string;
  src: string;
  caption: string;
  edition: string;
}

export interface AdminArchive {
  year: number;
  title: string;
  theme: string;
  dates: string;
  attendees: string;
  speakersCount: number;
  summary: string;
}

export interface AutomationRule {
  id: number;
  name: string;
  trigger_type: "new_registration" | "new_sponsor" | "new_partner" | "new_volunteer" | "event_j_minus";
  enabled: boolean;
  days_before: number | null;
  channel: "email" | "webhook" | "whatsapp_link";
  target: string;
  template_subject: string;
  template_body: string;
  poster_url?: string | null;
  require_poster?: boolean;
}

export interface AutomationLog {
  id: number;
  rule_name: string;
  event_slug: string;
  recipient: string;
  channel: string;
  status: "sent" | "failed";
  sent_at: string;
}

export interface AdminDataBundle {
  settings: AdminSettings;
  events: AdminEvent[];
  volunteers: AdminVolunteer[];
  goodies: AdminGoodie[];
  gallery: AdminGalleryPhoto[];
  archives: AdminArchive[];
  automations: AutomationRule[];
  logs: AutomationLog[];
}

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

export const DEFAULT_VOLUNTEER_ROLES = [
  "Organisateur",
  "Co-Organisateur",
  "Lead Cellule",
  "Bénévole",
  "Speaker / Mentor",
  "Média & Photo",
];

export const DEFAULT_VOLUNTEER_CELLULES = [
  "Organisation",
  "Technique & Dev",
  "Communication & Design",
  "Logistique",
  "Partenariats & Sponsors",
  "Accueil & Check-in",
  "Contenu & Speakers",
];

export const INITIAL_ADMIN_DATA: AdminDataBundle = {
  settings: {
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    registrationLabel: "S'inscrire maintenant",
    registrationActive: true,
    registrationClosedLabel: "Inscriptions bientôt ouvertes",
    homeCtas: [
      { id: "hero_primary", slot: "Hero · Bouton principal", label: "S'inscrire maintenant", url: "https://gdg.community.dev/gdg-lome/", enabled: true, openInNewTab: true },
      { id: "hero_secondary", slot: "Hero · Bouton secondaire", label: "Explorer l'agenda 2027", url: "/agenda", enabled: true, openInNewTab: false },
      { id: "hero_tertiary", slot: "Hero · Lien édition", label: "Découvrir l'édition 2026", url: "/archives/2026", enabled: true, openInNewTab: false },
      { id: "banner_primary", slot: "Bannière bas · Bouton principal", label: "Rejoindre sur WhatsApp", url: "https://wa.me/22899181626?text=Bonjour%20GDG%20Lom%C3%A9", enabled: true, openInNewTab: true },
      { id: "banner_secondary", slot: "Bannière bas · Bouton secondaire", label: "Boutique Goodies", url: "/boutique", enabled: true, openInNewTab: false },
    ],
  },
  events: [
    {
      id: "evt-build-with-ai-2027",
      slug: "build-with-ai-lome-2027",
      title: "Build with AI Lomé 2027",
      category: "Build with AI",
      date: "2027-01-23",
      startTime: "09:00",
      endTime: "15:00",
      venue: "Institut Français du Togo, Lomé",
      format: "Atelier pratique",
      description: "Ateliers pratiques Gemini, Gemma et agents IA en production.",
      status: "upcoming",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "S'inscrire sur Bevy",
      registrationActive: true,
      image: "/images/gallery/io-extended-2026-01.webp",
    },
    {
      id: "evt-flutter-firebase-feb-2027",
      slug: "meetup-flutter-firebase-fevrier-2027",
      title: "Meetup Flutter & Firebase Offline-First",
      category: "Meetup",
      date: "2027-02-13",
      startTime: "14:30",
      endTime: "18:00",
      venue: "Blue Zone (ex-Canal Olympia Mide), Lomé",
      format: "Présentiel",
      description: "Apps mobiles résilientes pour le terrain ouest-africain.",
      status: "upcoming",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "Réserver ma place",
      registrationActive: true,
      image: "/images/gallery/devfest-2026-j2-01.webp",
    },
    {
      id: "evt-cloud-study-jam-mar-2027",
      slug: "cloud-study-jam-lome-mars-2027",
      title: "Google Cloud Study Jam · Architecture & Kubernetes",
      category: "Cloud Study Jam",
      date: "2027-03-20",
      startTime: "09:00",
      endTime: "14:00",
      venue: "UniPod, Université de Lomé",
      format: "Workshop",
      description: "Parcours guidé vers les badges Google Cloud.",
      status: "upcoming",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "S'inscrire au Study Jam",
      registrationActive: true,
      image: "/images/gallery/devfest-2025-01.webp",
    },
  ],
  volunteers: [
    {
      id: "vol-seti-afanou",
      slug: "seti-afanou",
      name: "Seti AFANOU",
      role: "Organisateur Principal · GDG Lomé Lead",
      badge: "Responsable",
      cellule: "Organisation",
      editions: ["DevFest 2026", "DevFest 2023"],
      contribution: "Pilotage stratégique de GDG Lomé et coordination partenaires.",
      photo: "/images/leads/seti-afanou.webp",
    },
    {
      id: "vol-chaminade-adjolou",
      slug: "dondah-chaminade-adjolou",
      name: "Dondah Chaminade ADJOLOU",
      role: "Co-Lead GDG Lomé · Ingénieur Logiciel",
      badge: "Co-Lead",
      cellule: "Technique & Web",
      editions: ["DevFest 2026", "Build with AI"],
      contribution: "Conception des plateformes web DevFest, billetterie et outils communautaires.",
      photo: "/images/leads/chaminade-adjolou.webp",
    },
    {
      id: "vol-bienvenu-agbavon",
      slug: "bienvenu-kokou-agbavon",
      name: "Bienvenu Kokou AGBAVON",
      role: "Co-Organizer · Senior Mobile Developer",
      badge: "Co-Lead",
      cellule: "Organisation",
      editions: ["DevFest 2026", "DevFest 2023"],
      contribution: "Curation du track Mobile & Flutter et supervision des codelabs.",
      photo: "/images/leads/bienvenu-agbavon.webp",
    },
    {
      id: "vol-julien-kolou",
      slug: "julien-kolou",
      name: "Julien KOLOU",
      role: "Co-Organizer · Software Engineer & DevOps",
      badge: "Co-Lead",
      cellule: "Communication & Design",
      editions: ["DevFest 2026", "DevFest 2023"],
      contribution: "Stratégie digitale, contenus réseaux sociaux et couverture live.",
      photo: "/images/leads/julien-kolou.webp",
    },
    {
      id: "vol-irene-amedji",
      slug: "irene-amedji",
      name: "Irène AMEDJI",
      role: "Co-Organizer · IT Community & Project Manager",
      badge: "Co-Lead",
      cellule: "Partenariats",
      editions: ["DevFest 2026", "DevFest 2023"],
      contribution: "Gestion de projet transversale et suivi des sponsors.",
      photo: "/images/leads/irene-amedji.webp",
    },
  ],
  goodies: [
    {
      id: "gd-tshirt-devfest",
      name: "T-shirt Officiel DevFest Lomé",
      category: "Textile",
      priceLabel: "5 000 F CFA",
      promoPriceLabel: "4 000 F CFA",
      onPromo: true,
      status: "Disponible",
      sizes: ["S", "M", "L", "XL", "XXL"],
      description: "Coton premium 100%, sérigraphie officielle GDG Lomé.",
      image: "/images/goodies/tshirt.webp",
    },
    {
      id: "gd-gourde-gdg",
      name: "Gourde Isotherme GDG Lomé",
      category: "Accessoire",
      priceLabel: "6 500 F CFA",
      status: "Disponible",
      sizes: [],
      description: "Acier inoxydable double paroi 500 ml gravée GDG Lomé.",
      image: "/images/goodies/gourde.webp",
    },
    {
      id: "gd-casquette-devfest",
      name: "Casquette DevFest Lomé",
      category: "Textile",
      priceLabel: "4 000 F CFA",
      status: "Précommande",
      sizes: ["Taille unique"],
      description: "Casquette structurée brodée aux couleurs de la communauté.",
      image: "/images/goodies/casquette.webp",
    },
  ],
  gallery: [
    { id: "gal-1", src: "https://devfest-beta.vercel.app/images/gallery/devfest-2026-01.webp", caption: "Photo de groupe DevFest Lomé 2026 (Blue Zone)", edition: "DevFest 2026" },
    { id: "gal-2", src: "https://devfest-beta.vercel.app/images/gallery/devfest-2026-j2-01.webp", caption: "Jour 2 · Hôtel SARAKAWA", edition: "DevFest 2026" },
    { id: "gal-3", src: "https://devfest-beta.vercel.app/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026", edition: "Google I/O Extended" },
    { id: "gal-4", src: "https://devfest-beta.vercel.app/images/gallery/devfest-2025-01.webp", caption: "Communauté DevFest Lomé 2025", edition: "DevFest 2025" },
  ],
  archives: [
    {
      year: 2026,
      title: "DevFest Lomé 2026",
      theme: "Bâtir l'avenir de l'Agritech grâce à la Tech",
      dates: "12 & 13 décembre 2026",
      attendees: "500+",
      speakersCount: 14,
      summary: "Jour 1 à la Blue Zone & Jour 2 à l'Hôtel SARAKAWA (entrée gratuite).",
    },
    {
      year: 2023,
      title: "DevFest Lomé 2023",
      theme: "Cloud, Mobile, Cybersécurité & Innovation locale",
      dates: "Novembre 2023",
      attendees: "400+",
      speakersCount: 21,
      summary: "21 intervenants, 10 partenaires et toute la communauté développeurs du Togo.",
    },
  ],
  automations: [
    {
      id: 1,
      name: "Alerte nouvelle inscription",
      trigger_type: "new_registration",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Nouvelle inscription : {{name}}",
      template_body: "Nouvelle inscription de {{name}} ({{email}}) pour {{event_slug}}.",
    },
    {
      id: 2,
      name: "Alerte nouveau sponsor",
      trigger_type: "new_sponsor",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Demande Sponsor : {{organization}}",
      template_body: "{{name}} ({{organization}}) souhaite sponsoriser GDG Lomé.",
    },
    {
      id: 3,
      name: "Alerte nouveau partenaire",
      trigger_type: "new_partner",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Demande Partenaire : {{organization}}",
      template_body: "{{name}} propose un partenariat communautaire.",
    },
    {
      id: 4,
      name: "Rappel événement J-7",
      trigger_type: "event_j_minus",
      enabled: true,
      days_before: 7,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-7] {{event_title}} approche !",
      template_body: "Rappel J-7 avant {{event_title}} ({{event_date}} · {{venue}}).",
    },
    {
      id: 5,
      name: "Rappel événement J-3",
      trigger_type: "event_j_minus",
      enabled: true,
      days_before: 3,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-3] Dernière ligne droite pour {{event_title}}",
      template_body: "Plus que 3 jours avant {{event_title}}.",
    },
    {
      id: 6,
      name: "Rappel événement J-1",
      trigger_type: "event_j_minus",
      enabled: true,
      days_before: 1,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-1] Demain : {{event_title}}",
      template_body: "Rappel J-1 : {{event_title}} démarre demain à {{start_time}}.",
    },
    {
      id: 7,
      name: "Rappel Jour J",
      trigger_type: "event_j_minus",
      enabled: true,
      days_before: 0,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[JOUR J] C'est aujourd'hui : {{event_title}}",
      template_body: "Jour J ! {{event_title}} a lieu aujourd'hui à {{venue}}.",
    },
  ],
  logs: [
    {
      id: 101,
      rule_name: "Rappel événement J-7",
      event_slug: "devfest-lome-2026-jour-1",
      recipient: "info@gdglome.org",
      channel: "email",
      status: "sent",
      sent_at: "2026-12-05 08:00:00",
    },
    {
      id: 102,
      rule_name: "Alerte nouveau sponsor",
      event_slug: "devfest-lome-2026-jour-1",
      recipient: "info@gdglome.org",
      channel: "email",
      status: "sent",
      sent_at: "2026-11-28 14:22:10",
    },
  ],
};

const STORAGE_KEY = "gdg-lome-admin-data-v1";

export function loadLocalAdminData(): AdminDataBundle {
  if (typeof window === "undefined") return INITIAL_ADMIN_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_DATA;
    return { ...INITIAL_ADMIN_DATA, ...JSON.parse(raw) };
  } catch {
    return INITIAL_ADMIN_DATA;
  }
}

export function saveLocalAdminData(bundle: AdminDataBundle) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
  }
}
