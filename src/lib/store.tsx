"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { loadPublicSiteData } from "./api";
import {
  DEFAULT_SITE_SETTINGS,
  SEED_ARCHIVES,
  SEED_EVENTS,
  SEED_GOODIES,
  SEED_VOLUNTEERS,
} from "./seed-data";
import type {
  ArchiveEdition,
  EventItem,
  GoodieItem,
  SiteSettings,
  VolunteerItem,
} from "./types";

interface SiteDataContextValue {
  settings: SiteSettings;
  events: EventItem[];
  archives: ArchiveEdition[];
  goodies: GoodieItem[];
  volunteers: VolunteerItem[];
  source: "api" | "seed";
}

const SiteDataContext = createContext<SiteDataContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  events: SEED_EVENTS,
  archives: SEED_ARCHIVES,
  goodies: SEED_GOODIES,
  volunteers: SEED_VOLUNTEERS,
  source: "seed",
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<SiteDataContextValue>({
    settings: DEFAULT_SITE_SETTINGS,
    events: SEED_EVENTS,
    archives: SEED_ARCHIVES,
    goodies: SEED_GOODIES,
    volunteers: SEED_VOLUNTEERS,
    source: "seed",
  });

  useEffect(() => {
    let active = true;
    loadPublicSiteData().then((loaded) => {
      if (active) setData(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SiteDataContext.Provider value={data}>{children}</SiteDataContext.Provider>
  );
}

export function useSiteData() {
  return useContext(SiteDataContext);
}
