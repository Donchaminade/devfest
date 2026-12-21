import type { Metadata } from "next";
import { Barlow_Condensed, JetBrains_Mono, Space_Grotesk, Unbounded } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SiteDataProvider } from "@/lib/store";
import { GdgChatWidget } from "@/components/GdgChatWidget";
import { UpcomingEventPopup } from "@/components/UpcomingEventPopup";
import { getSiteUrl } from "@/lib/site-url";
import { PageViewTracker } from "@/components/PageViewTracker";
import { MaintenanceGate } from "@/components/MaintenanceGate";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-unbounded",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const siteTitle = "GDG Lomé · DevFest, Agenda & Communauté Tech du Togo";
const siteDescription =
  "Plateforme officielle de GDG Lomé (Google Developer Group) : agenda annuel des événements, archives DevFest, galerie, boutique goodies et équipe de bénévoles.";
const ogImage = {
  url: "/og-hero.jpg",
  width: 1200,
  height: 630,
  alt: "GDG Lomé · DevFest, Agenda & Communauté Tech du Togo",
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: siteTitle,
  description: siteDescription,
  icons: {
    icon: "/images/logos/devfest-icon.svg",
  },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: getSiteUrl(),
    type: "website",
    locale: "fr_FR",
    siteName: "GDG Lomé",
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [ogImage.url],
  },
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${spaceGrotesk.variable} ${unbounded.variable} ${barlowCondensed.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Mode maintenance : si la dernière visite l'a vu actif, masque le site avant le premier rendu
            (aucun effet quand le mode est désactivé : la clé n'existe pas). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('gdg-maintenance-active')==='1'&&new URLSearchParams(location.search).get('preview')!=='1'&&location.pathname.indexOf('/mentions-legales')!==0&&location.pathname.indexOf('/confidentialite')!==0){document.documentElement.classList.add('gdg-maintenance-pending')}}catch(e){}",
          }}
        />
        {/* Mode clair uniquement : retire .dark et l'ancienne préférence avant le premier rendu. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.classList.remove('dark');localStorage.removeItem('gdg-lome-theme')}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <MaintenanceGate>
        <SiteDataProvider>
          <PageViewTracker />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <GdgChatWidget />
          <UpcomingEventPopup />
        </SiteDataProvider>
        </MaintenanceGate>
      </body>
    </html>
  );
}
