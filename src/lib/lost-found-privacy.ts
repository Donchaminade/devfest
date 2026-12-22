import type { LostFoundItem } from "./types";

/**
 * Statut « Restitué » d'un objet perdu/trouvé.
 * La valeur stockée en base (API) est "resolved" ; on accepte aussi quelques alias
 * éventuels ("returned", "restitue", "restitué") par prudence.
 */
export function isLostFoundReturned(status: unknown): boolean {
  const s = String(status ?? "")
    .trim()
    .toLowerCase();
  return s === "resolved" || s === "returned" || s === "restitue" || s === "restitué";
}

/** URL même origine de l'aperçu flouté généré côté serveur (jamais la photo d'origine). */
export function lostFoundBlurredPreviewUrl(id: number): string {
  return "/api/lost-found/" + id + "/preview";
}

/**
 * Version publique « confidentialité » d'un objet restitué :
 * - la photo d'origine est remplacée par un aperçu flouté généré côté serveur ;
 * - description, note de contact et nom de la personne sont retirés.
 */
export function sanitizeReturnedLostFoundItem(item: LostFoundItem): LostFoundItem {
  if (!isLostFoundReturned(item.status)) return item;
  return {
    ...item,
    status: "resolved",
    personName: null,
    description: null,
    contactNote: null,
    images: item.images.length > 0 ? [lostFoundBlurredPreviewUrl(item.id)] : [],
  };
}
