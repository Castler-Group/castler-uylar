/**
 * The privacy policy, in both languages. Every sentence describes what the
 * site really does today — see components/LeadForm.tsx + app/api/lead (the
 * request goes to the team's Telegram group and is kept as an order),
 * lib/account.ts + app/api/kirish (the cabinet: Telegram sign-in, session
 * cookie, orders, documents), lib/track.ts (random id in
 * localStorage, ?notrack=1) and the Castler app's /api/sayt/e (pages, source,
 * city/country from the host's IP lookup — the IP itself is not stored,
 * device type, time, contact clicks). Change it when any of those change.
 */
import type { Locale } from "@/i18n/routing";

type L = Record<Locale, string>;

export const PRIVACY_SLUG: L = { uz: "maxfiylik-siyosati", ru: "politika-konfidentsialnosti" };
export const privacyPath = (locale: Locale) => `/${PRIVACY_SLUG[locale]}`;

/** The legal entity that runs the site — fill in when the owner gives it; until then only «Castler, Namangan» is shown. */
export const OPERATOR: { name: string | null; stir: string | null; address: string | null } = {
  name: null,
  stir: null,
  address: null,
};

export const PRIVACY_UPDATED: L = { uz: "2026-yil 29-noyabr", ru: "29 ноября 2026 г." };

export interface PrivacySection {
  h: string;
  p?: string[];
  list?: string[];
}

