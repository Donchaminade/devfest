import type { Metadata } from "next";
import { LegalPageView } from "@/components/LegalPageView";
import { DEFAULT_PRIVACY_POLICY_TITLE } from "@/lib/legal-content";
import { fetchLegalPages } from "@/lib/legal-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await fetchLegalPages();
  const title = data ? data.privacyPolicyTitle : DEFAULT_PRIVACY_POLICY_TITLE;
  return {
    title: title + " · GDG Lomé",
    description:
      "Politique de confidentialité et RGPD de GDG Lomé : données collectées, statistiques anonymisées, durée de conservation et droits des utilisateurs.",
    ...(data ? {} : { robots: { index: false, follow: false } }),
    alternates: { canonical: "/confidentialite" },
  };
}

export default async function Page() {
  const data = await fetchLegalPages();
  return (
    <LegalPageView
      kind="privacy"
      title={data ? data.privacyPolicyTitle : DEFAULT_PRIVACY_POLICY_TITLE}
      content={data ? data.privacyPolicyContent : ""}
      updatedAt={data ? data.legalUpdatedAt : null}
      unavailable={!data}
    />
  );
}
