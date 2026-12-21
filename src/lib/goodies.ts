import type { GoodieItem, GoodieStatus, PromoCodeValidationData } from "./types";

export function slugifyGoodie(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

/**
 * Construit un slug lisible, déterministe et unique pour chaque goodie.
 * Ex: "Carnet de notes DevFest" + "gd-bloc-note" -> "carnet-de-notes-devfest-gd-bloc-note"
 */
export function getGoodieSlug(item: Pick<GoodieItem, "id" | "name">): string {
  const base = slugifyGoodie(item.name || "goodie");
  const cleanId = slugifyGoodie(item.id || "");
  if (!cleanId) return base || "goodie";
  if (!base || base === cleanId) return cleanId;
  return `${base}-${cleanId}`;
}

/**
 * Retrouve un goodie depuis un paramètre d'URL (slug complet, id exact, ou nom slugifié).
 */
export function findGoodieBySlug(
  goodies: GoodieItem[],
  rawSlug: string
): GoodieItem | null {
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    // keep rawSlug
  }
  const needle = decoded.trim().toLowerCase();
  if (!needle) return null;

  // 1. Correspondance exacte par ID
  const byId = goodies.find((g) => g.id.toLowerCase() === needle);
  if (byId) return byId;

  // 2. Correspondance exacte par slug canonique
  const byCanonical = goodies.find((g) => getGoodieSlug(g) === needle);
  if (byCanonical) return byCanonical;

  // 3. Correspondance par suffixe "-<id>"
  const bySuffix = goodies.find((g) => {
    const cleanId = slugifyGoodie(g.id);
    return cleanId !== "" && needle.endsWith(`-${cleanId}`);
  });
  if (bySuffix) return bySuffix;

  // 4. Correspondance par nom slugifié seul
  const byName = goodies.find((g) => slugifyGoodie(g.name) === needle);
  return byName ?? null;
}

export function statusStyle(status: GoodieStatus) {
  switch (status) {
    case "Disponible":
      return { bg: "#E6F4EA", text: "#137333" };
    case "Précommande":
      return { bg: "#FEF7E0", text: "#B06000" };
    case "Épuisé":
      return { bg: "#FCE8E6", text: "#C5221F" };
  }
}

export function parseFcfaFromLabel(label?: string): number {
  if (!label) return 0;
  const digits = label.replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}

export function resolveGoodiePriceFcfa(item: GoodieItem): number {
  if (item.onPromo && typeof item.promoPrice === "number" && item.promoPrice > 0) {
    return item.promoPrice;
  }
  if (item.onPromo && item.promoPriceLabel) {
    const p = parseFcfaFromLabel(item.promoPriceLabel);
    if (p > 0) return p;
  }
  if (typeof item.price === "number" && item.price > 0) {
    return item.price;
  }
  return parseFcfaFromLabel(item.priceLabel);
}

export function formatFcfa(amount: number): string {
  return (
    Math.max(0, Math.round(amount))
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"
  );
}

export function computePromoForSubtotal(
  promo: PromoCodeValidationData,
  subtotalFcfa: number
): { discountFcfa: number; finalFcfa: number } {
  const safeSubtotal = Math.max(0, Math.round(subtotalFcfa));
  const discountFcfa =
    promo.discountType === "percent"
      ? Math.round((safeSubtotal * promo.discountValue) / 100)
      : Math.min(safeSubtotal, promo.discountValue);
  const finalFcfa = Math.max(0, safeSubtotal - discountFcfa);
  return { discountFcfa, finalFcfa };
}
