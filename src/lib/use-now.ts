"use client";

import { useEffect, useState } from "react";

/**
 * Horloge client partagée par les sélecteurs « prochain événement ».
 * Renvoie `null` avant le montage (évite tout écart d'hydratation), puis
 * l'heure courante, réévaluée toutes les `intervalMs` et au retour sur l'onglet.
 */
export function useNow(intervalMs = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", tick);
    };
  }, [intervalMs]);
  return now;
}
