import type {
  ArchiveEdition,
  CallConfig,
  EventItem,
  GoodieItem,
  SiteSettings,
  SpeakerItem,
  SponsorTier,
  VolunteerItem,
} from "./types";

export const WHATSAPP_NUMBER = "22899181626";
export const CONTACT_EMAIL = "info@gdglome.org";

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const DEFAULT_WHATSAPP_COMMUNITY_URL =
  "https://chat.whatsapp.com/GdgLomeCommunity2027";

export const DEFAULT_CALL_CONFIGS: CallConfig[] = [
  {
    type: "partenariat",
    title: "Devenir Partenaire / Sponsor",
    subtitle: "Associez votre marque à la plus grande communauté tech du Togo",
    description:
      "Soutenez nos conférences, ateliers et hackathons 2027 : visibilité marque, stands dédiés, recrutement de talents et accès VIP.",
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
    description:
      "Accueil, Logistique, Communication & Design, Technique & Web, Photo & Vidéo ou Partenariats : contribuez concrètement aux événements.",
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
    description:
      "IA & Gemini, Cloud, Android, Flutter, Web, Sécurité ou Produit : partagez votre expertise devant les développeurs de Lomé.",
    active: true,
    startsAt: "2026-12-01T08:00",
    endsAt: "2027-09-30T23:59",
    closedNotice: "L'appel à conférenciers est actuellement fermé. Revenez bientôt !",
    accentColor: "#F9AB00",
  },
  {
    type: "medias",
    title: "Call for Médias",
    subtitle: "Couvrez nos événements tech, podcasts, presse et réseaux sociaux",
    description:
      "Accréditations presse, accès coulisses, interviews des speakers et kits médias officiels pour les créateurs et rédactions.",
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
    description:
      "Co-organisons des sessions, relayons les opportunités et renforçons l'écosystème numérique togolais ensemble.",
    active: true,
    startsAt: "2026-12-01T08:00",
    endsAt: "2027-11-15T23:59",
    closedNotice: "Les demandes de partenariat communautaire sont temporairement fermées.",
    accentColor: "#4285F4",
  },
];

export const SEED_SPEAKERS: SpeakerItem[] = [
  {
    id: "spk-1",
    eventId: "evt-build-with-ai-2027",
    name: "Séti AFANOU",
    role: "GDG Lomé Lead & Engineering Manager",
    company: "GDG Lomé",
    topic: "Agents Gemini & architectures IA prêtes pour la production",
    timeSlot: "09:30 - 10:15",
    bio: "Lead organisateur GDG Lomé, passionné par le cloud, l'ingénierie logicielle et l'adoption concrète de l'IA en Afrique de l'Ouest.",
    photo: "/images/volunteers/seti-afanou.jpg",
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
    photo: "/images/volunteers/chaminade-adjolou.jpg",
  },
  {
    id: "spk-3",
    eventId: "evt-flutter-firebase-feb-2027",
    name: "Bienvenu AGBAVON",
    role: "Mobile & Cloud Architect",
    company: "GDG Lomé",
    topic: "Offline-first avec Flutter, Firestore et synchronisation temps réel",
    timeSlot: "14:00 - 15:00",
    bio: "Spécialiste Flutter et Firebase, accompagnant les startups mobiles sur la performance et la fiabilité hors-ligne.",
    photo: "/images/volunteers/bienvenu-agbavon.jpg",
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
    photo: "/images/volunteers/julien-kolou.jpg",
  },
];

// Packs officiels du Dossier de partenariat GDG DevFest Lomé 2026.
export const DEFAULT_SPONSOR_TIERS: SponsorTier[] = [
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

const LEGACY_INDICATIVE_SPONSOR_TIERS = [
  {
    id: "tier-bronze",
    name: "Bronze / Communauté",
    price: "250 000 FCFA",
    subtitle: "Startups, écoles et partenaires de proximité",
    perks: [
      "Logo sur le site officiel et les supports digitaux",
      "Mention dans les publications réseaux sociaux",
      "2 pass participants",
      "Flyers ou goodies dans le kit participant",
    ],
  },
  {
    id: "tier-silver",
    name: "Silver",
    price: "500 000 FCFA",
    subtitle: "Visibilité renforcée pendant toute la saison",
    perks: [
      "Tout le pack Bronze / Communauté",
      "Logo sur les affiches et kakémonos de l'événement",
      "Stand partagé dans l'espace partenaires",
      "4 pass participants",
    ],
  },
  {
    id: "tier-gold",
    name: "Gold",
    price: "1 000 000 FCFA",
    subtitle: "Présence forte sur scène et auprès des talents",
    perks: [
      "Tout le pack Silver",
      "Stand dédié dans l'espace partenaires",
      "Prise de parole courte en plénière (5 min)",
      "Accès aux CV des participants (recrutement)",
      "8 pass participants dont 2 VIP",
    ],
  },
  {
    id: "tier-platinum",
    name: "Platinum · Partenaire Principal",
    price: "2 000 000 FCFA",
    subtitle: "Association premium de votre marque à GDG Lomé",
    perks: [
      "Tout le pack Gold",
      "Logo principal « Partenaire Principal » sur tous les supports",
      "Keynote ou atelier sponsorisé dans le programme",
      "Stand premium à l'entrée de l'événement",
      "15 pass participants dont 5 VIP",
    ],
  },
] as const;

export function isLegacyPlaceholderSponsorDeckUrl(url?: string | null): boolean {
  const clean = (url ?? "").trim();
  return clean !== "" && clean.includes("1GDGLomeDossierSponsoring2027");
}

export function resolveSponsorDeckUrl(url?: string | null): string {
  if (url == null) return DEFAULT_SPONSOR_DECK_URL;
  const clean = url.trim();
  if (isLegacyPlaceholderSponsorDeckUrl(clean)) {
    return DEFAULT_SPONSOR_DECK_URL;
  }
  return clean;
}

export function isLegacyIndicativeSponsorTiers(tiers?: SponsorTier[] | null): boolean {
  if (!Array.isArray(tiers) || tiers.length !== LEGACY_INDICATIVE_SPONSOR_TIERS.length) {
    return false;
  }
  return LEGACY_INDICATIVE_SPONSOR_TIERS.every((expected, index) => {
    const actual = tiers[index];
    if (!actual) return false;
    return (
      actual.id === expected.id &&
      actual.name === expected.name &&
      actual.price === expected.price &&
      actual.subtitle === expected.subtitle &&
      Array.isArray(actual.perks) &&
      actual.perks.length === expected.perks.length &&
      actual.perks.every((perk, i) => perk === expected.perks[i])
    );
  });
}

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

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  whatsappCommunityUrl: DEFAULT_WHATSAPP_COMMUNITY_URL,
  sponsorDeckUrl: DEFAULT_SPONSOR_DECK_URL,
  sponsorDeckEnabled: true,
  sponsorTiers: DEFAULT_SPONSOR_TIERS,
  calls: DEFAULT_CALL_CONFIGS,
  registrationUrl: "https://gdg.community.dev/gdg-lome/",
  registrationLabel: "S'inscrire maintenant",
  registrationActive: true,
  registrationClosedLabel: "Inscriptions bientôt ouvertes",
  homeCtas: [
    {
      id: "hero_primary",
      slot: "Hero · Bouton principal",
      label: "S'inscrire maintenant",
      url: "https://gdg.community.dev/gdg-lome/",
      enabled: true,
      openInNewTab: true,
    },
    {
      id: "hero_secondary",
      slot: "Hero · Bouton secondaire",
      label: "Explorer l'agenda 2027",
      url: "/agenda",
      enabled: true,
      openInNewTab: false,
    },
    {
      id: "hero_tertiary",
      slot: "Hero · Lien édition",
      label: "Découvrir l'édition 2026",
      url: "/archives/2026",
      enabled: true,
      openInNewTab: false,
    },
    {
      id: "banner_primary",
      slot: "Bannière bas · Bouton principal",
      label: "Rejoindre sur WhatsApp",
      url: "https://wa.me/22899181626?text=Bonjour%20GDG%20Lom%C3%A9%2C%20je%20souhaite%20rejoindre%20la%20communaut%C3%A9%20pour%20la%20saison%202027.",
      enabled: true,
      openInNewTab: true,
    },
    {
      id: "banner_secondary",
      slot: "Bannière bas · Bouton secondaire",
      label: "Boutique Goodies",
      url: "/boutique",
      enabled: true,
      openInNewTab: false,
    },
  ],
};

