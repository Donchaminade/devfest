import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, JetBrains_Mono, Unbounded } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SiteDataProvider } from "@/lib/store";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-unbounded",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GDG Lomé · DevFest, Agenda & Communauté Tech du Togo",
  description:
    "Plateforme officielle de GDG Lomé (Google Developer Group) : agenda annuel des événements, archives DevFest, galerie, boutique goodies et équipe de bénévoles.",
  icons: {
    icon: "/images/logos/devfest-icon.svg",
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
      className={`${barlow.variable} ${barlowCondensed.variable} ${unbounded.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col antialiased">
        <SiteDataProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </SiteDataProvider>
      </body>
    </html>
  );
}
