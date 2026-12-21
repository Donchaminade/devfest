export interface HomeCtaButton {
  id: string;
  slot: string;
  label: string;
  url: string;
  enabled: boolean;
  openInNewTab: boolean;
}

export type AdminSponsorAccent = "blue" | "green" | "yellow" | "red";

export interface AdminSponsorTier {
  id: string;
  name: string;
  price: string;
  subtitle: string;
  badge?: string;
  accent: AdminSponsorAccent;
  highlighted?: boolean;
  perks: string[];
}

export interface AdminSettings {
  registrationUrl: string;
  registrationLabel: string;
  registrationActive: boolean;
  registrationClosedLabel: string;
  whatsappCommunityUrl?: string;
  sponsorDeckUrl?: string;
  sponsorDeckEnabled?: boolean;
  /** Boutique Goodies visible et ouverte aux commandes (true par défaut). */
  boutiqueEnabled?: boolean;
  sponsorTiers?: AdminSponsorTier[];
  homeCtas: HomeCtaButton[];
  volunteerRoles?: string[];
  volunteerCellules?: string[];
}

export interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  address?: string;
  capacity?: number;
  maxCapacity?: number | null;
  daysCount?: number;
  remainingSpots?: number | null;
  waitlistCount?: number;
  /** Attestations de participation activées pour cet événement (true par défaut). */
  certificatesEnabled?: boolean;
  format: string;
  description: string;
  status: "upcoming" | "past";
  registrationMode: "external" | "internal";
  registrationUrl: string;
  registrationLabel: string;
  registrationActive: boolean;
  image: string;
  featured?: boolean;
}

export interface AdminSpeaker {
  id: string;
  eventId: string;
  name: string;
  role: string;
  company: string;
  topic: string;
  timeSlot: string;
  bio: string;
  photo: string;
}

export interface AdminEventRegistration {
  id: string;
  eventId: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  notes?: string;
  status?: "pending" | "approved" | "rejected";
  createdAt: string;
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
  eventIds?: string[];
  isCoreTeam?: boolean;
  socials?: {
    linkedin?: string;
    x?: string;
    instagram?: string;
    github?: string;
  };
  linkedinUrl?: string;
  xUrl?: string;
  instagramUrl?: string;
  githubUrl?: string;
  /** E-mail facultatif utilisé pour les rappels staff. */
  email?: string;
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
  description?: string;
  edition: string;
  mediaType?: "photo" | "video";
  videoUrl?: string;
  videoProvider?: string;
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

export type AdminCallType =
  | "partenariat"
  | "benevoles"
  | "speakers"
  | "medias"
  | "community-partners";

export interface AdminCallConfig {
  type: AdminCallType;
  title: string;
  subtitle: string;
  description: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
  closedNotice: string;
  accentColor: string;
}

export interface AdminCallApplication {
  id: string;
  callType: AdminCallType;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  roleOrTitle: string;
  details: string;
  links?: string;
  linkedinUrl?: string;
  xUrl?: string;
  instagramUrl?: string;
  githubUrl?: string;
  socials?: {
    linkedin?: string;
    x?: string;
    instagram?: string;
    github?: string;
  };
  extra?: Record<string, string>;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  decidedAt?: string;
}

export interface DecisionTemplates {
  acceptedSubject: string;
  acceptedBody: string;
  rejectedSubject: string;
  rejectedBody: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string;
  source: "website" | "csv" | "manual" | "registration";
  status?: "active" | "unsubscribed";
  subscribedAt: string;
  active: boolean;
}

export interface NewsletterBroadcast {
  id: string;
  subject: string;
  body: string;
  posterUrl?: string;
  recipientCount: number;
  sentAt: string;
  via: "native" | "native+mailerlite" | "mailerlite" | "local";
}

export interface MailerLiteConfig {
  apiKey: string;
  groupId: string;
  senderName: string;
  senderEmail: string;
}

export type AutomationCategory = "partners" | "speakers" | "events" | "community" | "shop";

export interface AutomationRule {
  id: number;
  rule_key?: string;
  name: string;
  trigger_type: string;
  category?: AutomationCategory;
  description?: string;
  enabled: boolean;
  days_before: number | null;
  channel: "email" | "webhook" | "whatsapp_link";
  target: string;
  template_subject: string;
  template_body: string;
  cta_label?: string | null;
  cta_url?: string | null;
  poster_url?: string | null;
  require_poster?: boolean;
  updated_at?: string | null;
  /** Rappels récurrents (staff) : intervalle en jours, ex. 7 = tous les 7 jours. */
  interval_days?: number | null;
  is_recurring?: boolean;
  is_countdown?: boolean;
  last_run_at?: string | null;
  next_run_at?: string | null;
  audience_count?: number;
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


export type AdminSponsorCategory =
  | "Platine"
  | "Or"
  | "Argent"
  | "Startup"
  | "Partenaire Communautaire"
  | "Partenaire Média"
  | "Soutien Institutionnel";

export const SPONSOR_CATEGORY_OPTIONS: AdminSponsorCategory[] = [
  "Platine",
  "Or",
  "Argent",
  "Startup",
  "Partenaire Communautaire",
  "Partenaire Média",
  "Soutien Institutionnel",
];

export interface AdminSponsorItem {
  id: string;
  name: string;
  logoUrl: string;
  websiteUrl?: string;
  tier: AdminSponsorCategory;
  eventIds: string[];
  isGlobal?: boolean;
  active: boolean;
  displayOrder: number;
}

export interface AdminDataBundle {
  settings: AdminSettings;
  events: AdminEvent[];
  speakers: AdminSpeaker[];
  sponsors: AdminSponsorItem[];
  registrations: AdminEventRegistration[];
  volunteers: AdminVolunteer[];
  goodies: AdminGoodie[];
  gallery: AdminGalleryPhoto[];
  archives: AdminArchive[];
  calls: AdminCallConfig[];
  applications: AdminCallApplication[];
  decisionTemplates: DecisionTemplates;
  newsletterSubscribers: NewsletterSubscriber[];
  newsletterBroadcasts: NewsletterBroadcast[];
  mailerLite: MailerLiteConfig;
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

// Packs officiels du Dossier de partenariat GDG DevFest Lomé 2026.
export const DEFAULT_SPONSOR_TIERS: AdminSponsorTier[] = [
  {
    id: "tier-startup",
    name: "Startup",
    price: "100 000 FCFA",
    subtitle: "Niveau 1 · Startups & acteurs de proximité",
    accent: "red",
    perks: [
      "Placement du logo sur le site officiel de l'événement",
      "Placement du logo sur les bannières sur place",
      "Présence de la marque dans les campagnes d'e-mails",
      "Logo inclus dans nos supports de flyers numériques",
      "2 Pass VIP DevFest 2 jours",
    ],
  },
  {
    id: "tier-argent",
    name: "Argent",
    price: "300 000 FCFA",
    subtitle: "Niveau 2 · Visibilité renforcée & activation",
    accent: "blue",
    perks: [
      "Inclut tous les avantages du pack Startup",
      "Un kakemono et des emblèmes dans la salle",
      "Publication dédiée sur les réseaux sociaux",
      "Distribution d'objets promotionnels de votre entreprise",
      "4 Pass VIP DevFest 2 jours",
    ],
  },
  {
    id: "tier-or",
    name: "Or",
    price: "1 000 000 FCFA",
    subtitle: "Niveau 3 · Leadership & prise de parole",
    badge: "Recommandé",
    accent: "yellow",
    highlighted: true,
    perks: [
      "Inclut tous les avantages du pack Argent",
      "Votre logo sur les cartes d'invitation",
      "Speech de 5 à 10 min pour présenter votre entreprise",
      "Votre logo dans les carnets goodies",
      "6 Pass VIP DevFest 2 jours",
    ],
  },
  {
    id: "tier-platine",
    name: "Platine",
    price: "2 500 000 FCFA",
    subtitle: "Sponsor Principal · Partenaire majeur",
    accent: "green",
    perks: [
      "Inclut tous les avantages du pack Or",
      "Diffusion d'un spot vidéo de 2 min max",
      "Remise du fichier des participants à l'événement",
      "10 Pass VIP DevFest 2 jours",
    ],
  },
];

// Dossier de partenariat officiel GDG DevFest Lomé 2026 (PDF hébergé dans /public/docs/).
export const DEFAULT_SPONSOR_DECK_URL =
  "/docs/dossier-partenariat-gdg-devfest-lome-2026.pdf";

export function getSponsorDeckLinks(url: string): { viewUrl: string; downloadUrl: string } {
  const clean = (url || "").trim();
  const m =
    clean.match(/drive\.google\.com\/file\/d\/([\w-]+)/) ||
    clean.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]+)/);
  if (m) {
    return {
      viewUrl: "https://drive.google.com/file/d/" + m[1] + "/view",
      downloadUrl: "https://drive.google.com/uc?export=download&id=" + m[1],
    };
  }
  return { viewUrl: clean, downloadUrl: clean };
}

