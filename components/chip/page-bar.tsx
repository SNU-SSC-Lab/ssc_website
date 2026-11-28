"use client";

// Under the header on every page that has a place on the chip: a small map with the page's block lit,
// and where it is. The map leads back to the chip (the landing page).
import Link from "next/link";
import chip from "@/public/chip/chip.json";
import { useChip } from "@/components/chip/chip-stage";
import { blockFor } from "@/lib/chip/targets.mjs";
import type { Locale } from "@/lib/site-data";

export function ChipPageBar({ locale, slug }: { locale: Locale; slug: string }) {
  const stage = useChip();
  const block = blockFor(slug, chip.modules) as null | { bbox: number[]; inst: string; module: string; cells: number };
  if (!block) return null;
  const dieLevel = block.bbox[2] - block.bbox[0] > 700;
  const win = dieLevel ? chip.die : chip.core;
  const pc = (v: number) => `${(v / win.size) * 100}%`;
  const [x0, y0, x1, y1] = block.bbox;
  const home = `/${locale}`;
  return <div className="chip-bar">
    <div className="container chip-bar__inner">
      <Link className="chip-bar__map" href={home} onNavigate={(e) => stage.intercept(e, home)}
            aria-label={locale === "ko" ? "칩 전체로 돌아가기" : "Back to the chip"}
            style={{ backgroundImage: `url(/chip/${dieLevel ? "die" : "core"}-still.webp)` }}>
        <i style={{ left: pc(x0 - win.x0), top: pc(win.y0 + win.size - y1), width: pc(x1 - x0), height: pc(y1 - y0) }} />
      </Link>
      <p className="chip-bar__crumb">V_TERNARY8_CHIP_TOP / <b>{block.inst}</b> · {block.module} · {block.cells} CELLS</p>
    </div>
  </div>;
}
