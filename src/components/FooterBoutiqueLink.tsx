"use client";

import React from "react";
import Link from "next/link";
import { useSiteData } from "@/lib/store";

/** Lien « Boutique Goodies » du pied de page, masqué quand la boutique est désactivée dans l'Admin. */
export function FooterBoutiqueLink() {
  const { settings } = useSiteData();
  if (settings.boutiqueEnabled === false) return null;
  return (
    <li>
      <Link href="/boutique" className="hover:text-white transition-colors">
        Boutique Goodies
      </Link>
    </li>
  );
}
