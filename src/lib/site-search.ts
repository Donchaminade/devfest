import { isLostFoundReturned } from "./lost-found-privacy";
import { getGoodieSlug } from "./goodies";
import type {
  ArchiveEdition,
  EventItem,
  GoodieItem,
  LostFoundItem,
  SpeakerItem,
} from "./types";

export type SearchCategory =
  | "pages"
  | "events"
  | "speakers"
  | "goodies"
  | "archives"
  | "lostfound";

export interface SearchEntry {
  id: string;
  category: SearchCategory;
  title: string;
  subtitle?: string;
  href: string;
  /** Texte indexé (titre + champs secondaires). */
  haystack: string;
  /** Texte principal utilisé pour le classement (titre). */
  primary: string;
}

export interface SearchGroup {
  category: SearchCategory;
  label: string;
  color: string;
  items: SearchEntry[];
}

export const CATEGORY_META: Record<SearchCategory, { label: string; color: string }> = {
  pages: { label: "Pages du site", color: "#5F6368" },
  events: { label: "Événements & Agenda", color: "#4285F4" },
  speakers: { label: "Intervenants", color: "#EA4335" },
  goodies: { label: "Boutique", color: "#34A853" },
  archives: { label: "Archives", color: "#B06000" },
  lostfound: { label: "Objets perdus & trouvés", color: "#1A73E8" },
};

const CATEGORY_ORDER: SearchCategory[] = [
  "pages",
  "events",
  "speakers",
  "goodies",
  "archives",
  "lostfound",
];

/** Minuscules, sans accents, espaces normalisés. */
export function normalizeText(value: string | null | undefined): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

interface PageDef {
  href: string;
  title: string;
  subtitle: string;
  keywords: string;
  shop?: boolean;
}

const SITE_PAGES: PageDef[] = [
  { href: "/", title: "Accueil", subtitle: "Page d'accueil GDG Lomé", keywords: "home bienvenue communaute" },
  { href: "/agenda", title: "Agenda", subtitle: "Tous les événements GDG Lomé", keywords: "evenements calendrier programme" },
  { href: "/archives", title: "Archives", subtitle: "Éditions passées et DevFest précédents", keywords: "editions passees historique" },
  { href: "/galerie", title: "Galerie", subtitle: "Photos des événements", keywords: "photos images souvenirs" },
  { href: "/boutique", title: "Boutique", subtitle: "Goodies et merch officiels", keywords: "goodies shop merch t-shirt", shop: true },
  { href: "/benevoles", title: "Bénévoles", subtitle: "L'équipe bénévole GDG Lomé", keywords: "equipe volunteers team" },
  { href: "/objets-perdus", title: "Objets perdus", subtitle: "Objets perdus & trouvés lors des événements", keywords: "trouves lost found" },
  { href: "/nous-rejoindre", title: "Nous rejoindre", subtitle: "Appels à participation", keywords: "rejoindre call participation" },
  { href: "/a-propos", title: "À propos", subtitle: "À propos de GDG Lomé", keywords: "about mission presentation" },
  { href: "/impact", title: "Notre impact", subtitle: "Chiffres clés de GDG Lomé par édition : membres, événements, participants, speakers", keywords: "impact chiffres statistiques bilan communaute membres participants speakers benevoles evolution" },
  { href: "/partenariat", title: "Partenariat", subtitle: "Devenir partenaire ou sponsor", keywords: "sponsor sponsoring partenaire" },
  { href: "/call-for-speakers", title: "Call for Speakers", subtitle: "Proposer un talk ou un atelier", keywords: "intervenant talk conference" },
  { href: "/call-for-benevoles", title: "Call for Bénévoles", subtitle: "Rejoindre les cellules bénévoles", keywords: "volunteer benevolat" },
  { href: "/call-for-medias", title: "Call for Médias", subtitle: "Couvrir les événements GDG Lomé", keywords: "presse media" },
  { href: "/call-for-community-partners", title: "Call for Community Partners", subtitle: "Communautés et clubs partenaires", keywords: "communaute club" },
  { href: "/contact", title: "Contact", subtitle: "Écrire à l'équipe GDG Lomé : formulaire, email, WhatsApp et réseaux sociaux", keywords: "contact contacter message email whatsapp linkedin instagram reseaux sociaux ecrire" },
  { href: "/mentions-legales", title: "Mentions légales", subtitle: "Éditeur, hébergement et propriété intellectuelle", keywords: "legal mentions legales editeur hebergement" },
  { href: "/confidentialite", title: "Confidentialité & RGPD", subtitle: "Politique de confidentialité et protection des données", keywords: "rgpd confidentialite donnees personnelles privacy vie privee" },
];

export interface SearchSources {
  events: EventItem[];
  speakers: SpeakerItem[];
  archives: ArchiveEdition[];
  goodies: GoodieItem[];
  lostFound: LostFoundItem[];
  boutiqueEnabled: boolean;
}

function formatEventDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function entry(
  id: string,
  category: SearchCategory,
  title: string,
  href: string,
  subtitle: string | undefined,
  extra: (string | undefined | null)[] = []
): SearchEntry {
  return {
    id,
    category,
    title,
    subtitle,
    href,
    primary: normalizeText(title),
    haystack: normalizeText([title, subtitle, ...extra].filter(Boolean).join(" ")),
  };
}

