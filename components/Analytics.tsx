import Script from "next/script";
import { YandexHits } from "./YandexHits";

/**
 * Visitor statistics. Yandex.Metrica (counter 114646483, the owner's, added
 * 2026-11-24) always loads on the live site; NEXT_PUBLIC_YANDEX_METRICA_ID can
 * swap the counter. Google Analytics loads only when NEXT_PUBLIC_GA_ID is set.
 * Neither runs on localhost or preview hosts, so tests never count as visits.
 */
const YANDEX_COUNTER = "114646483";
const LIVE_HOST = "uylar.castler.uz";

export function Analytics() {
  const ga = process.env.NEXT_PUBLIC_GA_ID;
  const ym = process.env.NEXT_PUBLIC_YANDEX_METRICA_ID || YANDEX_COUNTER;
  return (
    <>
      {ga && /^G-[A-Z0-9]+$/.test(ga) && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}');`}
          </Script>
        </>
      )}
      {ym && /^\d+$/.test(ym) && (
        <>
          {/* The counter as Yandex issued it, plus a live-host check and the page-view setup Yandex asks for on sites like this (see YandexHits). */}
          <Script id="yandex-metrica" strategy="afterInteractive">
            {`(function(m,e,t,r,i,k,a){if(location.hostname!=="${LIVE_HOST}")return;m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a);ym(${ym},"init",{defer:true,ssr:true,webvisor:true,clickmap:true,ecommerce:"dataLayer",referrer:document.referrer,url:location.href,accurateTrackBounce:true,trackLinks:true});ym(${ym},"hit",location.href,{title:document.title,referer:document.referrer});})(window,document,"script","https://mc.yandex.ru/metrika/tag.js?id=${ym}","ym");`}
          </Script>
          <noscript>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- Yandex's no-JavaScript pixel */}
              <img src={`https://mc.yandex.ru/watch/${ym}`} style={{ position: "absolute", left: "-9999px" }} alt="" />
            </div>
          </noscript>
          <YandexHits id={ym} />
        </>
      )}
    </>
  );
}
