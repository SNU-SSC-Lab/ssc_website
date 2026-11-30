import Image from "next/image";
import type { Locale } from "@/lib/site-data";
import { content } from "@/lib/site-data";

const icon = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
function MailIcon() {
  return <svg {...icon}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
}
function InstagramIcon() {
  return <svg {...icon}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" fill="currentColor" /></svg>;
}

export function SiteFooter({ locale, includeEmail = true }: { locale: Locale; includeEmail?: boolean }) {
  const c = content[locale];
  return <footer className="site-footer">
    <div className="container site-footer__inner">
      <div><Image src="/images/brand/logo-letter-alpha.png" alt="SNU SemiCon" width={188} height={58} /><p className="site-footer__school"><Image src="/images/brand/snu-emblem.png" alt="" width={30} height={30} />{c.footer.school}</p></div>
      <nav aria-label="Footer navigation">
        {includeEmail && <a href="mailto:snusemiconductor@gmail.com"><MailIcon />Email</a>}
        <a href="https://www.instagram.com/snu.ssc/" target="_blank" rel="noreferrer"><InstagramIcon />Instagram<span className="sr-only"> (opens in a new tab)</span></a>
      </nav>
    </div>
    <div className="container site-footer__credit">
      <small>© 2026 SNU SemiCon</small>
      <small>Made by <a href="https://github.com/Dojaegyum" target="_blank" rel="noreferrer">Dojaegyum<span className="sr-only"> (GitHub, opens in a new tab)</span></a></small>
    </div>
  </footer>;
}