/** Construit l'index unifié de tout le contenu public. */
export function buildSearchIndex(src: SearchSources): SearchEntry[] {
  const out: SearchEntry[] = [];

  for (const p of SITE_PAGES) {
    if (p.shop && !src.boutiqueEnabled) continue;
    out.push(entry("page:" + p.href, "pages", p.title, p.href, p.subtitle, [p.keywords]));
  }

  const eventById = new Map<string, EventItem>();
  for (const ev of src.events) {
    eventById.set(ev.id, ev);
    out.push(
      entry(
        "event:" + ev.id,
        "events",
        ev.title,
        "/agenda/" + ev.slug,
        [formatEventDate(ev.date), ev.venue].filter(Boolean).join(" · "),
        [ev.subtitle, ev.category, ev.description, ...(ev.themes || []), ev.venue, ev.address]
      )
    );
  }

  // Intervenants : speakers globaux + speakers inline des événements + archives.
  const seenSpeakers = new Set<string>();
  const pushSpeaker = (spk: SpeakerItem, href: string, context: string, key: string) => {
    const dedupe = normalizeText(spk.name) + "|" + href;
    if (!spk.name || seenSpeakers.has(dedupe)) return;
    seenSpeakers.add(dedupe);
    out.push(
      entry(
        "speaker:" + key,
        "speakers",
        spk.name,
        href,
        [spk.role, spk.company].filter(Boolean).join(" · ") || context,
        [spk.topic, spk.bio, spk.company, context]
      )
    );
  };

  let i = 0;
  for (const spk of src.speakers) {
    const ev = spk.eventId ? eventById.get(spk.eventId) : undefined;
    const href = ev ? "/agenda/" + ev.slug + "#intervenants" : "/agenda";
    pushSpeaker(spk, href, ev ? ev.title : "Agenda GDG Lomé", "g" + i++);
  }
  for (const ev of src.events) {
    for (const spk of ev.speakers || []) {
      pushSpeaker(spk, "/agenda/" + ev.slug + "#intervenants", ev.title, "e" + i++);
    }
  }
  for (const ed of src.archives) {
    for (const spk of ed.speakers || []) {
      pushSpeaker(spk, "/archives/" + ed.year + "#intervenants", ed.title, "a" + i++);
    }
  }

  if (src.boutiqueEnabled) {
    for (const g of src.goodies) {
      out.push(
        entry(
          "goodie:" + g.id,
          "goodies",
          g.name,
          "/boutique/" + getGoodieSlug(g),
          [g.category, g.onPromo && g.promoPriceLabel ? g.promoPriceLabel : g.priceLabel]
            .filter(Boolean)
            .join(" · "),
          [g.description, g.category, g.edition, "boutique goodies merch"]
        )
      );
    }
  }

  for (const ed of src.archives) {
    out.push(
      entry(
        "archive:" + ed.year,
        "archives",
        ed.title,
        "/archives/" + ed.year,
        [String(ed.year), ed.theme].filter(Boolean).join(" · "),
        [ed.summary, ed.dates, ...(ed.venues || []), ...(ed.highlights || []), String(ed.year)]
      )
    );
  }

  for (const lf of src.lostFound) {
    // Objets restitués : exclus de la recherche publique (détails et photos masqués).
    if (isLostFoundReturned(lf.status)) continue;
    out.push(
      entry(
        "lostfound:" + lf.id,
        "lostfound",
        lf.itemTitle,
        "/objets-perdus/" + lf.id,
        [lf.type === "found" ? "Trouvé" : "Perdu", lf.eventTitle].filter(Boolean).join(" · "),
        [lf.description, lf.locationHint, lf.eventTitle]
      )
    );
  }

  return out;
}

function startsWord(text: string, token: string): boolean {
  let i = text.indexOf(token);
  while (i !== -1) {
    if (i === 0 || !/[a-z0-9]/.test(text[i - 1])) return true;
    i = text.indexOf(token, i + 1);
  }
  return false;
}

function scoreEntry(e: SearchEntry, tokens: string[], full: string): number {
  for (const t of tokens) {
    // Les mots très courts (ex. « AI ») ne doivent correspondre qu'à un début de mot,
    // sinon « ai » remonterait « détails », « jamais », etc.
    const found = t.length <= 2 ? startsWord(e.haystack, t) : e.haystack.includes(t);
    if (!found) return -1;
  }
  let score = 0;
  if (e.primary === full) score += 100;
  else if (e.primary.startsWith(full)) score += 60;
  else if (e.primary.includes(full)) score += 40;
  for (const t of tokens) {
    // Début de mot dans le titre
    if (new RegExp("(^| )" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(e.primary)) score += 10;
  }
  if (e.category === "pages") score += 5;
  return score;
}

/**
 * Recherche instantanée côté client. Renvoie les résultats groupés par catégorie,
 * les catégories étant ordonnées selon le meilleur score de leurs résultats.
 */
export function searchIndex(index: SearchEntry[], query: string, perGroup = 5): SearchGroup[] {
  const full = normalizeText(query);
  if (!full) return [];
  const tokens = full.split(" ").filter(Boolean);

  const scored = new Map<SearchCategory, { e: SearchEntry; s: number }[]>();
  for (const e of index) {
    const s = scoreEntry(e, tokens, full);
    if (s < 0) continue;
    const list = scored.get(e.category) || [];
    list.push({ e, s });
    scored.set(e.category, list);
  }

  const groups: (SearchGroup & { best: number })[] = [];
  for (const cat of CATEGORY_ORDER) {
    const list = scored.get(cat);
    if (!list || list.length === 0) continue;
    list.sort((a, b) => b.s - a.s || a.e.title.localeCompare(b.e.title, "fr"));
    groups.push({
      category: cat,
      label: CATEGORY_META[cat].label,
      color: CATEGORY_META[cat].color,
      items: list.slice(0, perGroup).map((x) => x.e),
      best: list[0].s,
    });
  }
  groups.sort((a, b) => b.best - a.best);
  return groups.map(({ best: _best, ...g }) => g);
}
