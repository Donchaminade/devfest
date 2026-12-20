import { API_URL } from "@/lib/admin-store";

export type NewsletterTestTransport = "smtp" | "native_mail" | "capture" | "local";

export interface NewsletterTestPayload {
  subject: string;
  message: string;
  posterUrl?: string;
  testEmails: string[];
}

export interface NewsletterTestResult {
  ok: boolean;
  sent: number;
  failed: number;
  recipients: string[];
  transport: NewsletterTestTransport;
  subject?: string;
  error?: string;
  /** true quand l'Admin tourne sans API (mode démonstration local) : aucun email réel n'est envoyé. */
  simulated?: boolean;
}

export const DEFAULT_NEWSLETTER_TEST_EMAILS = [
  "chaminade.don.adjolou@gmail.com",
  "chaminade.dondah.adjolou@gmail.com",
  "seticoco@gmail.com",
];

export const NEWSLETTER_TEST_EMAILS_STORAGE_KEY = "gdg-newsletter-test-emails";

export const MAX_NEWSLETTER_TEST_EMAILS = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Découpe une saisie libre (virgules, points-virgules, espaces, retours ligne), valide et dédoublonne. */
export function parseTestEmails(input: string): { valid: string[]; invalid: string[] } {
  const parts = input
    .split(/[\s,;]+/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const p of parts) {
    if (!EMAIL_RE.test(p)) {
      if (!invalid.includes(p)) invalid.push(p);
      continue;
    }
    if (!valid.includes(p)) valid.push(p);
  }
  return { valid, invalid };
}

function adminAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: "Bearer " + token } : {}),
  };
}

/**
 * Envoie un test de newsletter UNIQUEMENT aux adresses de test fournies (1 à 5).
 * N'écrit rien dans l'historique des diffusions et ne contacte aucun abonné.
 */
export async function sendNewsletterTest(payload: NewsletterTestPayload): Promise<NewsletterTestResult> {
  const emails = Array.from(
    new Set(payload.testEmails.map((e) => e.trim().toLowerCase()).filter((e) => EMAIL_RE.test(e)))
  );
  if (emails.length < 1) {
    return { ok: false, sent: 0, failed: 0, recipients: [], transport: "local", error: "Indiquez au moins une adresse de test valide." };
  }
  if (emails.length > MAX_NEWSLETTER_TEST_EMAILS) {
    return { ok: false, sent: 0, failed: 0, recipients: emails, transport: "local", error: "Maximum 5 adresses de test par envoi." };
  }

  // Mode démonstration local (aucune API configurée) : simulation, aucun email envoyé.
  if (!API_URL) {
    await new Promise((r) => setTimeout(r, 350));
    return { ok: true, sent: emails.length, failed: 0, recipients: emails, transport: "local", simulated: true };
  }

  try {
    const res = await fetch(API_URL + "/admin/newsletter/test", {
      method: "POST",
      headers: adminAuthHeaders(),
      body: JSON.stringify({
        subject: payload.subject,
        message: payload.message,
        body: payload.message,
        posterUrl: payload.posterUrl || undefined,
        testEmails: emails,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      const msg =
        (typeof json?.error === "string" && json.error) ||
        (typeof json?.message === "string" && json.message) ||
        (typeof json?.error?.message === "string" && json.error.message) ||
        (res.status === 404
          ? "La fonction d'envoi de test n'est pas encore disponible sur le serveur."
          : "L'envoi du test a échoué.");
      return { ok: false, sent: 0, failed: emails.length, recipients: emails, transport: "local", error: msg };
    }
    const d = json.data || {};
    const transport: NewsletterTestTransport =
      d.transport === "smtp" || d.transport === "native_mail" || d.transport === "capture" ? d.transport : "native_mail";
    return {
      ok: true,
      sent: typeof d.sent === "number" ? d.sent : emails.length,
      failed: typeof d.failed === "number" ? d.failed : 0,
      recipients: Array.isArray(d.recipients) ? d.recipients.map(String) : emails,
      transport,
      subject: typeof d.subject === "string" ? d.subject : undefined,
    };
  } catch {
    return { ok: false, sent: 0, failed: emails.length, recipients: emails, transport: "local", error: "Serveur injoignable. Réessayez dans un instant." };
  }
}
