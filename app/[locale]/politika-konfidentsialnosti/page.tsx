import type { Metadata } from "next";
import { PrivacyPage, privacyMetadata } from "@/components/PrivacyPage";

// The privacy policy's Russian address (see PRIVACY_SLUG in content/privacy.ts).
type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return [{ locale: "ru" }];
}

export function generateMetadata(): Metadata {
  return privacyMetadata("ru");
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  return <PrivacyPage locale={locale} slugLocale="ru" />;
}
