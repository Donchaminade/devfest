export type EventCategory =
  | "DevFest"
  | "Build with AI"
  | "Cloud Study Jam"
  | "Meetup"
  | "Hackathon"
  | "Workshop";

export type EventStatus = "upcoming" | "past";

export interface HomeCtaButton {
  id: string;
  slot: string;
  label: string;
  url: string;
  enabled: boolean;
  openInNewTab: boolean;
}

export interface SiteSettings {
  registrationUrl: string;
  registrationLabel: string;
  registrationActive: boolean;
  registrationClosedLabel: string;
  homeCtas?: HomeCtaButton[];
}

export interface ProgramSlot {
  time: string;
  title: string;
  speaker?: string;
  track?: string;
}

export interface SpeakerItem {
  name: string;
  role: string;
  topic?: string;
  category?: string;
  format?: string;
  photo?: string;
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  endDate?: string;
  startTime: string;
  endTime: string;
  venue: string;
  address?: string;
  format: string;
  description: string;
  themes: string[];
  capacity?: number;
  registered?: number;
  image: string;
  featured?: boolean;
  status: EventStatus;
  registrationUrl?: string;
  registrationLabel?: string;
  registrationActive?: boolean;
  whatsappMessage?: string;
  priceLabel?: string;
  recapTags?: string[];
  program?: ProgramSlot[];
  speakers?: SpeakerItem[];
}

export interface SponsorItem {
  name: string;
  logo: string;
  tier?: string;
}

export interface ArchiveEdition {
  year: number;
  title: string;
  theme: string;
  dates: string;
  venues: string[];
  summary: string;
  attendees: string;
  sessionsCount: number;
  speakersCount: number;
  coverImage: string;
  highlights: string[];
  days: {
    label: string;
    date: string;
    venue: string;
    hours: string;
    note?: string;
    slots: ProgramSlot[];
  }[];
  speakers: SpeakerItem[];
  gallery: { src: string; caption: string }[];
  sponsors: SponsorItem[];
  swags?: { name: string; image: string }[];
}

export type GoodieStatus = "Disponible" | "Précommande" | "Épuisé";

export interface GoodieItem {
  id: string;
  name: string;
  category: "Textile" | "Accessoire" | "Papeterie";
  description: string;
  price: number | null;
  priceLabel: string;
  promoPrice?: number | null;
  promoPriceLabel?: string;
  onPromo?: boolean;
  status: GoodieStatus;
  sizes?: string[];
  image: string;
  edition?: string;
}

export type VolunteerCellule = string;
type LegacyVolunteerCellule =
  | "Organisation"
  | "Logistique"
  | "Communication & Design"
  | "Technique & Web"
  | "Accueil & Protocole"
  | "Partenariats"
  | "Photo & Vidéo";

export interface VolunteerItem {
  id: string;
  slug: string;
  name: string;
  role: string;
  badge: string;
  isExample?: boolean;
  photo: string;
  cellule: VolunteerCellule;
  roles?: string[];
  cellules?: string[];
  editions: string[];
  bio: string;
  contribution: string;
  missions: string[];
  socials?: {
    linkedin?: string;
    github?: string;
    x?: string;
  };
}

export interface GalleryPhotoItem {
  id: string;
  src: string;
  caption: string;
  edition: string;
}
