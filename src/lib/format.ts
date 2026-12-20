import type { EventCategory, VolunteerCellule } from "./types";

const MONTHS_FR = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

const MONTHS_SHORT_FR = [
  "JAN",
  "FÉV",
  "MAR",
  "AVR",
  "MAI",
  "JUN",
  "JUL",
  "AOÛ",
  "SEP",
  "OCT",
  "NOV",
  "DÉC",
];

const DAYS_FR = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

export function parseDateLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatMonthYear(iso: string): string {
  const dt = parseDateLocal(iso);
  return `${MONTHS_FR[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatShortDateParts(iso: string): {
  dayNum: string;
  monthShort: string;
  weekday: string;
  full: string;
} {
  const dt = parseDateLocal(iso);
  const d = String(dt.getDate()).padStart(2, "0");
  return {
    dayNum: d,
    monthShort: MONTHS_SHORT_FR[dt.getMonth()],
    weekday: DAYS_FR[dt.getDay()],
    full: `${DAYS_FR[dt.getDay()]} ${dt.getDate()} ${MONTHS_FR[dt.getMonth()].toLowerCase()} ${dt.getFullYear()}`,
  };
}

export function categoryColor(cat: EventCategory): {
  bar: string;
  pillBg: string;
  pillText: string;
} {
  switch (cat) {
    case "DevFest":
      return { bar: "#4285F4", pillBg: "#E8F0FE", pillText: "#1A56DB" };
    case "Build with AI":
      return { bar: "#EA4335", pillBg: "#FCE8E6", pillText: "#C5221F" };
    case "Cloud Study Jam":
      return { bar: "#34A853", pillBg: "#E6F4EA", pillText: "#137333" };
    case "Hackathon":
      return { bar: "#F9AB00", pillBg: "#FEF7E0", pillText: "#B06000" };
    case "Workshop":
      return { bar: "#34A853", pillBg: "#E6F4EA", pillText: "#137333" };
    default:
      return { bar: "#4285F4", pillBg: "#E8F0FE", pillText: "#1A56DB" };
  }
}

export function celluleColors(cellule: string): {
  bg: string;
  text: string;
} {
  switch (cellule) {
    case "Organisation":
      return { bg: "#E8F0FE", text: "#1A56DB" };
    case "Technique & Dev":
    case "Technique & Web":
      return { bg: "#E6F4EA", text: "#137333" };
    case "Communication & Design":
    case "Photo & Vidéo":
      return { bg: "#FCE8E6", text: "#C5221F" };
    case "Logistique":
    case "Contenu & Speakers":
      return { bg: "#FEF7E0", text: "#B06000" };
    case "Partenariats & Sponsors":
    case "Partenariats":
      return { bg: "#E8F0FE", text: "#1A56DB" };
    case "Accueil & Check-in":
    case "Accueil & Protocole":
      return { bg: "#E6F4EA", text: "#137333" };
    default:
      return { bg: "#FCE8E6", text: "#C5221F" };
  }
}
