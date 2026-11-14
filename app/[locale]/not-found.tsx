import { useTranslations } from "next-intl";
import { ArrowLeftIcon } from "@/components/icons";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <div className="shell flex flex-col items-start py-24 md:py-36">
      <p className="chip bg-paper-2 text-gold-deep">404</p>
      <h1 className="font-display mt-5 text-[46px] leading-none text-ink md:text-[76px]">{t("title")}</h1>
      <p className="mt-4 text-lg text-ink-soft">{t("text")}</p>
      <Link href="/loyihalar" className="btn btn-ink mt-10">
        <ArrowLeftIcon className="h-4 w-4" /> {t("back")}
      </Link>
    </div>
  );
}
