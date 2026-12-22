export type EventCategory =
  | "DevFest"
  | "Build with AI"
  | "Cloud Study Jam"
  | "Meetup"
  | "Hackathon"
  | "Workshop";

export type EventStatus = "upcoming" | "past";
export type RegistrationMode = "external" | "internal";

export type CallType =
  | "partenariat"
  | "benevoles"
  | "speakers"
  | "medias"
  | "community-partners";

export interface CallConfig {
  type: CallType;
  title: string;
  subtitle: string;
  description: string;
  active: boolean;
  startsAt: string; // YYYY-MM-DDTHH:mm
  endsAt: string;   // YYYY-MM-DDTHH:mm
  closedNotice: string;
  accentColor: string;
}

export interface HomeCtaButton {
  id: string;
  slot: string;
  label: string;
  url: string;
  enabled: boolean;
  openInNewTab: boolean;
}

export type SponsorAccent = "blue" | "green" | "yellow" | "red";

export interface SponsorTier {
  id: string;
  name: string;
  price: string;
  subtitle: string;
  badge?: string;
  accent: SponsorAccent;
  highlighted?: boolean;
  perks: string[];
}

export interface SiteSettings {
  registrationUrl: string;
  registrationLabel: string;
  registrationActive: boolean;
  registrationClosedLabel: string;
  whatsappCommunityUrl?: string;
  sponsorDeckUrl?: string;
  sponsorDeckEnabled?: boolean;
  /** Boutique Goodies visible et ouverte aux commandes (true par défaut). */
  boutiqueEnabled?: boolean;
  sponsorTiers?: SponsorTier[];
  homeCtas?: HomeCtaButton[];
  calls?: CallConfig[];
}

export interface ProgramSlot {
  time: string;
  title: string;
  speaker?: string;
  track?: string;
}

export interface SpeakerItem {
  id?: string;
  eventId?: string;
  name: string;
  role: string;
  company?: string;
  topic?: string;
  timeSlot?: string;
  bio?: string;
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
  maxCapacity?: number | null;
  daysCount?: number;
  remainingSpots?: number | null;
  isFull?: boolean;
  waitlistCount?: number;
  registered?: number;
  image: string;
  featured?: boolean;
  status: EventStatus;
  registrationMode?: RegistrationMode;
  registrationUrl?: string;
  registrationLabel?: string;
  registrationActive?: boolean;
  whatsappMessage?: string;
  priceLabel?: string;
  recapTags?: string[];
  program?: ProgramSlot[];
  speakers?: SpeakerItem[];
}

export interface EventRegistrationPayload {
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  notes?: string;
}

export interface EventWaitlistPayload {
  fullName: string;
  email: string;
  phone?: string;
}

export interface CallApplicationPayload {
  callType: CallType;
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  roleOrTitle?: string;
  details: string;
  links?: string;
  linkedinUrl?: string;
  xUrl?: string;
  instagramUrl?: string;
  githubUrl?: string;
  extra?: Record<string, string>;
}

export type SponsorCategoryTier =
  | "Platine"
  | "Or"
  | "Argent"
  | "Startup"
  | "Partenaire Communautaire"
  | "Partenaire Média"
  | "Soutien Institutionnel";

export interface ArchiveSponsorItem {
  name: string;
  logo: string;
  tier?: string;
}

export interface SponsorItem {
  id: string;
  name: string;
  logoUrl: string;
  websiteUrl?: string;
  tier: SponsorCategoryTier;
  eventIds: string[];
  isGlobal?: boolean;
  active: boolean;
  displayOrder: number;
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
  sponsors: ArchiveSponsorItem[];
  swags?: { name: string; image: string }[];
  feedback?: { author: string; role?: string; quote: string }[];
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

export interface VolunteerSocials {
  linkedin?: string;
  x?: string;
  instagram?: string;
  github?: string;
}

export interface VolunteerItem {
  id: string;
  slug: string;
  name: string;
  role: string;
  badge: string;
  isCoreTeam?: boolean;
  memberType?: "core_team" | "volunteer";
  isExample?: boolean;
  photo: string;
  cellule: VolunteerCellule;
  roles?: string[];
  cellules?: string[];
  eventIds?: string[];
  editions: string[];
  bio: string;
  contribution: string;
  missions: string[];
  socials?: VolunteerSocials;
  linkedinUrl?: string;
  xUrl?: string;
  instagramUrl?: string;
  githubUrl?: string;
}

export interface VolunteerEventEntry {
  id: string;
  slug?: string;
  title: string;
  date?: string;
  year?: string;
  venue?: string;
  role?: string;
  cellule?: string;
  source?: "event" | "edition";
}

export interface VolunteerCertificateEntry {
  id: string;
  eventId: string;
  eventTitle: string;
  eventSlug?: string;
  eventDate?: string;
  recipientType: "volunteer" | "participant" | string;
  roleLabel?: string;
  verificationCode: string;
  issuedAt?: string;
  verifyUrl?: string;
  pdfUrl?: string;
}

export interface VolunteerProfileData extends VolunteerItem {
  totalEvents: number;
  events: VolunteerEventEntry[];
  certificates: VolunteerCertificateEntry[];
  totalCertificates?: number;
}

export interface GalleryPhotoItem {
  id: string;
  src: string;
  caption: string;
  edition: string;
}

export type LostFoundType = "lost" | "found";
export type LostFoundStatus = "open" | "resolved";

export interface LostFoundItem {
  id: number;
  type: LostFoundType;
  eventSlug?: string | null;
  eventTitle: string;
  personName?: string | null;
  itemTitle: string;
  description?: string | null;
  locationHint?: string | null;
  images: string[];
  status: LostFoundStatus;
  contactNote?: string | null;
  notifiedCount: number;
  createdAt: string;
  updatedAt?: string;
  /** Date à laquelle l'objet a été marqué restitué (si connue). */
  returnedAt?: string | null;
}

export interface PromoCodeValidationData {
  valid: boolean;
  redeemed?: boolean;
  id: string;
  code: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  discountFcfa: number;
  finalFcfa: number;
  maxUses: number | null;
  usedCount: number;
  remainingUses: number | null;
  expiresAt: string | null;
}
