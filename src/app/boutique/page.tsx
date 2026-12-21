import React from "react";
import { BoutiqueClosed } from "@/components/BoutiqueClosed";
import { fetchServerBoutiqueEnabled } from "@/lib/server-api";
import { BoutiqueClient } from "./BoutiqueClient";

export const dynamic = "force-dynamic";

export default async function BoutiquePage() {
  const boutiqueEnabled = await fetchServerBoutiqueEnabled();
  if (!boutiqueEnabled) {
    return <BoutiqueClosed />;
  }
  return <BoutiqueClient />;
}