export const BEVY_PARTNERS = [
  { name: "Agence Togo Digital", logo: "/images/partners/agence-togo-digital.webp" },
  { name: "Ecobank", logo: "/images/partners/ecobank.webp" },
  { name: "GIZ", logo: "/images/partners/giz.webp" },
  { name: "Gozem", logo: "/images/partners/gozem.webp" },
  { name: "NunyaLab", logo: "/images/partners/nunyalab.webp" },
  { name: "Women Techmakers Lomé", logo: "/images/partners/wtm-lome.webp" },
  { name: "Digital Inspiration", logo: "/images/partners/digital-inspiration.webp" },
  { name: "La Poste Togo", logo: "/images/partners/la-poste-togo.webp" },
  { name: "Togo Community Day", logo: "/images/partners/tcd.webp" },
  { name: "Gouvernement du Québec", logo: "/images/partners/quebec.webp" },
  { name: "Pandore", logo: "/images/partners/pandore.webp" },
  { name: "Codoft", logo: "/images/partners/codoft.webp" },
  { name: "Sika Digital", logo: "/images/partners/sika-digital.webp" },
];

export const SEED_EVENTS: EventItem[] = [
  {
    id: "evt-build-with-ai-2027",
    registrationMode: "internal",
    slug: "build-with-ai-lome-2027",
    title: "Build with AI Lomé 2027",
    subtitle: "Ateliers pratiques Gemini, Gemma & agents IA en production",
    category: "Build with AI",
    date: "2027-01-23",
    startTime: "09:00",
    endTime: "15:00",
    venue: "Institut Français du Togo, Lomé",
    address: "Avenue du 24 Janvier, Lomé",
    format: "Atelier pratique",
    description:
      "Une journée dédiée aux développeurs, data scientists et builders togolais pour passer du prototype à l'application IA fiable avec Gemini, Gemma et Google AI Studio. Apportez votre ordinateur portable pour coder en direct.",
    themes: ["Gemini", "IA Générative", "Cloud", "Hands-on"],
    capacity: 150,
    registered: 94,
    image: "/images/posters/build-with-ai-2027.svg",
    featured: true,
    status: "upcoming",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    registrationLabel: "S'inscrire sur Bevy",
    registrationActive: true,
    priceLabel: "Entrée gratuite",
    whatsappMessage:
      "Bonjour GDG Lomé, je souhaite m'inscrire à Build with AI Lomé 2027 (23 janvier 2027). Nom : ",
    program: [
      { time: "09:00", title: "Accueil, café et installation des environnements" },
      { time: "09:45", title: "Keynote : L'écosystème Gemini & modèles ouverts Gemma" },
      { time: "10:45", title: "Codelab 1 : Construire un assistant RAG fiable" },
      { time: "12:30", title: "Pause networking" },
      { time: "13:30", title: "Codelab 2 : Déployer un agent IA sur Cloud Run" },
      { time: "14:45", title: "Démos rapides & clôture" },
    ],
  },
  {
    id: "evt-flutter-firebase-feb-2027",
    slug: "meetup-flutter-firebase-fevrier-2027",
    title: "Meetup Flutter & Firebase Offline-First",
    subtitle: "Concevoir des apps mobiles résilientes pour le terrain ouest-africain",
    category: "Meetup",
    date: "2027-02-13",
    startTime: "14:30",
    endTime: "18:00",
    venue: "Blue Zone (ex-Canal Olympia Mide), Lomé",
    address: "Cacavéli, Lomé",
    format: "Présentiel",
    description:
      "Retour d'expérience concret sur l'architecture Flutter + Firebase en contexte de connectivité intermittente : synchronisation locale, cache optimiste, performances Android et déploiement Play Store.",
    themes: ["Flutter", "Firebase", "Android", "Mobile"],
    capacity: 100,
    registered: 61,
    image: "/images/posters/meetup-flutter-firebase-2027.svg",
    featured: true,
    status: "upcoming",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    registrationLabel: "Réserver ma place",
    registrationActive: true,
    priceLabel: "Entrée gratuite",
    whatsappMessage:
      "Bonjour GDG Lomé, je souhaite réserver ma place pour le Meetup Flutter & Firebase du 13 février 2027. Nom : ",
    program: [
      { time: "14:30", title: "Accueil des participants" },
      { time: "15:00", title: "Talk : Architecture offline-first avec Flutter & Firestore" },
      { time: "16:00", title: "Live coding : Mises à jour In-App & gestion d'état" },
      { time: "17:00", title: "Q&A et networking communautaire" },
    ],
  },
  {
    id: "evt-cloud-study-jam-mar-2027",
    registrationMode: "internal",
    slug: "cloud-study-jam-lome-mars-2027",
    title: "Google Cloud Study Jam · Architecture & Kubernetes",
    subtitle: "Parcours guidé vers les badges de compétences Google Cloud",
    category: "Cloud Study Jam",
    date: "2027-03-20",
    startTime: "09:00",
    endTime: "14:00",
    venue: "UniPod, Université de Lomé",
    address: "Campus Universitaire de Lomé",
    format: "Workshop",
    description:
      "Session collective sur Google Cloud Skills Boost : conteneurs, Cloud Run, sécurité IAM et déploiement continu. Les participants complétant le parcours reçoivent leur badge officiel et des goodies GDG Lomé.",
    themes: ["Google Cloud", "DevOps", "Kubernetes", "Sécurité"],
    capacity: 120,
    registered: 48,
    image: "/images/posters/cloud-study-jam-2027.svg",
    featured: true,
    status: "upcoming",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    registrationLabel: "S'inscrire au Study Jam",
    registrationActive: true,
    priceLabel: "Entrée gratuite",
    whatsappMessage:
      "Bonjour GDG Lomé, je souhaite participer au Cloud Study Jam du 20 mars 2027. Nom : ",
  },
  {
    id: "evt-wtm-iwd-2027",
    slug: "women-techmakers-iwd-lome-2027",
    title: "International Women's Day · WTM Lomé",
    subtitle: "Redéfinir le leadership tech au Togo : talks, mentorat et ateliers",
    category: "Meetup",
    date: "2027-04-10",
    startTime: "09:30",
    endTime: "16:00",
    venue: "Hôtel SARAKAWA, Lomé",
    address: "Boulevard du Mono, Lomé",
    format: "Présentiel",
    description:
      "Célébration annuelle Women Techmakers en partenariat avec GDG Lomé : panels de femmes ingénieures, ateliers carrière & produit, mentorat 1-à-1 et mise en réseau.",
    themes: ["WTM", "Leadership", "Produit", "Carrière"],
    capacity: 200,
    registered: 82,
    image: "/images/posters/iwd-wtm-2027.svg",
    featured: false,
    status: "upcoming",
    registrationUrl: "https://gdg.community.dev/gdg-lome/",
    registrationLabel: "S'inscrire",
    registrationActive: true,
    priceLabel: "Entrée gratuite",
    whatsappMessage:
      "Bonjour GDG Lomé, je souhaite m'inscrire à IWD Women Techmakers Lomé (10 avril 2027). Nom : ",
  },
  {
    id: "evt-hackathon-agritech-2027",
    slug: "hackathon-civic-agritech-lome-2027",
    title: "Hackathon GDG Lomé · Solutions locales & IA",
    subtitle: "48 heures pour prototyper des outils utiles aux PME et producteurs togolais",
    category: "Hackathon",
    date: "2027-05-15",
    endDate: "2027-05-16",
    startTime: "08:30",
    endTime: "18:00",
    venue: "Blue Zone (ex-Canal Olympia Mide), Lomé",
    address: "Cacavéli, Lomé",
    format: "Présentiel",
    description:
      "En équipes pluridisciplinaires (dev, design, produit, métier), construisez un prototype fonctionnel en 48h autour de l'Agritech, l'EdTech ou la FinTech locale, accompagné par les mentors GDG Lomé.",
    themes: ["Hackathon", "Agritech", "IA", "Produit"],
    capacity: 120,
    registered: 35,
    image: "/images/posters/hackathon-gdg-2027.svg",
    featured: false,
    status: "upcoming",
    registrationActive: false,
    priceLabel: "Entrée gratuite",
    whatsappMessage:
      "Bonjour GDG Lomé, je souhaite inscrire mon équipe au Hackathon de mai 2027. Nom : ",
  },
  {
    id: "evt-devfest-2026-j2",
    slug: "devfest-lome-2026-jour-2",
    title: "DevFest Lomé 2026 · Jour 2 (Hôtel SARAKAWA)",
    subtitle: "Tech rurale, Agritech, panels d'experts & chill-out networking",
    category: "DevFest",
    date: "2026-12-13",
    startTime: "15:00",
    endTime: "20:00",
    venue: "Hôtel SARAKAWA, Lomé",
    address: "Boulevard du Mono, Lomé",
    format: "Présentiel",
    description:
      "Deuxième journée du DevFest Lomé 2026 dédiée à la tech rurale, aux fireside chats Agritech et au networking communautaire. Entrée gratuite (tickets de restauration disponibles sur place).",
    themes: ["DevFest", "Agritech", "IA", "Networking"],
    capacity: 350,
    registered: 340,
    image: "/images/posters/devfest-lome-2026-poster.webp",
    featured: false,
    status: "past",
    priceLabel: "Entrée gratuite · Tickets resto sur place",
    recapTags: ["Photos", "Programme", "Intervenants"],
    program: [
      { time: "15:00", title: "Accueil des participants" },
      { time: "16:00", title: "Keynote : Tech rurale & impact terrain" },
      { time: "16:30", title: "Fireside chat : Agritech & données agricoles" },
      { time: "17:00", title: "Panel d'experts : Bâtir pour l'échelle locale" },
      { time: "18:00", title: "Fireside chat tech & retours d'expérience" },
      { time: "18:30", title: "Clôture, chill-out & networking" },
    ],
  },
  {
    id: "evt-devfest-2026-j1",
    slug: "devfest-lome-2026-jour-1",
    title: "DevFest Lomé 2026 · Jour 1 (Blue Zone)",
    subtitle: "Bâtir l'avenir de l'Agritech grâce à la Tech",
    category: "DevFest",
    date: "2026-12-12",
    startTime: "08:30",
    endTime: "16:30",
    venue: "Blue Zone (ex-Canal Olympia Mide), Lomé",
    address: "Cacavéli, Lomé",
    format: "Présentiel",
    description:
      "La grande journée technique du DevFest Lomé 2026 : keynotes, conférences IA, Cloud, Firebase, Rust, ateliers pratiques et démonstrations produits réunissant la communauté tech de Lomé et de la sous-région.",
    themes: ["DevFest", "IA", "Cloud", "Firebase", "Web"],
    capacity: 500,
    registered: 485,
    image: "/images/posters/devfest-lome-2026-poster.webp",
    featured: false,
    status: "past",
    priceLabel: "100 F CFA",
    recapTags: ["Photos", "Programme", "14 Intervenants"],
  },
  {
    id: "evt-webinaire-google-adk-2026",
    slug: "webinaire-agent-ia-google-adk-2026",
    title: "Webinaire : Créez votre premier agent IA avec Google ADK",
    subtitle: "Atelier en ligne GDG Lomé autour du Agent Development Kit de Google",
    category: "Build with AI",
    date: "2026-10-03",
    startTime: "16:00",
    endTime: "18:00",
    venue: "En ligne · GDG Lomé",
    format: "Webinaire",
    description:
      "Session pratique pour découvrir Google Agent Development Kit (ADK), structurer des outils intelligents et déployer un premier agent IA fonctionnel.",
    themes: ["Google ADK", "Agents IA", "Gemini", "Python"],
    capacity: 200,
    registered: 178,
    image: "/images/posters/webinaire-google-adk-2026-poster.webp",
    featured: false,
    status: "past",
    priceLabel: "Inscription gratuite",
    recapTags: ["Affiche officielle", "ADK", "Replay"],
  },
  {
    id: "evt-firebase-avance-2026",
    slug: "firebase-avance-architecture-serverless-2026",
    title: "Firebase Avancé : Architecture, Performance & Serverless",
    subtitle: "Bonnes pratiques Firestore, Cloud Functions et sécurité en production",
    category: "Workshop",
    date: "2026-09-12",
    startTime: "14:00",
    endTime: "17:30",
    venue: "Lomé · GDG Lomé",
    format: "Présentiel",
    description:
      "Deep-dive technique sur Firebase en production : modélisation Firestore, règles de sécurité, optimisation des coûts et backend serverless.",
    themes: ["Firebase", "Serverless", "Cloud Functions", "Performance"],
    capacity: 140,
    registered: 132,
    image: "/images/posters/firebase-avance-2026-poster.webp",
    featured: false,
    status: "past",
    priceLabel: "Inscription gratuite",
    recapTags: ["Affiche officielle", "Firebase", "Serverless"],
  },
  {
    id: "evt-io-extended-2026",
    slug: "google-io-extended-lome-2026",
    title: "Google I/O Extended Lomé 2026",
    subtitle: "Retour sur les annonces Google I/O : Gemini, Android, Flutter & Web",
    category: "Meetup",
    date: "2026-07-18",
    startTime: "09:00",
    endTime: "15:30",
    venue: "Lomé, Togo",
    format: "Présentiel",
    description:
      "Décryptage local des grandes annonces Google I/O 2026 avec démonstrations en direct, sessions pratiques IA et échanges communautaires.",
    themes: ["Google I/O", "Gemini", "Android", "Flutter"],
    capacity: 250,
    registered: 230,
    image: "/images/posters/build-with-ai-io-extended-2026-poster.webp",
    featured: false,
    status: "past",
    recapTags: ["Photos", "Démos", "Communauté"],
  },
  {
    id: "evt-devfest-2023",
    slug: "devfest-lome-2023",
    title: "DevFest Lomé 2023",
    subtitle: "21 intervenants, 10 partenaires et toute la communauté développeurs du Togo",
    category: "DevFest",
    date: "2023-11-25",
    startTime: "08:30",
    endTime: "17:30",
    venue: "Lomé, Togo",
    format: "Présentiel",
    description:
      "Édition majeure ayant rassemblé développeurs, designers, GDEs et partenaires autour du Cloud, Flutter, Cybersécurité, Data Science et Web moderne.",
    themes: ["DevFest", "Flutter", "Cloud", "Cybersécurité", "Data"],
    capacity: 400,
    registered: 400,
    image: "/images/archives-2023/swags/single-shirt.webp",
    featured: false,
    status: "past",
    recapTags: ["Archives", "21 Intervenants", "10 Partenaires"],
  },
];

