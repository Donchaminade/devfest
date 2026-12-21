import { getServerApiBase } from "./server-api";

export interface ContactInfo {
  contactEmail: string;
  whatsappUrl: string;
  contactPhone: string;
  contactLocation: string;
  linkedinUrl: string;
  xUrl: string;
  instagramUrl: string;
  gdgCommunityUrl: string;
  githubUrl: string;
}

/** Coordonnées GDG Lomé par défaut (utilisées si l'API est injoignable : le rendu serveur ne casse jamais). */
export const DEFAULT_CONTACT_INFO: ContactInfo = {
  contactEmail: "info@gdglome.org",
  whatsappUrl: "https://wa.me/22899181626",
  contactPhone: "+228 99 18 16 26",
  contactLocation: "Lomé, Togo",
  linkedinUrl: "https://tg.linkedin.com/company/gdg-lome",
  xUrl: "https://x.com/GDGLome",
  instagramUrl: "https://www.instagram.com/gdglome",
  gdgCommunityUrl: "https://gdg.community.dev/gdg-lome/",
  githubUrl: "",
};

export function normalizeContactInfo(d: Partial<Record<keyof ContactInfo, unknown>> | null | undefined): ContactInfo {
  const out = { ...DEFAULT_CONTACT_INFO };
  if (!d || typeof d !== "object") return out;
  (Object.keys(DEFAULT_CONTACT_INFO) as (keyof ContactInfo)[]).forEach((k) => {
    const v = d[k];
    // Une chaîne vide signifie « masqué volontairement depuis l'admin » ; seul un champ absent reprend la valeur par défaut.
    if (typeof v === "string") out[k] = v.trim();
  });
  return out;
}

/** Ajoute un message pré-rempli à un lien WhatsApp wa.me. */
export function withWhatsAppText(url: string, message: string): string {
  if (!url) return "";
  if (!/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(url) || /[?&]text=/.test(url)) return url;
  return url + (url.includes("?") ? "&" : "?") + "text=" + encodeURIComponent(message);
}

/** Charge les coordonnées depuis l'API GDG Lomé, avec repli sur les valeurs par défaut. */
export async function fetchContactInfo(): Promise<ContactInfo> {
  try {
    const res = await fetch(getServerApiBase() + "/contact-info", {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { ...DEFAULT_CONTACT_INFO };
    const json = await res.json();
    return normalizeContactInfo((json?.data ?? json) as Partial<Record<keyof ContactInfo, unknown>>);
  } catch {
    return { ...DEFAULT_CONTACT_INFO };
  }
}
