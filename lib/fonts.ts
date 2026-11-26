import { IBM_Plex_Mono } from "next/font/google";

// Labels, numbers and specs ("02 / PROGRAMS", "ssc07", "16 CPU"). Pretendard (body and headings) is loaded as
// CSS from the `pretendard` package in the layouts. See docs/design/DESIGN_SYSTEM.md.
export const mono = IBM_Plex_Mono({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--font-mono", display: "swap" });

/** Runs before paint: the saved theme, else the system preference (the header keeps it in sync afterwards). */
export const themeScript =
  `try{var t=localStorage.getItem("ssc-theme");if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;