export const INITIAL_ADMIN_DATA: AdminDataBundle = {
  settings: {
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    registrationLabel: "S'inscrire maintenant",
    registrationActive: true,
    registrationClosedLabel: "Inscriptions bientôt ouvertes",
    whatsappCommunityUrl: "https://chat.whatsapp.com/GdgLomeCommunity2027",
    sponsorDeckUrl: DEFAULT_SPONSOR_DECK_URL,
    sponsorDeckEnabled: true,
    boutiqueEnabled: true,
    sponsorTiers: DEFAULT_SPONSOR_TIERS,
    homeCtas: [
      { id: "hero_primary", slot: "Hero · Bouton principal", label: "S'inscrire maintenant", url: "https://gdg.community.dev/gdg-lome/", enabled: true, openInNewTab: true },
      { id: "hero_secondary", slot: "Hero · Bouton secondaire", label: "Explorer l'agenda 2027", url: "/agenda", enabled: true, openInNewTab: false },
      { id: "hero_tertiary", slot: "Hero · Lien édition", label: "Découvrir l'édition 2026", url: "/archives/2026", enabled: true, openInNewTab: false },
      { id: "banner_primary", slot: "Bannière bas · Bouton principal", label: "Rejoindre sur WhatsApp", url: "https://wa.me/22899181626?text=Bonjour%20GDG%20Lom%C3%A9", enabled: true, openInNewTab: true },
      { id: "banner_secondary", slot: "Bannière bas · Bouton secondaire", label: "Boutique Goodies", url: "/boutique", enabled: true, openInNewTab: false },
    ],
    volunteerRoles: DEFAULT_VOLUNTEER_ROLES,
    volunteerCellules: DEFAULT_VOLUNTEER_CELLULES,
  },
  events: [
    {
      id: "evt-build-with-ai-2027",
      slug: "build-with-ai-lome-2027",
      title: "Build with AI Lomé 2027",
      subtitle: "Ateliers pratiques Gemini, Gemma & agents IA",
      category: "Build with AI",
      date: "2027-01-23",
      startTime: "09:00",
      endTime: "15:00",
      venue: "Blue Zone / Canal Olympia Midè",
      address: "Cacaveli, Lomé, Togo",
      capacity: 180,
      format: "Présentiel · Ateliers & Codelabs",
      description: "Journée pratique consacrée à Gemini, Gemma et aux agents IA en production.",
      status: "upcoming",
      registrationMode: "internal",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "S'inscrire (Formulaire intégré)",
      registrationActive: true,
      image: "https://devfest-beta.vercel.app/images/posters/build-with-ai-2027.svg",
      featured: true,
    },
    {
      id: "evt-flutter-firebase-feb-2027",
      slug: "meetup-flutter-firebase-fev-2027",
      title: "Meetup Flutter & Firebase · Offline-first",
      subtitle: "Architectures mobiles résilientes",
      category: "Meetup",
      date: "2027-02-20",
      startTime: "14:00",
      endTime: "17:30",
      venue: "NunyaLab · Lomé",
      address: "Adidogomé, Lomé, Togo",
      capacity: 100,
      format: "Présentiel · Live Coding",
      description: "Construire des apps Flutter résilientes hors-ligne avec Firestore et Auth.",
      status: "upcoming",
      registrationMode: "external",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "Réserver sur Bevy",
      registrationActive: true,
      image: "https://devfest-beta.vercel.app/images/posters/flutter-firebase-2027.svg",
      featured: true,
    },
    {
      id: "evt-cloud-study-jam-mar-2027",
      slug: "cloud-study-jam-mars-2027",
      title: "Cloud Study Jam · Google Cloud & Kubernetes",
      subtitle: "Codelabs Cloud Run, GKE & FinOps",
      category: "Cloud Study Jam",
      date: "2027-03-13",
      startTime: "09:30",
      endTime: "15:00",
      venue: "Lomé Business School",
      address: "Quartier Administratif, Lomé",
      capacity: 120,
      format: "Présentiel · Codelabs",
      description: "Parcours guidé vers les badges Google Cloud Skill Boost et déploiement conteneurisé.",
      status: "upcoming",
      registrationMode: "internal",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "S'inscrire (Formulaire intégré)",
      registrationActive: true,
      image: "https://devfest-beta.vercel.app/images/posters/cloud-study-jam-2027.svg",
      featured: false,
    },
    {
      id: "evt-wtm-iwd-2027",
      slug: "wtm-iwd-lome-2027",
      title: "Women Techmakers · IWD Lomé 2027",
      subtitle: "Leadership, IA & inclusion tech au Togo",
      category: "Workshop",
      date: "2027-04-10",
      startTime: "09:00",
      endTime: "16:00",
      venue: "Hôtel SARAKAWA · Lomé",
      address: "Boulevard du Mono, Lomé",
      capacity: 250,
      format: "Présentiel · Conférence & Mentorat",
      description: "Célébration annuelle des femmes dans la technologie à Lomé.",
      status: "upcoming",
      registrationMode: "external",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "Réserver sur Bevy",
      registrationActive: true,
      image: "https://devfest-beta.vercel.app/images/posters/wtm-iwd-2027.svg",
      featured: true,
    },
    {
      id: "evt-devfest-2026-j1",
      slug: "devfest-lome-2026-jour-1",
      title: "DevFest Lomé 2026 · Jour 1 (Conférences)",
      subtitle: "Blue Zone / Canal Olympia Midè",
      category: "DevFest",
      date: "2026-12-12",
      startTime: "08:30",
      endTime: "17:30",
      venue: "Blue Zone / Canal Olympia Midè",
      address: "Cacaveli, Lomé",
      capacity: 500,
      format: "Conférence plénière",
      description: "Keynotes IA, Cloud, Android et panels avec la communauté tech togolaise.",
      status: "past",
      registrationMode: "external",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "Événement passé",
      registrationActive: false,
      image: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-01.jpg",
      featured: false,
    },
    {
      id: "evt-devfest-2026-j2",
      slug: "devfest-lome-2026-jour-2",
      title: "DevFest Lomé 2026 · Jour 2 (Ateliers & Networking)",
      subtitle: "Hôtel SARAKAWA",
      category: "DevFest",
      date: "2026-12-13",
      startTime: "09:00",
      endTime: "16:30",
      venue: "Hôtel SARAKAWA",
      address: "Boulevard du Mono, Lomé",
      capacity: 350,
      format: "Ateliers pratiques",
      description: "Codelabs intensifs, demos de projets et remise des prix.",
      status: "past",
      registrationMode: "external",
      registrationUrl: "https://gdg.community.dev/gdg-lome/",
      registrationLabel: "Événement passé",
      registrationActive: false,
      image: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-04.jpg",
      featured: false,
    },
  ],
  speakers: [
    {
      id: "spk-1",
      eventId: "evt-build-with-ai-2027",
      name: "Séti AFANOU",
      role: "GDG Lomé Lead & Engineering Manager",
      company: "GDG Lomé",
      topic: "Agents Gemini & architectures IA prêtes pour la production",
      timeSlot: "09:30 - 10:15",
      bio: "Lead organisateur GDG Lomé, passionné par le cloud, l'ingénierie logicielle et l'adoption concrète de l'IA.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/seti-afanou.jpg",
    },
    {
      id: "spk-2",
      eventId: "evt-build-with-ai-2027",
      name: "Chaminade ADJOLOU",
      role: "Full Stack Developer & Software Engineer",
      company: "GDG Lomé",
      topic: "Atelier pratique : déployer une app Gemini + Next.js en 45 min",
      timeSlot: "10:30 - 11:30",
      bio: "Développeur Full Stack web & mobile, formateur communautaire et co-organisateur DevFest Lomé.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/chaminade-adjolou.jpg",
    },
    {
      id: "spk-3",
      eventId: "evt-flutter-firebase-feb-2027",
      name: "Bienvenu AGBAVON",
      role: "Mobile & Cloud Architect",
      company: "GDG Lomé",
      topic: "Offline-first avec Flutter, Firestore et synchronisation temps réel",
      timeSlot: "14:00 - 15:00",
      bio: "Spécialiste Flutter et Firebase accompagnant les startups mobiles.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/bienvenu-agbavon.jpg",
    },
    {
      id: "spk-4",
      eventId: "evt-cloud-study-jam-mar-2027",
      name: "Julien KOLOU",
      role: "Cloud & DevOps Engineer",
      company: "GDG Lomé",
      topic: "Kubernetes, Cloud Run et bonnes pratiques FinOps sur Google Cloud",
      timeSlot: "10:00 - 11:15",
      bio: "Ingénieur Cloud & SRE, animateur des Cloud Study Jams à Lomé.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/julien-kolou.jpg",
    },
  ],
  sponsors: [
    {
      id: "sp-ecobank",
      name: "Ecobank",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/ecobank.webp",
      websiteUrl: "https://ecobank.com",
      tier: "Platine",
      eventIds: ["evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2", "evt-hackathon-agritech-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 1,
    },
    {
      id: "sp-giz",
      name: "GIZ Togo",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/giz.webp",
      websiteUrl: "https://www.giz.de/en/worldwide/347.html",
      tier: "Platine",
      eventIds: ["evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2", "evt-wtm-iwd-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 2,
    },
    {
      id: "sp-agence-togo-digital",
      name: "Agence Togo Digital",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/agence-togo-digital.webp",
      websiteUrl: "https://numerique.gouv.tg",
      tier: "Soutien Institutionnel",
      eventIds: ["evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2", "evt-cloud-study-jam-mar-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 3,
    },
    {
      id: "sp-gozem",
      name: "Gozem",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/gozem.webp",
      websiteUrl: "https://gozem.co",
      tier: "Or",
      eventIds: ["evt-build-with-ai-2027", "evt-flutter-firebase-feb-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2"],
      isGlobal: true,
      active: true,
      displayOrder: 4,
    },
    {
      id: "sp-la-poste-togo",
      name: "La Poste Togo",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/la-poste-togo.webp",
      websiteUrl: "https://laposte.tg",
      tier: "Or",
      eventIds: ["evt-devfest-2026-j1", "evt-devfest-2026-j2", "evt-cloud-study-jam-mar-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 5,
    },
    {
      id: "sp-quebec",
      name: "Gouvernement du Québec",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/quebec.webp",
      websiteUrl: "https://www.quebec.ca",
      tier: "Soutien Institutionnel",
      eventIds: ["evt-devfest-2026-j1", "evt-wtm-iwd-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 6,
    },
    {
      id: "sp-sika-digital",
      name: "Sika Digital",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/sika-digital.webp",
      websiteUrl: "https://sikadigital.tg",
      tier: "Argent",
      eventIds: ["evt-build-with-ai-2027", "evt-cloud-study-jam-mar-2027", "evt-hackathon-agritech-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 7,
    },
    {
      id: "sp-codoft",
      name: "Codoft",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/codoft.webp",
      websiteUrl: "https://codoft.com",
      tier: "Startup",
      eventIds: ["evt-flutter-firebase-feb-2027", "evt-firebase-avance-2026"],
      isGlobal: true,
      active: true,
      displayOrder: 8,
    },
    {
      id: "sp-nunyalab",
      name: "NunyaLab",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/nunyalab.webp",
      websiteUrl: "https://nunyalab.org",
      tier: "Partenaire Communautaire",
      eventIds: ["evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-hackathon-agritech-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 9,
    },
    {
      id: "sp-wtm-lome",
      name: "Women Techmakers Lomé",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/wtm-lome.webp",
      websiteUrl: "https://developers.google.com/womentechmakers",
      tier: "Partenaire Communautaire",
      eventIds: ["evt-wtm-iwd-2027", "evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2"],
      isGlobal: true,
      active: true,
      displayOrder: 10,
    },
    {
      id: "sp-tcd",
      name: "Togo Community Day",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/tcd.webp",
      websiteUrl: "https://gdg.community.dev/gdg-lome/",
      tier: "Partenaire Communautaire",
      eventIds: ["evt-devfest-2026-j2", "evt-io-extended-2026"],
      isGlobal: true,
      active: true,
      displayOrder: 11,
    },
    {
      id: "sp-digital-inspiration",
      name: "Digital Inspiration",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/digital-inspiration.webp",
      websiteUrl: "https://gdg.community.dev/gdg-lome/",
      tier: "Partenaire Média",
      eventIds: ["evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2", "evt-io-extended-2026"],
      isGlobal: true,
      active: true,
      displayOrder: 12,
    },
    {
      id: "sp-pandore",
      name: "Pandore Media",
      logoUrl: "https://devfest-beta.vercel.app/images/partners/pandore.webp",
      websiteUrl: "https://gdg.community.dev/gdg-lome/",
      tier: "Partenaire Média",
      eventIds: ["evt-devfest-2026-j1", "evt-wtm-iwd-2027", "evt-flutter-firebase-feb-2027"],
      isGlobal: true,
      active: true,
      displayOrder: 13,
    },
  ],
  registrations: [
    {
      id: "reg-1001",
      eventId: "evt-build-with-ai-2027",
      fullName: "Koffi Mensah",
      email: "koffi.mensah@exemple.tg",
      phone: "+228 90 11 22 33",
      organization: "Université de Lomé",
      notes: "Intéressé par le codelab Gemini API",
      createdAt: "2026-12-19 15:20",
    },
    {
      id: "reg-1002",
      eventId: "evt-build-with-ai-2027",
      fullName: "Afiwa Dogbe",
      email: "afiwa.dogbe@exemple.tg",
      phone: "+228 91 44 55 66",
      organization: "NunyaLab",
      notes: "Développeuse Python / IA",
      createdAt: "2026-12-20 09:10",
    },
    {
      id: "reg-1003",
      eventId: "evt-cloud-study-jam-mar-2027",
      fullName: "Yao Tchedre",
      email: "yao.tchedre@exemple.tg",
      phone: "+228 92 77 88 99",
      organization: "Sika Digital",
      notes: "Prépare la certification Cloud Engineer",
      createdAt: "2026-12-20 10:05",
    },
  ],
  volunteers: [
    {
      id: "vol-seti-afanou",
      slug: "seti-afanou",
      name: "Séti AFANOU",
      role: "GDG Lomé Lead & Organisateur",
      badge: "Organisateur",
      cellule: "Organisation",
      roles: ["Organisateur", "Speaker / Mentor"],
      cellules: ["Organisation", "Partenariats & Sponsors"],
      eventIds: ["evt-build-with-ai-2027", "evt-devfest-2026-j1", "evt-devfest-2026-j2"],
      editions: ["DevFest 2026", "DevFest 2025", "DevFest 2023"],
      bio: "Lead du chapitre GDG Lomé depuis plusieurs éditions.",
      contribution: "Direction du chapitre, relations Google et partenariats stratégiques.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/seti-afanou.jpg",
    },
    {
      id: "vol-chaminade-adjolou",
      slug: "chaminade-adjolou",
      name: "Chaminade ADJOLOU",
      role: "Co-Organisateur · Lead Technique & Web",
      badge: "Organisateur",
      cellule: "Technique & Dev",
      roles: ["Co-Organisateur", "Lead Cellule", "Speaker / Mentor"],
      cellules: ["Technique & Dev", "Organisation"],
      eventIds: ["evt-build-with-ai-2027", "evt-flutter-firebase-feb-2027", "evt-devfest-2026-j1"],
      editions: ["DevFest 2026", "DevFest 2025"],
      bio: "Full Stack Developer & Software Engineer, plateforme web & check-in.",
      contribution: "Architecture web, app de check-in et accompagnement des ateliers.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/chaminade-adjolou.jpg",
    },
    {
      id: "vol-bienvenu-agbavon",
      slug: "bienvenu-agbavon",
      name: "Bienvenu AGBAVON",
      role: "Co-Organisateur · Mobile & Cloud",
      badge: "Organisateur",
      cellule: "Technique & Dev",
      roles: ["Co-Organisateur", "Speaker / Mentor"],
      cellules: ["Technique & Dev", "Contenu & Speakers"],
      eventIds: ["evt-flutter-firebase-feb-2027", "evt-devfest-2026-j2"],
      editions: ["DevFest 2026", "DevFest 2025"],
      bio: "Architecte Flutter & Firebase.",
      contribution: "Animation des codelabs mobiles et sélection des speakers.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/bienvenu-agbavon.jpg",
    },
    {
      id: "vol-julien-kolou",
      slug: "julien-kolou",
      name: "Julien KOLOU",
      role: "Lead Cellule Cloud & Logistique",
      badge: "Lead Cellule",
      cellule: "Logistique",
      roles: ["Lead Cellule", "Bénévole"],
      cellules: ["Logistique", "Technique & Dev"],
      eventIds: ["evt-cloud-study-jam-mar-2027", "evt-devfest-2026-j1"],
      editions: ["DevFest 2026", "DevFest 2023"],
      bio: "Ingénieur Cloud & SRE, coordination logistique sur site.",
      contribution: "Déploiement réseau, badges et flux participants.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/julien-kolou.jpg",
    },
    {
      id: "vol-irene-amedji",
      slug: "irene-amedji",
      name: "Irène AMEDJI",
      role: "Lead Women Techmakers & Communication",
      badge: "Organisateur",
      cellule: "Communication & Design",
      roles: ["Organisateur", "Lead Cellule"],
      cellules: ["Communication & Design", "Accueil & Check-in"],
      eventIds: ["evt-wtm-iwd-2027", "evt-devfest-2026-j2"],
      editions: ["DevFest 2026", "DevFest 2025"],
      bio: "Ambassadrice Women Techmakers Lomé.",
      contribution: "Stratégie éditoriale, inclusion et coordination WTM.",
      photo: "https://devfest-beta.vercel.app/images/volunteers/irene-amedji.jpg",
    },
    {
      id: "vol-exemple-media",
      slug: "equipe-media-gdg",
      name: "Komlan ASSOGBA",
      role: "Bénévole Photo & Vidéo",
      badge: "Bénévole",
      cellule: "Communication & Design",
      roles: ["Bénévole", "Média & Photo"],
      cellules: ["Communication & Design"],
      eventIds: ["evt-devfest-2026-j1", "evt-devfest-2026-j2"],
      editions: ["DevFest 2026"],
      bio: "Photographe événementiel et monteur aftermovie.",
      contribution: "Couverture photo complète et capsules vidéo des conférences.",
      photo: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-16.jpg",
    },
  ],
  goodies: [
    {
      id: "goodie-tshirt-2026",
      name: "T-shirt Officiel DevFest Lomé 2026",
      category: "Textile",
      priceLabel: "6 000 F CFA",
      promoPriceLabel: "4 500 F CFA",
      onPromo: true,
      status: "Disponible",
      sizes: ["S", "M", "L", "XL"],
      description: "Coton premium blanc sérigraphié aux 4 couleurs GDG Lomé.",
      image: "https://devfest-beta.vercel.app/images/goodies/tshirt-devfest.webp",
    },
    {
      id: "goodie-tote-2026",
      name: "Tote Bag GDG Lomé Édition Collector",
      category: "Accessoire",
      priceLabel: "3 500 F CFA",
      promoPriceLabel: "",
      onPromo: false,
      status: "Disponible",
      sizes: ["Unique"],
      description: "Toile épaisse renforcée, format idéal pour ordinateur 15 pouces.",
      image: "https://devfest-beta.vercel.app/images/goodies/totebag-gdg.webp",
    },
    {
      id: "goodie-mug-gdg",
      name: "Mug Céramique Build with AI",
      category: "Accessoire",
      priceLabel: "4 000 F CFA",
      promoPriceLabel: "3 000 F CFA",
      onPromo: true,
      status: "Précommande",
      sizes: ["330 ml"],
      description: "Mug mat haute résistance aux couleurs officielles GDG.",
      image: "https://devfest-beta.vercel.app/images/goodies/mug-gdg.webp",
    },
    {
      id: "goodie-stickers-pack",
      name: "Pack 12 Stickers Tech & Gemini",
      category: "Papeterie",
      priceLabel: "1 500 F CFA",
      promoPriceLabel: "",
      onPromo: false,
      status: "Disponible",
      sizes: ["Pack"],
      description: "Vinyle waterproof pour laptop (GDG Lomé, Flutter, Android, Cloud, Gemini).",
      image: "https://devfest-beta.vercel.app/images/goodies/stickers-pack.webp",
    },
  ],
  gallery: [
    { id: "g1", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-01.jpg", caption: "Photo de groupe DevFest Lomé 2026 — Blue Zone", edition: "DevFest 2026" },
    { id: "g2", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-02.jpg", caption: "Les participants réunis pour la photo de groupe", edition: "DevFest 2026" },
    { id: "g3", src: "https://devfest-beta.vercel.app/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026 · Atelier IA", edition: "Google I/O Extended" },
    { id: "g4", src: "https://devfest-beta.vercel.app/images/gallery/devfest-2025-01.webp", caption: "Communauté DevFest Lomé 2025", edition: "DevFest 2025" },
    { id: "g5", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-03.jpg", caption: "L'équipe d'organisation et les partenaires devant le mur des sponsors", edition: "DevFest 2026" },
    { id: "g6", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-04.jpg", caption: "Participants et organisateurs devant le photocall DevFest Lomé 2026", edition: "DevFest 2026" },
    { id: "g7", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-05.jpg", caption: "Souvenirs au photocall DevFest Lomé 2026", edition: "DevFest 2026" },
    { id: "g8", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-06.jpg", caption: "Intervention sur scène · DevFest Lomé 2026", edition: "DevFest 2026" },
    { id: "g9", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-07.jpg", caption: "Session technique devant la bannière DevFest Lomé", edition: "DevFest 2026" },
    { id: "g10", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-08.jpg", caption: "Prise de parole d'une intervenante", edition: "DevFest 2026" },
    { id: "g11", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-09.jpg", caption: "Conférence · DevFest Lomé 2026", edition: "DevFest 2026" },
    { id: "g12", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-10.jpg", caption: "Keynote · DevFest Lomé 2026", edition: "DevFest 2026" },
    { id: "g13", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-11.jpg", caption: "L'auditorium de la Blue Zone pendant les conférences", edition: "DevFest 2026" },
    { id: "g14", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-12.jpg", caption: "Le public dans l'auditorium", edition: "DevFest 2026" },
    { id: "g15", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-13.jpg", caption: "Participants attentifs pendant une session", edition: "DevFest 2026" },
    { id: "g16", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-14.jpg", caption: "Ambiance dans la salle · DevFest Lomé 2026", edition: "DevFest 2026" },
    { id: "g17", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-15.jpg", caption: "Accueil et enregistrement des participants", edition: "DevFest 2026" },
    { id: "g18", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-16.jpg", caption: "Les bénévoles GDG Lomé mobilisés", edition: "DevFest 2026" },
    { id: "g19", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-17.jpg", caption: "Pause conviviale et restauration", edition: "DevFest 2026" },
    { id: "g20", src: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-18.jpg", caption: "Networking et échanges entre participants", edition: "DevFest 2026" },
    { id: "g21", src: "https://devfest-beta.vercel.app/images/gallery/io-extended-2026-02.webp", caption: "Codelabs Gemini & Android — I/O Extended", edition: "Google I/O Extended" },
    { id: "g22", src: "https://devfest-beta.vercel.app/images/gallery/devfest-2025-02.webp", caption: "Conférence plénière DevFest Lomé 2025", edition: "DevFest 2025" },
  ],
  archives: [
    {
      year: 2026,
      title: "DevFest Lomé 2026",
      theme: "Construire avec l'IA, le Cloud et le Mobile au Togo",
      dates: "12 & 13 Décembre 2026",
      attendees: "850+",
      speakersCount: 24,
      summary: "Deux jours d'ateliers et conférences entre Blue Zone Midè et Hôtel SARAKAWA.",
    },
    {
      year: 2023,
      title: "DevFest Lomé 2023",
      theme: "Innover ensemble avec les technologies Google",
      dates: "Novembre 2023",
      attendees: "500+",
      speakersCount: 16,
      summary: "Édition fondatrice de la nouvelle dynamique Android, Web et Cloud à Lomé.",
    },
  ],
  calls: [
    {
      type: "partenariat",
      title: "Devenir Partenaire / Sponsor",
      subtitle: "Associez votre marque à la communauté tech du Togo",
      description: "Visibilité marque, stands dédiés, recrutement de talents et accès VIP.",
      active: true,
      startsAt: "2026-12-01T08:00",
      endsAt: "2027-11-30T23:59",
      closedNotice: "La campagne de sponsoring pour la saison en cours est clôturée.",
      accentColor: "#4285F4",
    },
    {
      type: "benevoles",
      title: "Call for Bénévoles",
      subtitle: "Rejoignez les cellules opérationnelles de GDG Lomé",
      description: "Accueil, Logistique, Communication & Design, Technique & Web, Photo & Vidéo.",
      active: true,
      startsAt: "2026-12-01T08:00",
      endsAt: "2027-10-31T23:59",
      closedNotice: "Le recrutement des bénévoles pour cette session est actuellement fermé.",
      accentColor: "#34A853",
    },
    {
      type: "speakers",
      title: "Call for Speakers",
      subtitle: "Proposez un talk, un atelier pratique ou un retour d'expérience",
      description: "IA & Gemini, Cloud, Android, Flutter, Web, Sécurité ou Produit.",
      active: true,
      startsAt: "2026-12-01T08:00",
      endsAt: "2027-09-30T23:59",
      closedNotice: "L'appel à conférenciers est actuellement fermé.",
      accentColor: "#F9AB00",
    },
    {
      type: "medias",
      title: "Call for Médias",
      subtitle: "Couvrez nos événements tech, podcasts, presse et réseaux sociaux",
      description: "Accréditations presse, accès coulisses, interviews et kits médias officiels.",
      active: true,
      startsAt: "2026-12-01T08:00",
      endsAt: "2027-11-15T23:59",
      closedNotice: "Les accréditations médias ne sont pas ouvertes pour le moment.",
      accentColor: "#EA4335",
    },
    {
      type: "community-partners",
      title: "Call for Community Partners",
      subtitle: "Clubs tech, associations étudiantes et communautés partenaires",
      description: "Co-organisons des sessions et renforçons l'écosystème numérique togolais.",
      active: true,
      startsAt: "2026-12-01T08:00",
      endsAt: "2027-11-15T23:59",
      closedNotice: "Les demandes de partenariat communautaire sont temporairement fermées.",
      accentColor: "#4285F4",
    },
  ],
  applications: [
    {
      id: "APP-2026-01",
      callType: "benevoles",
      fullName: "Mawuli Kodjo",
      email: "mawuli.kodjo@exemple.tg",
      phone: "+228 90 34 12 88",
      organization: "Lomé Business School",
      roleOrTitle: "Cellule Technique & Dev",
      details: "Étudiant en Licence Pro SI, disponible pour le check-in QR et le support technique des ateliers.",
      links: "https://github.com/mawuli-dev",
      extra: { cellule: "Technique & Dev" },
      status: "pending",
      createdAt: "2026-12-19 14:15",
    },
    {
      id: "APP-2026-02",
      callType: "speakers",
      fullName: "Dr. Akossiwa Agbeko",
      email: "a.agbeko@tech-lome.tg",
      phone: "+228 91 22 09 41",
      organization: "AI Lab Lomé",
      roleOrTitle: "RAG & Gemini 2.5 pour les langues africaines",
      details: "Retour d'expérience concret sur l'indexation de corpus locaux et l'évaluation de prompts.",
      links: "https://linkedin.com/in/akossiwa-agbeko",
      extra: { format: "Talk technique (25 min)" },
      status: "accepted",
      createdAt: "2026-12-18 11:02",
      decidedAt: "2026-12-19 09:30",
    },
    {
      id: "APP-2026-03",
      callType: "partenariat",
      fullName: "Jean-Luc Tossou",
      email: "jl.tossou@fintech-tg.com",
      phone: "+228 99 00 45 12",
      organization: "TogoPay Fintech",
      roleOrTitle: "Sponsor Gold · Directeur Produit",
      details: "Souhaite sponsoriser Build with AI 2027 et DevFest 2027 avec un stand recrutement développeurs.",
      extra: { tier: "Gold" },
      status: "pending",
      createdAt: "2026-12-20 08:40",
    },
    {
      id: "APP-2026-04",
      callType: "medias",
      fullName: "Sena Amegbo",
      email: "sena@techtogomag.tg",
      phone: "+228 93 18 76 54",
      organization: "Tech Togo Mag",
      roleOrTitle: "Reportage vidéo & interviews speakers",
      details: "Rédaction spécialisée tech (45k lecteurs/mois), couverture photo + capsules Reels.",
      extra: { mediaType: "Vidéo / YouTube / TV" },
      status: "pending",
      createdAt: "2026-12-20 09:12",
    },
    {
      id: "APP-2026-05",
      callType: "community-partners",
      fullName: "Edem Lawson",
      email: "edem@pythontogo.org",
      phone: "+228 98 65 43 21",
      organization: "Python Togo",
      roleOrTitle: "Community Lead",
      details: "Communauté de 350+ développeurs Python, souhaitons co-animer un atelier IA & Data.",
      extra: { communitySize: "200 – 500 membres" },
      status: "accepted",
      createdAt: "2026-12-17 17:45",
      decidedAt: "2026-12-18 16:00",
    },
  ],
  decisionTemplates: {
    acceptedSubject: "[GDG Lomé] Félicitations ! Votre candidature {{call_title}} est retenue",
    acceptedBody:
      "Bonjour {{full_name}},\n\nExcellente nouvelle ! Votre candidature pour « {{call_title}} » a été retenue par l'équipe GDG Lomé.\n\nNous revenons vers vous très vite sur WhatsApp et par email avec les prochaines étapes et votre briefing d'intégration.\n\nÀ très bientôt,\nL'équipe GDG Lomé",
    rejectedSubject: "[GDG Lomé] Suite à votre candidature {{call_title}}",
    rejectedBody:
      "Bonjour {{full_name}},\n\nMerci chaleureusement pour votre intérêt et le temps consacré à votre candidature pour « {{call_title}} ».\n\nMalheureusement, nous ne pouvons pas donner une suite favorable pour cette session au vu du nombre limité de places. Nous serions ravis de vous retrouver dans la communauté et lors des prochains appels !\n\nBien cordialement,\nL'équipe GDG Lomé",
  },
  newsletterSubscribers: [
    { id: "sub-1", email: "seti@gdglome.org", name: "Séti AFANOU", source: "manual", subscribedAt: "2026-11-10", active: true },
    { id: "sub-2", email: "chaminade.don.adjolou@gmail.com", name: "Chaminade ADJOLOU", source: "manual", subscribedAt: "2026-11-10", active: true },
    { id: "sub-3", email: "koffi.mensah@exemple.tg", name: "Koffi Mensah", source: "registration", subscribedAt: "2026-12-01", active: true },
    { id: "sub-4", email: "afiwa.dogbe@exemple.tg", name: "Afiwa Dogbe", source: "csv", subscribedAt: "2026-12-05", active: true },
    { id: "sub-5", email: "mawuli.kodjo@exemple.tg", name: "Mawuli Kodjo", source: "csv", subscribedAt: "2026-12-08", active: true },
    { id: "sub-6", email: "sena@techtogomag.tg", name: "Sena Amegbo", source: "csv", subscribedAt: "2026-12-12", active: true },
    { id: "sub-7", email: "edem@pythontogo.org", name: "Edem Lawson", source: "csv", subscribedAt: "2026-12-14", active: true },
    { id: "sub-8", email: "yao.tchedre@exemple.tg", name: "Yao Tchedre", source: "registration", subscribedAt: "2026-12-18", active: true },
  ],
  newsletterBroadcasts: [
    {
      id: "bc-1",
      subject: "Merci à tous pour DevFest Lomé 2026 ! Les photos sont en ligne",
      body: "Bonjour la communauté GDG Lomé ! Plus de 850 développeurs réunis sur deux jours entre Blue Zone et l'Hôtel SARAKAWA. Retrouvez dès maintenant la galerie photo complète et préparez-vous pour Build with AI 2027.",
      posterUrl: "https://devfest-beta.vercel.app/images/devfest-2026/devfest-2026-01.jpg",
      recipientCount: 8,
      sentAt: "2026-12-15 10:30",
      via: "mailerlite",
    },
    {
      id: "bc-2",
      subject: "Ouverture des Calls 2027 : Bénévoles, Speakers, Médias & Partenaires",
      body: "La saison 2027 démarre fort ! Que vous souhaitiez animer un talk, rejoindre une cellule bénévole ou devenir sponsor officiel, tous les appels sont ouverts sur /nous-rejoindre.",
      recipientCount: 8,
      sentAt: "2026-12-19 16:45",
      via: "mailerlite",
    },
  ],
  mailerLite: {
    apiKey: "",
    groupId: "",
    senderName: "GDG Lomé",
    senderEmail: "info@gdglome.org",
  },
  automations: [
    // --- 7 règles historiques ---
    {
      id: 1,
      rule_key: "new_registration",
      name: "Alerte admin · Nouvelle inscription",
      trigger_type: "new_registration",
      category: "events",
      description: "Notifie l'équipe organisatrice dès qu'un participant s'inscrit à un événement.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Nouvelle inscription : {{event_title}}",
      template_body: "Bonjour l'équipe,\n\nUne nouvelle inscription vient d'être enregistrée pour {{event_title}} ({{name}} · {{email}}).\n\nConsultez la console d'administration pour suivre la liste des participants.",
      cta_label: "Ouvrir les inscriptions",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 2,
      rule_key: "new_sponsor",
      name: "Alerte admin · Nouvelle demande Sponsor",
      trigger_type: "new_sponsor",
      category: "partners",
      description: "Alerte l'équipe dès qu'une entreprise soumet un dossier de sponsoring.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Nouvelle demande Sponsor — {{company}}",
      template_body: "Bonjour l'équipe,\n\nUn nouveau dossier de partenariat / sponsoring vient d'être reçu de la part de {{company}} ({{name}} · {{email}}).\n\nPensez à reprendre contact sous 48h.",
      cta_label: "Voir les sponsors",
      cta_url: "https://devfest-beta.vercel.app/sponsors",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 3,
      rule_key: "new_volunteer",
      name: "Alerte admin · Candidature bénévole",
      trigger_type: "new_volunteer",
      category: "community",
      description: "Prévient les coordinateurs lorsqu'un membre candidate pour devenir bénévole.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Nouvelle candidature Bénévole — {{name}}",
      template_body: "Bonjour l'équipe,\n\nUne nouvelle candidature bénévole ({{name}} · {{email}}) attend votre validation dans la console d'administration.",
      cta_label: "Gérer les bénévoles",
      cta_url: "https://devfest-beta.vercel.app/benevoles",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 4,
      rule_key: "reminder_j7",
      name: "Rappel événement J-7",
      trigger_type: "event_j_minus",
      category: "events",
      description: "Envoyé 7 jours avant l'événement aux inscrits et organisateurs avec l'affiche.",
      enabled: true,
      days_before: 7,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-7] {{event_title}} approche à grands pas !",
      template_body: "Bonjour {{prenom}},\n\nPlus que 7 jours avant {{event_title}} !\n\nNous vous donnons rendez-vous le {{event_date}} à {{event_location}}. Préparez vos questions et votre énergie pour une journée tech mémorable avec la communauté GDG Lomé.",
      cta_label: "Voir le programme",
      cta_url: "https://devfest-beta.vercel.app/agenda",
    },
    {
      id: 5,
      rule_key: "reminder_j3",
      name: "Rappel événement J-3",
      trigger_type: "event_j_minus",
      category: "events",
      description: "Rappel intermédiaire à J-3 avec les informations pratiques essentielles.",
      enabled: true,
      days_before: 3,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-3] Derniers préparatifs pour {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\nDans 3 jours, c'est {{event_title}} à {{event_location}} !\n\nPensez à vérifier votre itinéraire, à charger votre ordinateur si vous participez aux ateliers pratiques, et à arriver dès l'ouverture des portes.",
      cta_label: "Infos pratiques & accès",
      cta_url: "https://devfest-beta.vercel.app/agenda",
    },
    {
      id: 6,
      rule_key: "reminder_j1",
      name: "Rappel événement J-1",
      trigger_type: "event_j_minus",
      category: "events",
      description: "Rappel de la veille pour maximiser le taux de présence des inscrits.",
      enabled: true,
      days_before: 1,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-1] Demain : {{event_title}} à {{event_location}}",
      template_body: "Bonjour {{prenom}},\n\nC'est demain ! Toute l'équipe du GDG Lomé a hâte de vous accueillir pour {{event_title}} dès {{start_time}} à {{event_location}}.\n\nÀ demain !",
      cta_label: "Consulter le programme",
      cta_url: "https://devfest-beta.vercel.app/agenda",
    },
    {
      id: 7,
      rule_key: "reminder_j0",
      name: "Rappel Jour J",
      trigger_type: "event_j_minus",
      category: "events",
      description: "Envoyé le matin même de l'événement avec l'adresse et l'heure d'ouverture.",
      enabled: true,
      days_before: 0,
      poster_url: null,
      require_poster: true,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[JOUR J] C'est aujourd'hui : {{event_title}} !",
      template_body: "Bonjour {{prenom}},\n\nLe grand jour est arrivé ! {{event_title}} démarre aujourd'hui à {{start_time}} à {{event_location}}.\n\nLes badges et l'accueil vous attendent sur place. Bonne journée avec GDG Lomé !",
      cta_label: "Voir le lieu et l'agenda",
      cta_url: "https://devfest-beta.vercel.app/agenda",
    },
    // --- Partenaires & Sponsors (4 nouvelles) ---
    {
      id: 8,
      rule_key: "sponsor_received",
      name: "Accusé de réception Sponsor / Partenaire",
      trigger_type: "sponsor_received",
      category: "partners",
      description: "Envoyé automatiquement à l'entreprise dès la réception de sa demande de partenariat.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Merci pour votre demande de partenariat — {{company}}",
      template_body: "Bonjour {{prenom}},\n\nNous avons bien reçu la demande de partenariat de {{company}} pour soutenir les activités du GDG Lomé.\n\nNotre équipe partenariats étudie votre dossier et reviendra vers vous sous 48 heures ouvrées pour échanger sur les modalités de collaboration et la visibilité de votre marque.\n\nMerci pour votre confiance envers la communauté tech togolaise !",
      cta_label: "Découvrir le dossier Sponsoring",
      cta_url: "https://devfest-beta.vercel.app/sponsors",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 9,
      rule_key: "sponsor_approved",
      name: "Confirmation Partenaire validé",
      trigger_type: "sponsor_approved",
      category: "partners",
      description: "Envoyé lors de la validation d'un sponsor : remerciement officiel + demande de logo HD.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Bienvenue parmi nos partenaires officiels, {{company}} !",
      template_body: "Bonjour {{prenom}},\n\nC'est officiel : nous sommes ravis de compter {{company}} parmi les partenaires officiels de {{event_title}} ({{tier}}) !\n\nPour préparer votre mise en avant sur le site, les supports imprimés et les réseaux sociaux, merci de nous transmettre en réponse :\n• Votre logo haute définition (SVG ou PNG transparent)\n• Un court texte de présentation (2 à 3 lignes)\n• Le lien vers votre site web ou page LinkedIn\n\nUn grand merci pour votre engagement auprès des développeurs de Lomé.",
      cta_label: "Voir notre espace partenaires",
      cta_url: "https://devfest-beta.vercel.app/sponsors",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 10,
      rule_key: "partner_logistics_reminder",
      name: "Rappel logistique Partenaires (J-7 / J-2)",
      trigger_type: "partner_logistics_reminder",
      category: "partners",
      description: "Horaires d'installation des stands, accès VIP et contacts de l'équipe sur place.",
      enabled: true,
      days_before: 2,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[Logistique Partenaire] Installation & accès — {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\n{{event_title}} approche à grands pas ! Voici les informations logistiques pour l'équipe {{company}} :\n\n• Lieu : {{event_location}}\n• Date : {{event_date}}\n• Installation des stands : dès 07h30 (accueil dédié partenaires)\n• Contact coordination sur place : +228 99 18 16 25\n\nN'hésitez pas à nous signaler tout besoin spécifique (prises électriques, badges supplémentaires, roll-ups).",
      cta_label: "Consulter le programme",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 11,
      rule_key: "partner_post_event_thanks",
      name: "Remerciement & bilan Partenaires (J+2)",
      trigger_type: "partner_post_event_thanks",
      category: "partners",
      description: "Remerciement après l'événement avec lien vers la galerie photos et le bilan.",
      enabled: true,
      days_before: -2,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "Merci {{company}} ! Retour en images sur {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\nAu nom de toute l'équipe du GDG Lomé et des centaines de participants, un immense merci à {{company}} pour avoir rendu {{event_title}} possible !\n\nLes photos officielles de l'événement sont déjà en ligne et notre rapport de bilan (fréquentation, portée sociale, temps forts) vous sera partagé très prochainement.\n\nNous serions ravis de poursuivre cette belle collaboration lors de nos prochains rendez-vous.",
      cta_label: "Voir les photos officielles",
      cta_url: "https://devfest-beta.vercel.app/galerie",
      poster_url: null,
      require_poster: false,
    },
    // --- Speakers / Intervenants (5 nouvelles) ---
    {
      id: 12,
      rule_key: "speaker_cfp_received",
      name: "Accusé de réception candidature Speaker (CFP)",
      trigger_type: "speaker_cfp_received",
      category: "speakers",
      description: "Confirme immédiatement la bonne réception d'une proposition de talk.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé · CFP] Proposition bien reçue : {{talk_title}}",
      template_body: "Bonjour {{prenom}},\n\nMerci d'avoir soumis votre proposition de session « {{talk_title}} » pour {{event_title}} !\n\nNotre comité de sélection examine chaque candidature avec attention. Vous recevrez notre retour dès la clôture de la phase d'évaluation.\n\nMerci de contribuer au partage de connaissances dans la communauté tech à Lomé.",
      cta_label: "Découvrir l'événement",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 13,
      rule_key: "speaker_selected",
      name: "Sélection Speaker validée",
      trigger_type: "speaker_selected",
      category: "speakers",
      description: "Annonce la sélection du speaker et demande sa bio, photo HD et slides.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "Félicitations {{prenom}} ! Votre talk est retenu pour {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\nExcellente nouvelle : votre session « {{talk_title}} » a été sélectionnée pour {{event_title}} le {{event_date}} à {{event_location}} !\n\nAfin de publier votre fiche speaker et préparer votre visuel d'annonce, merci de nous confirmer votre présence et de nous envoyer :\n• Votre photo portrait HD\n• Une courte bio (3 à 4 lignes)\n• Vos liens LinkedIn / X / GitHub\n\nBienvenue dans le line-up GDG Lomé !",
      cta_label: "Voir la page événement",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 14,
      rule_key: "speaker_not_selected",
      name: "Réponse courtoise Speaker non retenu",
      trigger_type: "speaker_not_selected",
      category: "speakers",
      description: "Message bienveillant avec invitation à assister à l'événement et aux prochains CFP.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé · CFP] Merci pour votre proposition pour {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\nMerci sincèrement d'avoir proposé la session « {{talk_title}} » pour {{event_title}}.\n\nNous avons reçu un très grand nombre de propositions de grande qualité et, avec un nombre limité de créneaux, nous n'avons malheureusement pas pu retenir votre sujet pour cette édition.\n\nNous serions toutefois ravis de vous accueillir parmi nous le {{event_date}} et vous encourageons vivement à soumettre vos prochains sujets lors de nos meetups mensuels !",
      cta_label: "Réserver ma place participant",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 15,
      rule_key: "speaker_slides_reminder",
      name: "Rappel Speaker & soumission des slides (J-5)",
      trigger_type: "speaker_slides_reminder",
      category: "speakers",
      description: "Rappel du créneau, du matériel disponible en salle et de l'envoi des slides.",
      enabled: true,
      days_before: 5,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[J-5 Speaker] Vos slides & infos techniques — {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\nPlus que 5 jours avant votre intervention « {{talk_title}} » à {{event_title}} !\n\n• Créneau prévu : {{time_slot}}\n• Lieu : {{event_location}}\n• Équipement salle : vidéoprojecteur HDMI, micro sans fil et Wi-Fi dédié speakers\n\nMerci de nous transmettre une copie PDF ou lien Google Slides de votre support avant la veille afin d'assurer un passage fluide sur scène.",
      cta_label: "Consulter le programme",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 16,
      rule_key: "speaker_post_event_thanks",
      name: "Remerciement Speaker (J+1)",
      trigger_type: "speaker_post_event_thanks",
      category: "speakers",
      description: "Remerciement chaleureux après la session avec lien vers les photos.",
      enabled: true,
      days_before: -1,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "Un grand merci {{prenom}} pour votre talk à {{event_title}} !",
      template_body: "Bonjour {{prenom}},\n\nMerci infiniment pour votre intervention « {{talk_title}} » lors de {{event_title}} ! Votre partage d'expérience a inspiré toute la communauté.\n\nRetrouvez dès maintenant les premiers clichés de l'événement dans notre galerie communautaire et n'hésitez pas à partager vos slides avec les participants.",
      cta_label: "Voir les photos de la session",
      cta_url: "https://devfest-beta.vercel.app/galerie",
      poster_url: null,
      require_poster: false,
    },
    // --- Participants & Événements (4 nouvelles) ---
    {
      id: 17,
      rule_key: "participant_registration_confirm",
      name: "Confirmation d'inscription participant",
      trigger_type: "participant_registration_confirm",
      category: "events",
      description: "Confirmation immédiate envoyée au participant dès la validation de son inscription.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Inscription confirmée : {{event_title}}",
      template_body: "Bonjour {{prenom}},\n\nVotre inscription à {{event_title}} est bien confirmée !\n\nNous vous donnons rendez-vous le {{event_date}} à {{event_location}}. Conservez cet email, il vous servira de référence lors de votre arrivée à l'accueil.\n\nÀ très vite !",
      cta_label: "Voir la fiche de l'événement",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 18,
      rule_key: "new_event_published",
      name: "Annonce d'un nouvel événement (newsletter)",
      trigger_type: "new_event_published",
      category: "events",
      description: "Alerte envoyée aux abonnés newsletter dès la publication d'un nouvel événement.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Nouvel événement : {{event_title}}",
      template_body: "Bonjour,\n\nUn nouvel événement GDG Lomé vient d'être annoncé : {{event_title}} !\n\nRendez-vous le {{event_date}} à {{event_location}}. Les places étant limitées, réservez la vôtre dès maintenant pour ne rien manquer.",
      cta_label: "S'inscrire à l'événement",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 19,
      rule_key: "post_event_feedback",
      name: "Remerciement & sondage de satisfaction (J+1)",
      trigger_type: "post_event_feedback",
      category: "events",
      description: "Recueil des retours participants le lendemain + lien vers la galerie photos.",
      enabled: true,
      days_before: -1,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "Merci pour votre participation à {{event_title}} ! Votre avis compte",
      template_body: "Bonjour {{prenom}},\n\nMerci d'avoir participé à {{event_title}} ! Votre présence et votre énergie font la force du GDG Lomé.\n\nPrenez 2 minutes pour partager votre avis afin de nous aider à rendre les prochains événements encore meilleurs, et revivez les meilleurs moments dans notre galerie photos.",
      cta_label: "Voir la galerie photos",
      cta_url: "https://devfest-beta.vercel.app/galerie",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 20,
      rule_key: "post_event_certificate",
      name: "Disponibilité des attestations / certificats (J+2)",
      trigger_type: "post_event_certificate",
      category: "events",
      description: "Notification envoyée aux participants dès que leurs attestations sont prêtes.",
      enabled: true,
      days_before: -2,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Votre attestation {{event_title}} est disponible",
      template_body: "Bonjour {{prenom}},\n\nBonne nouvelle ! Les attestations officielles de participation à {{event_title}} sont désormais disponibles.\n\nVous pouvez récupérer la vôtre et la partager sur LinkedIn en mentionnant @GDGLome. Encore bravo pour votre participation active !",
      cta_label: "Accéder à mon attestation",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    // --- Bénévoles & Communauté (3 nouvelles) ---
    {
      id: 21,
      rule_key: "volunteer_received_welcome",
      name: "Accusé de réception & accueil Bénévole",
      trigger_type: "volunteer_received_welcome",
      category: "community",
      description: "Confirme la candidature bénévole, puis accueille les membres acceptés (WhatsApp + briefing).",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Bienvenue dans la team Bénévoles, {{prenom}} !",
      template_body: "Bonjour {{prenom}},\n\nMerci de vous engager à nos côtés comme bénévole au sein du GDG Lomé !\n\nVotre profil a bien été enregistré. Une fois votre cellule confirmée, vous recevrez l'invitation au groupe WhatsApp des bénévoles ainsi que la date de notre session de briefing avant {{event_title}}.\n\nEnsemble, faisons rayonner la tech au Togo !",
      cta_label: "Rejoindre la communauté",
      cta_url: "https://devfest-beta.vercel.app/benevoles",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 22,
      rule_key: "newsletter_welcome",
      name: "Bienvenue abonné Newsletter",
      trigger_type: "newsletter_welcome",
      category: "community",
      description: "Email d'accueil envoyé automatiquement dès l'inscription depuis le site.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[GDG Lomé] Bienvenue dans la newsletter de la communauté !",
      template_body: "Bonjour {{prenom}},\n\nMerci de vous être inscrit(e) à la newsletter officielle du GDG Lomé.\n\nVous recevrez désormais en avant-première nos prochains événements (DevFest, Build with AI, Cloud Study Jams, Meetups), nos appels à speakers et les actualités de la communauté.\n\nÀ très bientôt !",
      cta_label: "Découvrir l'agenda des événements",
      cta_url: "https://devfest-beta.vercel.app/agenda",
      poster_url: null,
      require_poster: false,
    },
    {
      id: 23,
      rule_key: "lost_found_alert",
      name: "Alerte Objet perdu / trouvé",
      trigger_type: "lost_found_alert",
      category: "community",
      description: "Modèle d'alerte communautaire envoyé aux abonnés lorsqu'un objet est signalé.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[Objet perdu / trouvé] {{item_name}} — {{event_title}} · GDG Lomé",
      template_body: "Bonjour,\n\nLors de l'événement {{event_title}}, un objet a été signalé : {{item_name}}.\n\nSi vous avez la moindre information ou si cet objet vous appartient, merci de nous contacter rapidement sur WhatsApp ou via la page dédiée.",
      cta_label: "Voir la fiche Objets perdus",
      cta_url: "https://devfest-beta.vercel.app/objets-perdus",
      poster_url: null,
      require_poster: false,
    },
    // --- Boutique Goodies (1 nouvelle) ---
    {
      id: 24,
      rule_key: "goodies_promo_alert",
      name: "Alerte nouvelle collection / promo Goodies",
      trigger_type: "goodies_promo_alert",
      category: "shop",
      description: "Annonce aux abonnés lorsqu'une nouvelle collection ou promo sort en boutique.",
      enabled: true,
      days_before: null,
      channel: "email",
      target: "info@gdglome.org",
      template_subject: "[Boutique GDG Lomé] Nouveauté : {{goodie_name}} disponible !",
      template_body: "Bonjour {{prenom}},\n\nLa boutique officielle GDG Lomé fait peau neuve ! Découvrez {{goodie_name}} (offre communauté : {{promo_price}}) disponible en quantité limitée.\n\nCommandez le vôtre dès aujourd'hui et portez fièrement les couleurs de la communauté tech de Lomé.",
      cta_label: "Découvrir la boutique Goodies",
      cta_url: "https://devfest-beta.vercel.app/goodies",
      poster_url: null,
      require_poster: false,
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

const STORAGE_KEY = "gdg-lome-admin-data-v2";

export function loadLocalAdminData(): AdminDataBundle {
  if (typeof window === "undefined") return INITIAL_ADMIN_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_DATA;
    const parsed = JSON.parse(raw);
    return {
      ...INITIAL_ADMIN_DATA,
      ...parsed,
      settings: { ...INITIAL_ADMIN_DATA.settings, ...(parsed.settings || {}) },
      sponsors: Array.isArray(parsed.sponsors) ? parsed.sponsors : INITIAL_ADMIN_DATA.sponsors,
      decisionTemplates: {
        ...INITIAL_ADMIN_DATA.decisionTemplates,
        ...(parsed.decisionTemplates || {}),
      },
      mailerLite: {
        ...INITIAL_ADMIN_DATA.mailerLite,
        ...(parsed.mailerLite || {}),
      },
    };
  } catch {
    return INITIAL_ADMIN_DATA;
  }
}

export function saveLocalAdminData(bundle: AdminDataBundle) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
  }
}
