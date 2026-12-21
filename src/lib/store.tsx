"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { loadPublicSiteData } from "./api";
import {
  fetchEditions,
  mergeArchivedEditions,
  type Edition,
} from "./editions";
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
  /** Vrai dès que le premier chargement (API ou repli local) est terminé. */
  loaded: boolean;
  /** Édition publiée mise en avant (active ou prochaine), null si aucune publiée. */
  currentEdition: Edition | null;
  latestEdition: Edition | null;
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
  loaded: false,
  currentEdition: null,
  latestEdition: null,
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
    loaded: false,
    currentEdition: null,
    latestEdition: null,
  });

  useEffect(() => {
    let active = true;
    const refresh = () => {
      Promise.all([loadPublicSiteData(), fetchEditions()]).then(([loaded, editions]) => {
        if (!active) return;
        setData({
          ...loaded,
          archives: mergeArchivedEditions(loaded.archives, editions.archivedEditions),
          currentEdition: editions.currentEdition,
          latestEdition: editions.latestEdition,
          loaded: true,
        });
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
