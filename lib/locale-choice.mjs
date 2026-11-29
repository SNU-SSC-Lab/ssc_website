// Which language "/" opens (decided 2026-11-26: no language screen; follow the browser, switch on the site).
//   1. a choice the visitor made with the KO/EN button (cookie `ssc-language`)
//   2. the browser's Accept-Language, by q-value: the first of ko / en it prefers
//   3. otherwise English (a browser in neither language)

export const LANGUAGE_COOKIE = "ssc-language";
const SUPPORTED = ["ko", "en"];

export function pickLocale(cookieValue, acceptLanguage) {
  if (SUPPORTED.includes(cookieValue)) return cookieValue;
  const ranked = String(acceptLanguage ?? "")
    .split(",")
    .map((part, order) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.toLowerCase().split("-")[0], weight: Number.isFinite(weight) ? weight : 0, order };
    })
    .filter(({ lang, weight }) => lang && weight > 0)
    .sort((a, b) => b.weight - a.weight || a.order - b.order);
  return ranked.find(({ lang }) => SUPPORTED.includes(lang))?.lang ?? "en";
}

/** Remember a choice for a year (set by the KO/EN button). */
export function rememberLocale(locale) {
  if (SUPPORTED.includes(locale)) document.cookie = `${LANGUAGE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}