export const PRIVACY_TEXT: Record<Locale, { title: string; description: string; nav: string; intro: string; sections: PrivacySection[] }> = {
  uz: {
    title: "Maxfiylik siyosati",
    description: "uylar.castler.uz saytida qanday ma’lumotlar to‘planadi, nima uchun va kim bilan bo‘lishiladi.",
    nav: "Maxfiylik siyosati",
    intro:
      "Bu sahifa uylar.castler.uz saytida qanday ma’lumotlar to‘planishi, ular nima uchun kerakligi va kim bilan bo‘lishilishini tushuntiradi. Sayt Castler arxitektura kompaniyasiga (Namangan, O‘zbekiston) tegishli.",
    sections: [
      {
        h: "Qanday ma’lumotlarni yig‘amiz",
        list: [
          "So‘rov shakli. Loyiha bo‘yicha so‘rov qoldirsangiz: ismingiz, telefon raqamingiz, izohingiz (agar yozsangiz), qaysi loyiha haqida so‘rayotganingiz va — kalkulyatordan yuborsangiz — hisob-kitob natijasi.",
          "Kabinet (hisob). Telegram orqali kirsangiz: Telegram ID va foydalanuvchi nomingiz, ismingiz, botga o‘zingiz yuborgan telefon raqamingiz, so‘rovlaringiz va sotib olgan loyihalaringiz. Kabinetda qolishingiz uchun brauzerda bitta cookie (uylar_sid) saqlanadi — u faqat sizni tanish uchun; chiqsangiz o‘chadi.",
          "Tashrif statistikasi. Brauzeringizda tasodifiy raqamli belgi saqlanadi (cookie emas, brauzer xotirasi — localStorage). Qaysi sahifalarni ko‘rganingiz, saytga qayerdan kelganingiz (havola yoki reklama belgisi), taxminiy shahar va mamlakat, qurilma turi, sahifada qancha vaqt bo‘lganingiz va aloqa tugmalarini bosganingiz yoziladi. Shahar va mamlakat IP manzil bo‘yicha aniqlanadi, IP manzilning o‘zi saqlanmaydi. Bu yozuvlarda ism yoki telefon raqami yo‘q.",
          "Texnik ma’lumotlar. Sayt xostingi (Vercel) va rasmlarni yetkazuvchi xizmat (Sanity), har qanday sayt kabi, so‘rovlarga javob berish uchun IP manzil va brauzer ma’lumotlarini qayta ishlaydi.",
        ],
      },
      {
        h: "Nima uchun",
        list: [
          "So‘rovingizga javob berish: qo‘ng‘iroq qilish yoki yozish, loyiha va narx bo‘yicha maslahat berish.",
          "Saytni yaxshilash: qaysi sahifalar foydali ekanini va odamlar bizni qayerdan topishini tushunish.",
          "Saytni spam va zararli so‘rovlardan himoya qilish.",
        ],
        p: ["Ma’lumotlaringizni sotmaymiz va reklama tarmoqlariga bermaymiz."],
      },
      {
        h: "Kimlar ko‘radi",
        list: [
          "Castler xodimlari: so‘rovlar jamoamizning yopiq Telegram guruhiga yuboriladi va buyurtmalar ro‘yxatida saqlanadi; sotuvni jamoa belgilaydi.",
          "Xizmat ko‘rsatuvchilar: Vercel (sayt xostingi), Supabase (statistika, hisoblar, buyurtmalar va loyiha hujjatlari bazasi), Sanity (sayt mazmuni va rasmlari), Telegram (kirish, so‘rovlarni jamoaga yetkazish va sizga xabar berish — @castler_uylar_bot). Ularning serverlari O‘zbekistondan tashqarida joylashgan bo‘lishi mumkin.",
          "Qonun talab qilgan hollarda — vakolatli davlat organlari.",
        ],
      },
      {
        h: "Qancha saqlaymiz",
        p: [
          "So‘rovlarni siz bilan ishlash uchun kerak bo‘lgan muddatda va mijozlar tarixi sifatida saqlaymiz. Kabinet va sotib olgan loyihalaringiz siz o‘chirishni so‘ramaguningizcha saqlanadi — hujjatlarni istalgan vaqtda qayta yuklab olishingiz uchun. Kirish 180 kun amal qiladi. O‘chirishni so‘rasangiz — o‘chiramiz. Statistika yozuvlari saytni tahlil qilish uchun saqlanadi; ular orqali shaxsingizni aniqlab bo‘lmaydi.",
        ],
      },
      {
        h: "Sizning huquqlaringiz",
        p: [
          "Siz haqingizda nima saqlayotganimizni bilish, uni tuzatish yoki o‘chirishni so‘rash va rozilikni qaytarib olish huquqiga egasiz. Buning uchun qo‘ng‘iroq qiling: +998 77 000 16 00.",
        ],
      },
      {
        h: "Statistikani o‘chirish",
        p: [
          "Bu brauzerda statistikani o‘chirish uchun istalgan sahifani manzil oxiriga ?notrack=1 qo‘shib oching (masalan, uylar.castler.uz/uz?notrack=1) yoki brauzer sozlamalarida sayt ma’lumotlarini tozalang.",
        ],
      },
      {
        h: "Rozilik",
        p: ["So‘rov shaklini yuborish orqali siz ma’lumotlaringiz ushbu siyosatga muvofiq qayta ishlanishiga rozilik bildirasiz."],
      },
      {
        h: "O‘zgarishlar",
        p: ["Siyosat o‘zgarsa, shu sahifani yangilaymiz va quyidagi sanani o‘zgartiramiz."],
      },
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    description: "Какие данные собирает сайт uylar.castler.uz, зачем и кому они передаются.",
    nav: "Политика конфиденциальности",
    intro:
      "Эта страница объясняет, какие данные собирает сайт uylar.castler.uz, зачем они нужны и кому передаются. Сайт принадлежит архитектурной компании Castler (Наманган, Узбекистан).",
    sections: [
      {
        h: "Какие данные мы собираем",
        list: [
          "Форма заявки. Если вы оставляете заявку: имя, номер телефона, комментарий (если вы его написали), проект, о котором вы спрашиваете, и — если заявка отправлена из калькулятора — результат расчёта.",
          "Кабинет (аккаунт). Если вы входите через Telegram: ваш Telegram ID и имя пользователя, имя, номер телефона, который вы сами отправили боту, ваши заявки и купленные проекты. Чтобы вы оставались в кабинете, в браузере хранится один cookie (uylar_sid) — только чтобы узнавать вас; при выходе он удаляется.",
          "Статистика посещений. В браузере хранится случайный идентификатор (не cookie, а память браузера — localStorage). Записываются просмотренные страницы, откуда вы пришли (ссылка или рекламная метка), примерные город и страна, тип устройства, время на странице и нажатия на кнопки связи. Город и страна определяются по IP-адресу, сам IP-адрес не сохраняется. В этих записях нет имени и номера телефона.",
          "Технические данные. Хостинг сайта (Vercel) и сервис, который отдаёт изображения (Sanity), как и у любого сайта, обрабатывают IP-адрес и данные браузера, чтобы ответить на запрос.",
        ],
      },
      {
        h: "Зачем",
        list: [
          "Ответить на вашу заявку: позвонить или написать, проконсультировать по проекту и цене.",
          "Улучшать сайт: понимать, какие страницы полезны и откуда нас находят.",
          "Защищать сайт от спама и вредоносных запросов.",
        ],
        p: ["Мы не продаём ваши данные и не передаём их рекламным сетям."],
      },
      {
        h: "Кому передаются данные",
        list: [
          "Сотрудникам Castler: заявки приходят в закрытую Telegram-группу нашей команды и хранятся в списке заказов; продажу отмечает команда.",
          "Сервисам, которые обслуживают сайт: Vercel (хостинг), Supabase (база статистики, аккаунтов, заказов и документов проектов), Sanity (содержимое сайта и изображения), Telegram (вход, доставка заявок команде и сообщения вам — @castler_uylar_bot). Их серверы могут находиться за пределами Узбекистана.",
          "Уполномоченным государственным органам — в случаях, предусмотренных законом.",
        ],
      },
      {
        h: "Как долго мы храним данные",
        p: [
          "Заявки хранятся столько, сколько нужно для работы с вами, и как история клиентов. Кабинет и купленные проекты хранятся, пока вы не попросите их удалить, — чтобы вы могли скачать документы в любое время. Вход действует 180 дней. Если вы попросите удалить данные — удалим. Записи статистики хранятся для анализа сайта; по ним нельзя установить вашу личность.",
        ],
      },
      {
        h: "Ваши права",
        p: [
          "Вы вправе узнать, какие данные о вас мы храним, попросить исправить или удалить их и отозвать согласие. Для этого позвоните: +998 77 000 16 00.",
        ],
      },
      {
        h: "Как отключить статистику",
        p: [
          "Чтобы отключить статистику в этом браузере, откройте любую страницу, добавив в конец адреса ?notrack=1 (например, uylar.castler.uz/ru?notrack=1), или очистите данные сайта в настройках браузера.",
        ],
      },
      {
        h: "Согласие",
        p: ["Отправляя форму заявки, вы соглашаетесь на обработку ваших данных в соответствии с этой политикой."],
      },
      {
        h: "Изменения",
        p: ["Если политика изменится, мы обновим эту страницу и дату ниже."],
      },
    ],
  },
};
