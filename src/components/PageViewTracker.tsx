"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Mémorisé au niveau du module pour ignorer le double montage de React StrictMode.
let lastSent: { path: string; at: number } | null = null;

/** Enregistre chaque page vue du site public (anonyme, sans cookies). */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || typeof window === "undefined") return;
    const now = Date.now();
    if (lastSent && lastSent.path === pathname && now - lastSent.at < 2000) return;
    const isFirstView = lastSent === null;
    lastSent = { path: pathname, at: now };

    try {
      void fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname, referrer: isFirstView ? document.referrer || "" : "" }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Silencieux.
    }
  }, [pathname]);

  return null;
}
