import type { Metadata } from "next";
import { PrivacyPage, privacyMetadata } from "@/components/PrivacyPage";

// The privacy policy's Uzbek address (see PRIVACY_SLUG in content/privacy.ts).
type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return [{ locale: "uz" }];
}

export function generateMetadata(): Metadata {
  return privacyMetadata("uz");
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  return <PrivacyPage locale={locale} slugLocale="uz" />;
}