export const SEED_ARCHIVES: ArchiveEdition[] = [
  {
    year: 2026,
    title: "DevFest Lomé 2026",
    theme: "Bâtir l'avenir de l'Agritech grâce à la Tech",
    dates: "12 & 13 décembre 2026",
    venues: [
      "Jour 1 : Blue Zone (ex-Canal Olympia Mide), Lomé",
      "Jour 2 : Hôtel SARAKAWA, Lomé",
    ],
    summary:
      "Deux journées exceptionnelles combinant conférences techniques de haut niveau (IA agentique, Rust, Cloud offline-first, Firebase, Agritech) à la Blue Zone et rencontres stratégiques, fireside chats et networking à l'Hôtel SARAKAWA.",
    attendees: "500+",
    sessionsCount: 16,
    speakersCount: 14,
    coverImage: "/images/gallery/devfest-2026-01.webp",
    highlights: [
      "Thématique centrale : IA, Cloud et Mobile au service de l'Agritech ouest-africaine",
      "14 intervenants venus du Togo, du Bénin, du Ghana et du Cameroun",
      "Jour 1 technique à la Blue Zone et Jour 2 entrée gratuite à l'Hôtel SARAKAWA",
      "Codelabs pratiques, démos produits, challenge communautaire et remise de goodies",
    ],
    days: [
      {
        label: "Jour 1 · Conférences & Codelabs",
        date: "Samedi 12 décembre 2026",
        venue: "Blue Zone (ex-Canal Olympia Mide), Lomé",
        hours: "08h30 – 16h30",
        slots: [
          { time: "08:30", title: "Accueil, check-in badges & petit-déjeuner" },
          { time: "09:15", title: "Mot de bienvenue GDG Lomé & Keynote d'ouverture" },
          { time: "10:00", title: "Agentic AI Security : sécuriser les agents IA en production", speaker: "Claude Ndanda", track: "IA & Sécurité" },
          { time: "10:50", title: "Concevoir pour le terrain : offline-first & observabilité en zone rurale", speaker: "Osée QUENUM", track: "Cloud" },
          { time: "11:40", title: "Rust au service de l'Agritech : API performante avec Axum", speaker: "Sylvain TIASSOU", track: "Web & Backend" },
          { time: "12:30", title: "Pause déjeuner & visites stands" },
          { time: "13:45", title: "Firebase en zone blanche : livrer une app agritech synchronisée", speaker: "Caleb MINTOUMBA", track: "Codelab" },
          { time: "14:45", title: "Du RAG à l'agent IA : assistants fiables pour l'Agritech", speaker: "Kokou Armand Light DJOSSOU", track: "IA" },
          { time: "15:40", title: "Pitchs produits, remise de lots & photo de famille" },
        ],
      },
      {
        label: "Jour 2 · Fireside Chats & Networking",
        date: "Dimanche 13 décembre 2026",
        venue: "Hôtel SARAKAWA, Lomé",
        hours: "15h00 – 20h00",
        note: "Entrée gratuite · Tickets de restauration en vente sur place",
        slots: [
          { time: "15:00", title: "Accueil des participants" },
          { time: "16:00", title: "Keynote : Tech rurale et souveraineté numérique" },
          { time: "16:30", title: "Fireside chat : Agritech & systèmes d'aide à la décision" },
          { time: "17:00", title: "Panel : De développeur à fondateur tech en Afrique de l'Ouest" },
          { time: "18:00", title: "Fireside chat tech & retours de la communauté" },
          { time: "18:30", title: "Clôture officielle, chill-out & networking jusqu'à 20h00" },
        ],
      },
    ],
    speakers: [
      { name: "Sylvain TIASSOU", role: "Développeur Fullstack", topic: "Rust au service de l'Agritech : construire une API fiable et performante avec Axum", category: "Web", format: "Présentation technique" },
      { name: "C. A. Malthus AMETEPE", role: "Développeur Full Stack · ASIN Bénin", topic: "De l'idée au produit : intégrer l'IA dans les applications web modernes", category: "IA / ML", format: "Présentation technique" },
      { name: "Frederick SALLAH", role: "Consultant & Integration Architect", topic: "Architecture Logicielle Cloud", category: "Cloud", format: "Démo produit" },
      { name: "Nora OGOUCHINA", role: "Ingénieure IA · Data Analyst & Web Developer", topic: "Du code à l'intelligence : quand le Machine Learning prend vie dans le web", category: "IA / ML", format: "Panel" },
      { name: "Claude Ndanda", role: "Solutions & Security Team Lead · Zen Africa", topic: "Agentic AI Security : votre IA répond-elle aussi aux hackers ?", category: "IA & Sécurité", format: "Présentation technique" },
      { name: "Konakan Gilbert BANANKO", role: "Enseignant NSI & Entrepreneur · GilBakDigital", topic: "Dans les coulisses de l'EdTech intelligente et des tuteurs IA", category: "IA / EdTech", format: "Présentation technique" },
      { name: "Osée QUENUM", role: "Architecte Cloud Senior & DevSecOps", topic: "Concevoir pour le terrain : offline-first et observabilité en zone rurale", category: "Cloud", format: "Présentation technique" },
      { name: "Bassim-Swé Hugues BAMASSI", role: "Business Analyst Semoa Togo · CEO OrgaAfrica", topic: "From Developer to Founder Mindset : construire une entreprise Tech", category: "Produit", format: "Workshop" },
      { name: "Steve Yonkeu", role: "DevOps Engineer", topic: "Vous pouvez faire mieux avec votre architecture", category: "Cloud", format: "Présentation technique" },
      { name: "Caleb MINTOUMBA", role: "Developer Advocate", topic: "Firebase en zone blanche : livrer une app agritech synchronisée et sécurisée", category: "Firebase", format: "Codelab" },
      { name: "Jediel Victorin SAMEY", role: "Country Lead · fata Togo", topic: "Product Life Cycle : de l'idée à la maturité de votre solution", category: "Produit", format: "Démo produit" },
      { name: "Emmanuel Houndjinou", role: "Agro-Informatics Economist", topic: "De la donnée agricole à la décision pour la performance des exploitations", category: "Agritech", format: "Présentation technique" },
      { name: "Kokou Armand Light DJOSSOU", role: "AI & Machine Learning Engineer", topic: "Du RAG à l'agent IA : construire des assistants fiables pour l'Agritech", category: "IA / ML", format: "Présentation technique" },
      { name: "Komivi KOLODJA", role: "Data & Financial Modeling Analyst", topic: "Mieux prêter aux agriculteurs grâce à l'IA et aux données climatiques", category: "IA / FinTech", format: "Présentation technique" },
    ],
    gallery: [
      { src: "/images/gallery/devfest-2026-01.webp", caption: "Salle principale · DevFest Lomé 2026 Jour 1" },
      { src: "/images/gallery/devfest-2026-j2-01.webp", caption: "Jour 2 · Hôtel SARAKAWA" },
      { src: "/images/gallery/devfest-2026-j2-02.webp", caption: "Panels & échanges · Jour 2" },
      { src: "/images/gallery/devfest-2026-j2-03.webp", caption: "Networking communautaire · Sarakawa" },
      { src: "/images/gallery/devfest-2026-02.webp", caption: "Sessions techniques à la Blue Zone" },
      { src: "/images/gallery/devfest-2026-05.webp", caption: "Codelabs et ateliers pratiques" },
      { src: "/images/gallery/devfest-2026-08.webp", caption: "Ambiance dans l'auditorium" },
      { src: "/images/gallery/lieu-hotel-sarakawa.webp", caption: "Hôtel SARAKAWA · Lieu du Jour 2" },
    ],
    sponsors: [
      { name: "Agence Togo Digital", logo: "/images/partners/agence-togo-digital.webp" },
      { name: "Ecobank", logo: "/images/partners/ecobank.webp" },
      { name: "GIZ", logo: "/images/partners/giz.webp" },
      { name: "NunyaLab", logo: "/images/partners/nunyalab.webp" },
      { name: "Digital Inspiration", logo: "/images/partners/digital-inspiration.webp" },
    ],
  },
  {
    year: 2023,
    title: "DevFest Lomé 2023",
    theme: "Cloud, Mobile, Cybersécurité & Innovation locale",
    dates: "Novembre 2023",
    venues: ["Lomé, Togo"],
    summary:
      "L'édition 2023 a marqué une étape forte pour GDG Lomé avec 21 intervenants issus du Togo et de la sous-région, 10 partenaires institutionnels et privés, ainsi qu'une collection complète de goodies communautaires.",
    attendees: "400+",
    sessionsCount: 18,
    speakersCount: 21,
    coverImage: "/images/archives-2023/swags/single-shirt.webp",
    highlights: [
      "21 intervenants dont plusieurs Google Developer Experts (GDE)",
      "Pistes dédiées : Flutter, Cloud, Cybersécurité, Data Science, UX/UI & Produit",
      "10 partenaires engagés : Google, GIZ, Agence Togo Digital, Gozem, Semoa...",
      "Collection de goodies officiels DevFest 2023",
    ],
    days: [
      {
        label: "Journée unique · Conférences & Ateliers",
        date: "Novembre 2023",
        venue: "Lomé, Togo",
        hours: "08h30 – 17h30",
        slots: [
          { time: "08:30", title: "Accueil et enregistrement des participants" },
          { time: "09:30", title: "Keynote d'ouverture GDG Lomé & Agence Togo Digital" },
          { time: "10:30", title: "Tracks parallèles : Flutter, Cloud, Web & Sécurité" },
          { time: "13:00", title: "Déjeuner & networking partenaires" },
          { time: "14:30", title: "Codelabs, panels UX/Produit & Data Science" },
          { time: "17:00", title: "Clôture et photo de groupe" },
        ],
      },
    ],
    speakers: [
      { name: "AFANOU Amenouveve Seti", role: "Entrepreneur & Consultant en Ingénierie logicielle", photo: "/images/archives-2023/speakers/seti-afanou.webp" },
      { name: "ADIASSA Komlavi Ethiel", role: "Ingénieur Logiciel · Google Developer Expert", photo: "/images/archives-2023/speakers/ethiel-adiassa.webp" },
      { name: "Yovo Martino", role: "Google Developer Expert Flutter/Dart · Président TDEV", photo: "/images/archives-2023/speakers/martino-yovo.webp" },
      { name: "CDT Agbagla Romaric", role: "Directeur technique · Agence Togo Digital", photo: "/images/archives-2023/speakers/agbagla-romaric.webp" },
      { name: "KPEGBA Emefa A.", role: "Cheffe Composante Digitalisation des TPME & Innovation", photo: "/images/archives-2023/speakers/emefa-a-kpegba.webp" },
      { name: "ADZRA Eyram", role: "Global Tech Advisor", photo: "/images/archives-2023/speakers/eyram-adzra.webp" },
      { name: "Assigbe Chris", role: "Developer Relations Engineer", photo: "/images/archives-2023/speakers/christian-koffi-assigbe.webp" },
      { name: "Etou Koffi Deladem Moise", role: "IT Project Manager · Co-organizer GDG Lomé", photo: "/images/archives-2023/speakers/deladem-etou.webp" },
      { name: "Tohoungnan Micrette", role: "UX/UI Designer · Lead GDG Abomey-Calavi", photo: "/images/archives-2023/speakers/micrette-tohoungnan.webp" },
      { name: "Saboutey Efy", role: "Manager · Gombo Digital", photo: "/images/archives-2023/speakers/efy-saboutey.webp" },
      { name: "d'ALMEIDA Ayi Mawuena", role: "Consultant en Sécurité des SI", photo: "/images/archives-2023/speakers/tony-dalmeida.webp" },
      { name: "Agnigbagno Kodjo Boaz", role: "Penetration Tester · RedTeamer", photo: "/images/archives-2023/speakers/boaz-kodjo-boazak.webp" },
      { name: "Affognon Mawuli", role: "EdTech Manager · Kekeli Lab", photo: "/images/archives-2023/speakers/mawuli-affognon.webp" },
      { name: "BATADIWA Lajoie", role: "Développeur d'Applications", photo: "/images/archives-2023/speakers/la-joie.webp" },
      { name: "Jean Normil Monica", role: "Deputy Information Technology Officer", photo: "/images/archives-2023/speakers/monica-jean-normil.webp" },
      { name: "BAKO Sabrine", role: "Architecte", photo: "/images/archives-2023/speakers/sabrine-bako.webp" },
      { name: "Foli-Bebe Ousia Assiongbon", role: "Digital Fabrication Expert · Maker", photo: "/images/archives-2023/speakers/ousia-foli-bebe.webp" },
      { name: "CODJA Elisée J. Ouéffa", role: "Quality Assurance Engineer · Technical Writer", photo: "/images/archives-2023/speakers/codja.webp" },
      { name: "Kassime Ismael", role: "Founder nOvikash · CoFounder Nextep Créative", photo: "/images/archives-2023/speakers/ismael-kassime.webp" },
      { name: "Nadia ANWONE", role: "Chargée des affaires · NunyaLab", photo: "/images/archives-2023/speakers/nadia.webp" },
      { name: "Seble Mawussé Marcelin", role: "Consultant Data Scientist", photo: "/images/archives-2023/speakers/seble.webp" },
    ],
    gallery: [
      { src: "/images/archives-2023/swags/single-shirt.webp", caption: "T-shirt officiel DevFest Lomé 2023" },
      { src: "/images/archives-2023/swags/tish-3.webp", caption: "Collection textile communautaire" },
      { src: "/images/archives-2023/swags/tasse.webp", caption: "Mug GDG Lomé 2023" },
      { src: "/images/archives-2023/swags/bloc_note.webp", caption: "Carnet de notes DevFest" },
      { src: "/images/archives-2023/swags/sticker.webp", caption: "Planche de stickers GDG Lomé" },
    ],
    sponsors: [
      { name: "Google", logo: "/images/archives-2023/sponsors/google.webp" },
      { name: "Agence Togo Digital", logo: "/images/archives-2023/sponsors/atd.webp" },
      { name: "GIZ", logo: "/images/archives-2023/sponsors/giz.webp" },
      { name: "Délégation GIZ", logo: "/images/archives-2023/sponsors/delegation-giz.webp" },
      { name: "Gozem", logo: "/images/archives-2023/sponsors/gozem.webp" },
      { name: "Semoa", logo: "/images/archives-2023/sponsors/semoa.webp" },
      { name: "Digital Inspiration", logo: "/images/archives-2023/sponsors/digital_inspiration.webp" },
      { name: "Codoft", logo: "/images/archives-2023/sponsors/codoft.webp" },
      { name: "Pandore", logo: "/images/archives-2023/sponsors/pandore.webp" },
      { name: "Sika", logo: "/images/archives-2023/sponsors/sika.webp" },
    ],
  },
];

