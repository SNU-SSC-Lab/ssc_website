import { IBM_Plex_Mono, Michroma, Oxanium } from "next/font/google";

// Labels, numbers and specs ("02 / PROGRAMS", "ssc07", "16 CPU"). Pretendard (body and headings) is loaded as
// CSS from the `pretendard` package in the layouts. See docs/design/DESIGN_SYSTEM.md.
// Plex Mono has no Hangul: Korean in a label falls to Pretendard, not to a system monospace that spreads it apart.
export const mono = IBM_Plex_Mono({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--font-mono", display: "swap",
  fallback: ["Pretendard Variable", "Pretendard", "ui-monospace", "monospace"] });
// The landing: the English slogan (wide, one weight, close to the uniform lettering) and numbers / labels.
export const slogan = Michroma({ weight: "400", subsets: ["latin"], variable: "--font-slogan", display: "swap" });
export const tech = Oxanium({ subsets: ["latin"], variable: "--font-tech", display: "swap" });

/** Runs before paint: the saved theme, else the system preference (the header keeps it in sync afterwards). */
export const themeScript =
  `try{var t=localStorage.getItem("ssc-theme");if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;
