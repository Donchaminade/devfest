"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { loadPublicSiteData } from "./api";
import {
  DEFAULT_CALL_CONFIGS,
  DEFAULT_SITE_SETTINGS,
  SEED_ARCHIVES,
  SEED_EVENTS,
  SEED_GOODIES,
  SEED_SPEAKERS,
  SEED_SPONSORS,
  SEED_VOLUNTEERS,
} from "./seed-data";
import type {
  ArchiveEdition,
  CallConfig,
  EventItem,
  GoodieItem,
  SiteSettings,
  SpeakerItem,
  SponsorItem,
  VolunteerItem,
} from "./types";

interface SiteDataContextValue {
  settings: SiteSettings;
  events: EventItem[];
  archives: ArchiveEdition[];
  goodies: GoodieItem[];
  volunteers: VolunteerItem[];
  speakers: SpeakerItem[];
  sponsors: SponsorItem[];
  calls: CallConfig[];
  source: "api" | "seed";
}

const SiteDataContext = createContext<SiteDataContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  events: SEED_EVENTS,
  archives: SEED_ARCHIVES,
  goodies: SEED_GOODIES,
  volunteers: SEED_VOLUNTEERS,
  speakers: SEED_SPEAKERS,
  sponsors: SEED_SPONSORS,
  calls: DEFAULT_CALL_CONFIGS,
  source: "seed",
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<SiteDataContextValue>({
    settings: DEFAULT_SITE_SETTINGS,
    events: SEED_EVENTS,
    archives: SEED_ARCHIVES,
    goodies: SEED_GOODIES,
    volunteers: SEED_VOLUNTEERS,
    speakers: SEED_SPEAKERS,
  sponsors: SEED_SPONSORS,
    calls: DEFAULT_CALL_CONFIGS,
    source: "seed",
  });

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let controller: AbortController | null = null;

    const refresh = () => {
      controller?.abort();
      controller = new AbortController();
      const currentId = ++requestId;

      loadPublicSiteData(controller.signal).then((loaded) => {
        if (!active || currentId !== requestId) return;
        if (Object.keys(loaded).length === 0) return;
        setData((prev) => ({
          ...prev,
          ...loaded,
        }));
      });
    };
    refresh();
    // Recharge les réglages (dont l'état des boutons CTA) dès que l'onglet
    // redevient visible, pour refléter sans délai les changements faits dans l'Admin.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      controller?.abort();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <SiteDataContext.Provider value={data}>{children}</SiteDataContext.Provider>
  );
}

export function useSiteData() {
  return useContext(SiteDataContext);
}
