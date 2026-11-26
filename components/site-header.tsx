"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { landing, type Locale } from "@/lib/landing-data";
import { getHomeUiCopy } from "@/lib/home-ui-copy.mjs";
import { closeOnEscape, nextMenuOpenState } from "@/lib/mobile-nav-state.mjs";
import { resolveTheme } from "@/lib/theme-preference.mjs";
import "./home-page.module.css";

type Theme = "dark" | "light";

const themeMediaQuery = "(prefers-color-scheme: dark)";

function subscribeToThemePreference(onStoreChange: () => void) {
  const media = window.matchMedia(themeMediaQuery);
  const handleMediaChange = () => onStoreChange();
  const handleStorageChange = (event: StorageEvent) => {
    if (event.key === null || event.key === "ssc-theme") onStoreChange();
  };

  media.addEventListener("change", handleMediaChange);
  window.addEventListener("storage", handleStorageChange);

  return () => {
    media.removeEventListener("change", handleMediaChange);
    window.removeEventListener("storage", handleStorageChange);
  };
}

function getThemePreferenceSnapshot(): Theme {
  return resolveTheme(
    window.localStorage.getItem("ssc-theme"),
    window.matchMedia(themeMediaQuery).matches,
  );
}

function getServerThemePreferenceSnapshot() {
  return null;
}


export function SiteHeader({ locale, path = "" }: { locale: Locale; path?: string }) {
  const copy = landing[locale];
  const ui = getHomeUiCopy(locale);
  const other = locale === "ko" ? "en" : "ko";
  const safePath = path.startsWith("/") && !path.startsWith("//") ? path : "";
  const [menuOpen, setMenuOpen] = useState(false);
  const storedTheme = useSyncExternalStore(subscribeToThemePreference, getThemePreferenceSnapshot, getServerThemePreferenceSnapshot);
  const [selectedTheme, setSelectedTheme] = useState<Theme | null>(null);
  const theme = selectedTheme ?? storedTheme;
  const dark = theme === "dark";
  useEffect(() => {
    if (theme === null) return;
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("ssc-theme", theme);
  }, [theme]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => setMenuOpen((open) => closeOnEscape(open, event.key));
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    document.body.classList.toggle("mobile-menu-open", menuOpen);
    return () => document.body.classList.remove("mobile-menu-open");
  }, [menuOpen]);
  const nav = [
    ["", locale === "ko" ? "홈" : "Home"],
    ["/about", copy.nav.about], ["/programs", copy.nav.programs], ["/schedule", copy.nav.schedule],
    ["/gallery", copy.nav.gallery], ["/news", copy.nav.news],
    ["/members", locale === "ko" ? "멤버" : "Members"], ["/contact", copy.nav.contact], ["/server", copy.nav.server],
  ];
  return <header className="topbar">
    <div className="container topbar__inner">
      <Link className="wordmark" href={`/${locale}`} aria-label={ui.home}>
        <Image src="/images/brand/logo-letter-alpha.png" alt="SNU SemiCon" width={240} height={100} />
      </Link>
      <nav id="primary-navigation" className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label={ui.primaryNavigation}>
        {nav.map(([href, label]) => <Link key={href} href={`/${locale}${href}`} aria-current={safePath === href || (href !== "" && safePath.startsWith(`${href}/`)) ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>)}
      </nav>
      <div className="topbar__actions">
        <button className="icon-button" onClick={() => setSelectedTheme(dark ? "light" : "dark")} aria-label={dark ? ui.switchToLight : ui.switchToDark}>{dark ? "☼" : "◐"}</button>
        <Link className="locale-button" href={`/${other}${safePath}`} onClick={() => { window.localStorage.setItem("ssc-language", other); setMenuOpen(false); }}>{other.toUpperCase()}</Link>
        <button className="menu-toggle" onClick={() => setMenuOpen(nextMenuOpenState)} aria-expanded={menuOpen} aria-controls="primary-navigation" aria-label={menuOpen ? ui.closeMenu : ui.openMenu}><i /><i /></button>
      </div>
    </div>
  </header>;
}
