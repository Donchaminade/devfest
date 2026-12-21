import type { Metadata } from "next";
import { LegalPageView } from "@/components/LegalPageView";
import { DEFAULT_LEGAL_NOTICE_TITLE } from "@/lib/legal-content";
import { fetchLegalPages } from "@/lib/legal-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await fetchLegalPages();
  const title = data ? data.legalNoticeTitle : DEFAULT_LEGAL_NOTICE_TITLE;
  return {
    title: title + " · GDG Lomé",
    description:
      "Mentions légales du site officiel de GDG Lomé (Google Developer Group Lomé), Lomé, Togo : éditeur, hébergement, propriété intellectuelle et responsabilité.",
    ...(data ? {} : { robots: { index: false, follow: false } }),
    alternates: { canonical: "/mentions-legales" },
  };
}

export default async function Page() {
  const data = await fetchLegalPages();
  return (
    <LegalPageView
      kind="legal"
      title={data ? data.legalNoticeTitle : DEFAULT_LEGAL_NOTICE_TITLE}
      content={data ? data.legalNoticeContent : ""}
      updatedAt={data ? data.legalUpdatedAt : null}
      unavailable={!data}
    />
  );
}
