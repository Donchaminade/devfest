import { getServerApiBase } from "./server-api";
import { DEFAULT_LEGAL_PAGES, type LegalPagesData } from "./legal-content";

/** Charge les pages légales depuis l'API GDG Lomé (repli sur le modèle par défaut). */
/** Renvoie null si l'API est injoignable, pour ne jamais présenter le modèle par défaut
 *  comme texte officiel alors qu'une version personnalisée existe peut-être. */
export async function fetchLegalPages(): Promise<LegalPagesData | null> {
  try {
    const res = await fetch(`${getServerApiBase()}/legal`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const d = (json?.data ?? json) as Partial<LegalPagesData> | undefined;
    if (!d || typeof d !== "object") return null;
    const pick = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v : fallback);
    return {
      legalNoticeTitle: pick(d.legalNoticeTitle, DEFAULT_LEGAL_PAGES.legalNoticeTitle),
      legalNoticeContent: pick(d.legalNoticeContent, DEFAULT_LEGAL_PAGES.legalNoticeContent),
      privacyPolicyTitle: pick(d.privacyPolicyTitle, DEFAULT_LEGAL_PAGES.privacyPolicyTitle),
      privacyPolicyContent: pick(d.privacyPolicyContent, DEFAULT_LEGAL_PAGES.privacyPolicyContent),
      legalUpdatedAt: typeof d.legalUpdatedAt === "string" && d.legalUpdatedAt ? d.legalUpdatedAt : null,
    };
  } catch {
    return null;
  }
}
