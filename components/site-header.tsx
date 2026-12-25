"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { landing, type Locale } from "@/lib/landing-data";
import { getHomeUiCopy } from "@/lib/home-ui-copy.mjs";
import { closeOnEscape, nextMenuOpenState } from "@/lib/mobile-nav-state.mjs";
import { resolveTheme } from "@/lib/theme-preference.mjs";
import { rememberLocale } from "@/lib/locale-choice.mjs";
import { useChip } from "@/components/chip/chip-stage";
import { ChipPageBar } from "@/components/chip/page-bar";
import { GROUPS, PAGE_TARGETS } from "@/lib/chip/targets.mjs";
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
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const chip = useChip();
  const navRef = useRef<HTMLElement>(null);
  // a pointer that slips out for a moment (a diagonal move, the edge of the menu) does not close the group
  const closeTimer = useRef<number | undefined>(undefined);
  const enterGroup = (key: string) => { window.clearTimeout(closeTimer.current); setOpenGroup(key); };
  const leaveGroup = () => { window.clearTimeout(closeTimer.current); closeTimer.current = window.setTimeout(() => setOpenGroup(null), 250); };
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      setMenuOpen((open) => closeOnEscape(open, event.key));
      if (event.key === "Escape") setOpenGroup(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {   // a click outside the menu closes an open group (touch screens have no mouse leave)
    const outside = (event: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setOpenGroup(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  useEffect(() => {
    document.body.classList.toggle("mobile-menu-open", menuOpen);
    return () => document.body.classList.remove("mobile-menu-open");
  }, [menuOpen]);
  // Three groups instead of a long row; the logo is the way home. Every link stays in the page (CSS shows a
  // group on hover, focus or click), so crawlers and the navigation test still see all of them.
  const groups: { key: string; label: string; items: [string, string][] }[] = [
    { key: "ssc", label: copy.navGroups.ssc,
      items: [["/about", copy.nav.about], ["/members", locale === "ko" ? "멤버" : "Members"], ["/contact", copy.nav.contact]] },
    { key: "activity", label: copy.navGroups.activity,
      items: [["/programs", copy.nav.programs], ["/projects", copy.nav.projects], ["/schedule", copy.nav.schedule], ["/gallery", copy.nav.gallery], ["/news", copy.nav.news]] },
    { key: "infra", label: copy.navGroups.infra, items: [["/server", copy.nav.server]] },
  ];
  const isCurrent = (href: string) => safePath === href || safePath.startsWith(`${href}/`);
  const follow = () => { setMenuOpen(false); setOpenGroup(null); };
  const pageSlug = safePath.split("/")[1] ?? "";
  return <><header className="topbar">
    <div className="container topbar__inner">
      <Link className="wordmark" href={`/${locale}`} aria-label={ui.home} onNavigate={(e) => chip.intercept(e, `/${locale}`)}>
        {/* always above the fold: load it up front, never lazily (phones sometimes never started the lazy load) */}
        <Image src="/images/brand/logo-letter-alpha.png" alt="SNU SemiCon" width={240} height={100} preload loading="eager" />
      </Link>
      <nav id="primary-navigation" ref={navRef} className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label={ui.primaryNavigation}>
        {groups.map((group) => {
          const open = openGroup === group.key;
          const current = group.items.some(([href]) => isCurrent(href));
          return <div key={group.key} className={`nav-group${open ? " is-open" : ""}${current ? " is-current" : ""}`}
                      onMouseEnter={() => enterGroup(group.key)} onMouseLeave={leaveGroup}>
            <button type="button" className="nav-group__toggle" aria-expanded={open} aria-controls={`nav-${group.key}`}
                    onClick={() => setOpenGroup(open ? null : group.key)}>
              {group.label}<span aria-hidden="true">▾</span>
              <small className="nav-group__cat" aria-hidden="true">{GROUPS[group.key as keyof typeof GROUPS].category}</small>
            </button>
            <p className="nav-group__label" aria-hidden="true">{group.label}</p>
            <div id={`nav-${group.key}`} className="nav-group__menu">
              {group.items.map(([href, label]) => <Link key={href} href={`/${locale}${href}`}
                aria-current={isCurrent(href) ? "page" : undefined} onClick={follow}
                onNavigate={(e) => chip.intercept(e, `/${locale}${href}`)}
                onMouseEnter={() => chip.hover(href.slice(1))} onMouseLeave={() => chip.hover(null)}>
                <span>{label}</span>
                <small className="nav-item__inst" aria-hidden="true">{(() => { const t = PAGE_TARGETS[href.slice(1) as keyof typeof PAGE_TARGETS]; return t ? (t.as?.[0] ?? t.inst) : null; })()}</small>
              </Link>)}
            </div>
          </div>;
        })}
      </nav>
      <div className="topbar__actions">
        {/* the theme is a content-page setting: the landing keeps one look (the chip on its dark stage) */}
        {safePath !== "" && <button className="icon-button" onClick={() => setSelectedTheme(dark ? "light" : "dark")} aria-label={dark ? ui.switchToLight : ui.switchToDark}>{dark ? "☼" : "◐"}</button>}
        <Link className="locale-button" href={`/${other}${safePath}`} onClick={() => { rememberLocale(other); setMenuOpen(false); }}>{other.toUpperCase()}</Link>
        <button className="menu-toggle" onClick={() => setMenuOpen(nextMenuOpenState)} aria-expanded={menuOpen} aria-controls="primary-navigation" aria-label={menuOpen ? ui.closeMenu : ui.openMenu}><i /><i /></button>
      </div>
    </div>
  </header>
  {pageSlug && pageSlug in PAGE_TARGETS && <ChipPageBar locale={locale} slug={pageSlug} />}</>;
}