export const SEED_GOODIES: GoodieItem[] = [
  {
    id: "gd-tshirt-devfest",
    name: "T-shirt Officiel DevFest Lomé",
    category: "Textile",
    description:
      "Coton premium 100% respirant, sérigraphie officielle GDG Lomé / DevFest. Coupe unisexe confortable pour les conférences et meetups.",
    price: 5000,
    priceLabel: "5 000 F CFA",
    promoPrice: 4000,
    promoPriceLabel: "4 000 F CFA",
    onPromo: true,
    status: "Disponible",
    sizes: ["S", "M", "L", "XL", "XXL"],
    image: "/images/goodies/tshirt.webp",
    edition: "Collection 2026",
  },
  {
    id: "gd-gourde-gdg",
    name: "Gourde Isotherme GDG Lomé",
    category: "Accessoire",
    description:
      "Gourde en acier inoxydable double paroi (500 ml) gravée GDG Lomé. Garde vos boissons fraîches toute la journée de codelab.",
    price: 6500,
    priceLabel: "6 500 F CFA",
    status: "Disponible",
    image: "/images/goodies/gourde.webp",
    edition: "Collection 2026",
  },
  {
    id: "gd-casquette-devfest",
    name: "Casquette DevFest Lomé",
    category: "Textile",
    description:
      "Casquette structurée brodée aux couleurs de la communauté. Sangle arrière réglable, visière courbée.",
    price: 4000,
    priceLabel: "4 000 F CFA",
    status: "Précommande",
    sizes: ["Taille unique"],
    image: "/images/goodies/casquette.webp",
    edition: "Collection 2026",
  },
  {
    id: "gd-tasse-gdg",
    name: "Mug Céramique GDG Lomé",
    category: "Accessoire",
    description:
      "Mug en céramique blanche 330 ml avec marquage haute résistance aux couleurs Google / GDG Lomé. L'indispensable du bureau.",
    price: 3500,
    priceLabel: "3 500 F CFA",
    status: "Disponible",
    image: "/images/goodies/tasse.webp",
    edition: "Classique",
  },
  {
    id: "gd-bloc-note",
    name: "Carnet de notes DevFest",
    category: "Papeterie",
    description:
      "Carnet format A5 couverture rigide, pages pointillées idéales pour schémas d'architecture, wireframes et notes de conférences.",
    price: 2500,
    priceLabel: "2 500 F CFA",
    status: "Précommande",
    image: "/images/goodies/bloc-note.webp",
    edition: "Classique",
  },
  {
    id: "gd-stickers-pack",
    name: "Pack Stickers GDG Lomé & DevFest",
    category: "Papeterie",
    description:
      "Lot de 8 stickers vinyle découpés et résistants à l'eau pour personnaliser votre laptop : GDG Lomé, DevFest, Android, Cloud, Flutter.",
    price: 1000,
    priceLabel: "1 000 F CFA",
    status: "Épuisé",
    image: "/images/goodies/stickers.webp",
    edition: "Édition limitée",
  },
];

