"use client";

import { useEffect, useState } from "react";

type Mark = { id: string; label: string };

/** A ruler at the right edge of a long page: one tick per numbered section, the current one longer. It reads the
 *  sections from the page itself, so a page needs no list of its own. Shown only where the margin has room for it. */
export function SectionRail() {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [current, setCurrent] = useState("");

  useEffect(() => {
    const room = matchMedia("(min-width: 1360px)");
    let io: IntersectionObserver | undefined;
    const scan = () => {
      io?.disconnect();
      if (!room.matches) { setMarks([]); return; }
      const found = [...document.querySelectorAll<HTMLElement>("main .ds-section[aria-labelledby]")].flatMap((section) => {
        const id = section.getAttribute("aria-labelledby")!, label = section.querySelector(".eyebrow")?.textContent?.trim();
        return label && document.getElementById(id) ? [{ id, label, section }] : [];
      });
      setMarks(found.length > 2 ? found.map(({ id, label }) => ({ id, label })) : []);
      // the section crossing the middle of the screen is the current one
      io = new IntersectionObserver((entries) => {
        for (const { isIntersecting, target } of entries) {
          const id = target.getAttribute("aria-labelledby")!;
          if (isIntersecting) setCurrent(id); else setCurrent((now) => (now === id ? "" : now));
        }
      }, { rootMargin: "-50% 0px -50% 0px" });
      found.forEach(({ section }) => io!.observe(section));
    };
    scan();
    room.addEventListener("change", scan);
    return () => { room.removeEventListener("change", scan); io?.disconnect(); };
  }, []);

  if (marks.length === 0) return null;
  return <nav className="ds-rail" aria-label="Sections"><ol>
    {marks.map(({ id, label }) => <li key={id}><a href={`#${id}`} aria-current={current === id ? "location" : undefined}><span>{label}</span></a></li>)}
  </ol></nav>;
}