export const SEED_VOLUNTEERS: VolunteerItem[] = [
  {
    id: "vol-seti-afanou",
    eventIds: ["evt-build-with-ai-2027","evt-devfest-2026-j1","evt-devfest-2026-j2"],
    slug: "seti-afanou",
    name: "Seti AFANOU",
    role: "Organisateur Principal · GDG Lomé Lead",
    badge: "Responsable",
    photo: "/images/leads/seti-afanou.webp",
    cellule: "Organisation",
    roles: ["Organisateur", "Speaker / Mentor"],
    cellules: ["Organisation", "Contenu & Speakers"],
    editions: ["DevFest 2026", "DevFest 2023", "Build with AI"],
    bio: "Software engineering consultant spécialisé IA & Data, fondateur de Digital Inspiration. Plus de 12 ans d'expérience en Java, Android/Kotlin, Cloud et IA. Organisateur historique de GDG Lomé.",
    contribution:
      "Pilotage stratégique de GDG Lomé, coordination des relations avec Google Developer Groups Afrique Subsaharienne, validation du programme technique et accompagnement des intervenants et sponsors depuis plus d'une décennie.",
    missions: [
      "Direction éditoriale et vision annuelle de GDG Lomé",
      "Coordination des partenariats institutionnels et sponsors majeurs",
      "Mentorat des nouveaux co-organisateurs et intervenants locaux",
      "Animation des keynotes d'ouverture et sessions Cloud / IA",
    ],
    socials: {
      linkedin: "https://tg.linkedin.com/company/gdg-lome",
      x: "https://x.com/GDGLome",
    },
  },
  {
    id: "vol-chaminade-adjolou",
    eventIds: ["evt-build-with-ai-2027","evt-flutter-firebase-feb-2027","evt-devfest-2026-j1"],
    slug: "dondah-chaminade-adjolou",
    name: "Dondah Chaminade ADJOLOU",
    role: "Co-Lead GDG Lomé · Ingénieur Logiciel",
    badge: "Co-Lead",
    photo: "/images/leads/chaminade-adjolou.webp",
    cellule: "Technique & Web",
    roles: ["Co-Organisateur", "Lead Cellule"],
    cellules: ["Technique & Dev", "Organisation"],
    editions: ["DevFest 2026", "Build with AI", "Cloud Study Jam"],
    bio: "Ingénieur Logiciel, Community Lead & Builder, Build Ambassador Togo et Co-Lead GDG Lomé. Passionné par les plateformes web modernes, le mobile et l'impact communautaire.",
    contribution:
      "Conception et déploiement des plateformes numériques de l'événement (site officiel DevFest, billetterie, portail communautaire), coordination technique de la scène et animation des liens avec l'écosystème builders de Lomé.",
    missions: [
      "Développement et maintenance de la plateforme web DevFest & GDG Lomé",
      "Mise en place des outils d'inscription, billetterie et check-in participants",
      "Coordination technique avec les équipes communication et logistique",
      "Animation d'ateliers pratiques Web, IA et déploiement continu",
    ],
    socials: {
      linkedin: "https://www.linkedin.com/in/chaminadeadjolou",
      github: "https://github.com/Donchaminade",
    },
  },
  {
    id: "vol-bienvenu-agbavon",
    eventIds: ["evt-flutter-firebase-feb-2027","evt-devfest-2026-j2"],
    slug: "bienvenu-kokou-agbavon",
    name: "Bienvenu Kokou AGBAVON",
    role: "Co-Organizer · Senior Mobile Developer",
    badge: "Co-Lead",
    photo: "/images/leads/bienvenu-agbavon.webp",
    cellule: "Organisation",
    roles: ["Co-Organisateur"],
    cellules: ["Organisation"],
    editions: ["DevFest 2026", "DevFest 2023"],
    bio: "Développeur Mobile Senior spécialisé Android, Kotlin et Flutter. Acteur engagé du partage technique au sein de la communauté GDG Lomé.",
    contribution:
      "Curation du track Mobile & Flutter, sélection des propositions de talks (CFP), accompagnement des speakers juniors et coordination opérationnelle des salles durant le DevFest.",
    missions: [
      "Évaluation et sélection des sujets mobiles (Android, Flutter, Firebase)",
      "Préparation technique des speakers avant passage sur scène",
      "Supervision du respect du timing et des codelabs pratiques",
    ],
    socials: {
      linkedin: "https://www.linkedin.com/in/bienvenu-agbavon",
    },
  },
  {
    id: "vol-julien-kolou",
    eventIds: ["evt-cloud-study-jam-mar-2027","evt-devfest-2026-j1"],
    slug: "julien-kolou",
    name: "Julien KOLOU",
    role: "Co-Organizer · Software Engineer & DevOps",
    badge: "Co-Lead",
    photo: "/images/leads/julien-kolou.webp",
    cellule: "Communication & Design",
    roles: ["Co-Organisateur", "Média & Photo"],
    cellules: ["Communication & Design"],
    editions: ["DevFest 2026", "DevFest 2023", "Cloud Study Jam"],
    bio: "Software Engineer, DevOps Consultant et Tech Content Creator. Contribue à rendre les sujets Cloud, DevOps et carrières tech accessibles au plus grand nombre au Togo.",
    contribution:
      "Stratégie de communication digitale, création de contenus vidéo et visuels pour les réseaux sociaux, couverture en direct des événements et animation des sessions DevOps & Cloud.",
    missions: [
      "Production des contenus de communication et annonces speakers",
      "Couverture live sur les réseaux sociaux pendant le DevFest",
      "Animation de sessions Cloud, DevOps et création de contenu tech",
    ],
    socials: {
      linkedin: "https://www.linkedin.com/in/julien-kolou-a81096224",
    },
  },
  {
    id: "vol-irene-amedji",
    eventIds: ["evt-wtm-iwd-2027","evt-devfest-2026-j2"],
    slug: "irene-amedji",
    name: "Irène AMEDJI",
    role: "Co-Organizer · IT Community & Project Manager",
    badge: "Co-Lead",
    photo: "/images/leads/irene-amedji.webp",
    cellule: "Partenariats",
    roles: ["Co-Organisateur"],
    cellules: ["Partenariats & Sponsors"],
    editions: ["DevFest 2026", "DevFest 2023"],
    bio: "Software Engineer, IT Community & Project Manager, MBA en Systèmes d'Information et Management. Passionnée par la gouvernance de projets tech et l'inclusion.",
    contribution:
      "Gestion de projet transversale du DevFest, coordination des sponsors et partenaires institutionnels, suivi du budget et expérience d'accueil des intervenants invités.",
    missions: [
      "Planification rétroplanning et coordination entre toutes les cellules",
      "Suivi des conventions partenaires, sponsors et prestataires",
      "Accueil et accompagnement des invités, panélistes et institutions",
    ],
    socials: {
      linkedin: "https://www.linkedin.com/in/ireneamedji",
    },
  },
  {
    id: "vol-exemple-logistique",
    eventIds: ["evt-devfest-2026-j1","evt-devfest-2026-j2"],
    slug: "exemple-cellule-logistique",
    name: "Profil exemple · Cellule Logistique",
    role: "Coordinateur terrain & matériel (fiche modèle modifiable)",
    badge: "Profil exemple",
    isExample: true,
    photo: "/images/gallery/devfest-2026-04.webp",
    cellule: "Logistique",
    roles: ["Bénévole", "Lead Cellule"],
    cellules: ["Logistique"],
    editions: ["DevFest 2026"],
    bio: "Fiche modèle illustrant le rôle d'un bénévole de la cellule Logistique. Remplacez ce profil depuis l'espace d'administration par les vrais membres de l'équipe logistique.",
    contribution:
      "Installation des salles, gestion de la signalétique, distribution des badges et packs goodies, coordination de la restauration et démontage en fin de journée.",
    missions: [
      "Mise en place des stands partenaires et de la signalétique sur site",
      "Gestion du stock de t-shirts, badges et goodies participants",
      "Support logistique continu aux équipes scène et restauration",
    ],
  },
  {
    id: "vol-exemple-accueil",
    eventIds: ["evt-build-with-ai-2027","evt-devfest-2026-j1"],
    slug: "exemple-cellule-accueil",
    name: "Profil exemple · Cellule Accueil & Protocole",
    role: "Hôte d'accueil & check-in (fiche modèle modifiable)",
    badge: "Profil exemple",
    isExample: true,
    photo: "/images/gallery/devfest-2026-03.webp",
    cellule: "Accueil & Protocole",
    roles: ["Bénévole"],
    cellules: ["Accueil & Check-in"],
    editions: ["DevFest 2026", "DevFest 2023"],
    bio: "Fiche modèle illustrant le rôle d'un bénévole Accueil & Protocole. Éditable ou supprimable directement depuis l'interface d'administration.",
    contribution:
      "Accueil chaleureux des 500+ participants dès 8h00, scan rapide des billets à l'entrée, orientation vers les différentes salles et accompagnement VIP des speakers.",
    missions: [
      "Check-in fluide des participants et remise des tours de cou",
      "Orientation vers les salles de conférences et codelabs",
      "Accompagnement des intervenants et invités officiels",
    ],
  },
  {
    id: "vol-exemple-media",
    eventIds: ["evt-devfest-2026-j1","evt-devfest-2026-j2"],
    slug: "exemple-cellule-photo-video",
    name: "Profil exemple · Cellule Photo & Vidéo",
    role: "Photographe & monteur communautaire (fiche modèle modifiable)",
    badge: "Profil exemple",
    isExample: true,
    photo: "/images/gallery/devfest-2026-06.webp",
    cellule: "Photo & Vidéo",
    roles: ["Bénévole", "Média & Photo"],
    cellules: ["Communication & Design"],
    editions: ["DevFest 2026"],
    bio: "Fiche modèle illustrant le rôle d'un bénévole Photo & Vidéo. Remplacez-le par les photographes et vidéastes qui immortalisent chaque édition.",
    contribution:
      "Captation des keynotes, portraits d'intervenants, interviews à chaud des participants et livraison rapide d'une sélection photo pour la galerie des archives.",
    missions: [
      "Couverture photo des conférences, ateliers et moments networking",
      "Captation de courtes interviews participants et speakers",
      "Tri et livraison de l'album officiel dans les 48h après l'événement",
    ],
  },
];

export const HOME_GALLERY = [
  { src: "/images/gallery/devfest-2026-01.webp", caption: "DevFest Lomé 2026 · Jour 1 à la Blue Zone" },
  { src: "/images/gallery/devfest-2026-j2-01.webp", caption: "DevFest Lomé 2026 · Jour 2 à l'Hôtel SARAKAWA" },
  { src: "/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026" },
  { src: "/images/gallery/devfest-2025-01.webp", caption: "DevFest Lomé 2025 · Communauté tech" },
  { src: "/images/gallery/devfest-2026-j2-02.webp", caption: "Fireside chats & panels · Sarakawa" },
  { src: "/images/gallery/io-extended-2026-02.webp", caption: "Sessions pratiques Google I/O Extended" },
  { src: "/images/gallery/devfest-2025-02.webp", caption: "Échanges & networking · DevFest 2025" },
  { src: "/images/gallery/devfest-2026-05.webp", caption: "Ateliers pratiques IA & Cloud" },
];
