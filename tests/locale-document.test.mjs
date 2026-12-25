import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import test from "node:test";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

async function reservePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.notEqual(address, null);
  assert.equal(typeof address, "object");
  const port = address.port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForDocument(url, child, output) {
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Next.js dev server exited early (${child.exitCode}).\n${output.join("")}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${url}.\n${output.join("")}`);
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  child.kill("SIGTERM");
  await Promise.race([
    once(child, "exit"),
    new Promise((resolve) => setTimeout(resolve, 3_000)),
  ]);
  if (child.exitCode === null) child.kill("SIGKILL");
}

test("localized pages keep each section on its own route with working navigation", { timeout: 120_000 }, async (t) => {
  const existingServer = process.env.SSC_TEST_BASE_URL;
  const port = existingServer ? null : await reservePort();
  const baseUrl = existingServer ?? `http://127.0.0.1:${port}`;
  const output = [];
  const child = existingServer ? null : spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)],
    { cwd: projectRoot, stdio: ["ignore", "pipe", "pipe"] },
  );
  if (child) {
    child.stdout.on("data", (chunk) => output.push(chunk.toString()));
    child.stderr.on("data", (chunk) => output.push(chunk.toString()));
    t.after(() => stopServer(child));
  }

  const response = child
    ? await waitForDocument(`${baseUrl}/en/programs/study`, child, output)
    : await fetch(`${baseUrl}/en/programs/study`);
  const html = await response.text();

  assert.match(html, /<html[^>]*\blang="en"/i);
  assert.match(html, /<meta[^>]*\bproperty="og:locale"[^>]*\bcontent="en_US"[^>]*>/i);

  const englishHomeResponse = await fetch(`${baseUrl}/en`);
  assert.equal(englishHomeResponse.status, 200);
  const englishHome = await englishHomeResponse.text();
  assert.match(englishHome, /<meta name="description" content="SNU SemiCon is a Seoul National University community that learns, builds, and connects through semiconductor technology\."/i);
  // the theme is a content-page setting: no toggle on the landing, one on every content page
  assert.doesNotMatch(englishHome, /aria-label="Switch to (?:dark|light) mode"/i);
  assert.match(html, /aria-label="Switch to dark mode"/i);
  assert.match(englishHome, /aria-label="Open menu"/i);
  assert.match(englishHome, /id="hero-title"/);
  assert.doesNotMatch(englishHome, /<section[^>]*id="(?:about|programs|gallery|news|contact|faq)"/);
  assert.doesNotMatch(englishHome, /href="#(?:about|programs)"/);

  for (const locale of ["en", "ko"]) {
    for (const section of ["about", "programs", "gallery", "news", "members", "contact"]) {
      const page = await fetch(`${baseUrl}/${locale}/${section}`);
      assert.equal(page.status, 200, `${locale}/${section} is reachable directly`);
      const document = await page.text();
      const main = document.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0];
      assert.ok(main, `${locale}/${section} has page content`);
      assert.equal((main.match(/<h1\b/g) ?? []).length, 1, `${locale}/${section} has one page title`);
      assert.doesNotMatch(main, /id="hero-title"/);
      const header = document.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
      assert.ok(header);
      assert.match(header, new RegExp(`<a(?=[^>]*href="/${locale}/${section}")(?=[^>]*aria-current="page")[^>]*>`));
      assert.match(header, new RegExp(`href="/${locale === "en" ? "ko" : "en"}/${section}"`));
      for (const target of ["about", "programs", "gallery", "news", "members", "contact"]) {
        assert.match(header, new RegExp(`href="/${locale}/${target}"`));
        if (["programs", "gallery", "news", "contact"].includes(target) && target !== section) {
          assert.doesNotMatch(main, new RegExp(`<section[^>]*id="${target}"`));
        }
      }
      if (section === "contact") assert.match(main, /id="faq"/);
      else assert.doesNotMatch(main, /id="(?:faq|about-faq-title)"/);
      if (locale === "en" && section === "programs") {
        assert.match(main, /aria-label="Program filters"/);
        const rows = [...main.matchAll(/class="prog-row[^"]*" href="\/en\/programs\/([\w-]+)"/g)].map((m) => m[1]);
        assert.deepEqual(rows, ["study", "chip-design", "process-device", "technical-workshop", "industry-visit"]);
      }
      // the gallery shows the fallback mosaic until data/gallery.json has published events, then the event cards
      if (locale === "en" && section === "gallery") assert.match(main, /aria-label="(?:View details for Jeju Technical Workshop|Open album: [^"]+)"/);
      if (locale === "en" && section === "news") {
        assert.match(main, /aria-label="Search news"/);
        assert.match(main, /Circuit Design and Process &amp; Device run in parallel Friday 16:00–18:00 and Saturday 11:00–13:00\./);
      }
    }
  }

  // programs → chip design (the list of projects) → the MyChip project; the old address leads to the project
  for (const locale of ["en", "ko"]) {
    const moved = await fetch(`${baseUrl}/${locale}/projects`, { redirect: "manual" });
    assert.equal(moved.status, 308);
    assert.equal(new URL(moved.headers.get("location"), baseUrl).pathname, `/${locale}/programs/chip-design/mychip-2026-fall`);

    const list = await fetch(`${baseUrl}/${locale}/programs/chip-design`);
    assert.equal(list.status, 200);
    const listMain = (await list.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0];
    assert.equal((listMain.match(/<h1\b/g) ?? []).length, 1);
    assert.match(listMain, new RegExp(`class="prog-row[^"]*" href="/${locale}/programs/chip-design/mychip-2026-fall"`));
    assert.doesNotMatch(listMain, /<article class="pj-card"/);
    for (const missing of ["chip-design/nope", "study/mychip-2026-fall"]) assert.equal((await fetch(`${baseUrl}/${locale}/programs/${missing}`)).status, 404, missing);

    const page = await fetch(`${baseUrl}/${locale}/programs/chip-design/mychip-2026-fall`);
    assert.equal(page.status, 200);
    const document = await page.text();
    const header = document.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
    assert.match(header, new RegExp(`<a(?=[^>]*href="/${locale}/programs")(?=[^>]*aria-current="page")[^>]*>`));
    assert.doesNotMatch(header, new RegExp(`href="/${locale}/projects"`));
    const main = document.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0];
    assert.equal((main.match(/<h1\b/g) ?? []).length, 1);
    assert.match(main, new RegExp(`href="/${locale}/programs/process-device"`));
    assert.match(main, new RegExp(`href="/${locale}/programs/chip-design"`), "a way back to the list");
    // six chip cards, both figures, and none of what must stay off the page
    assert.equal((main.match(/<article class="pj-card"/g) ?? []).length, 6);
    assert.equal((main.match(/<svg class="pj-svg"/g) ?? []).length, 2);
    assert.equal((main.match(/<svg class="pj-svg pj-svg--card"/g) ?? []).length, 6, "one block diagram per card");
    // block diagrams only: no cell names, process-kit device names or transistor sizes
    assert.doesNotMatch(main, /nmos4|pmos4|p2res|PNPBJT|PIPCAP|P2RES|NDIODE|PDIODE|DFFPOSX|NAND2X|INVX|BUFX|\bw=\d|\bl=\d/i);
    assert.doesNotMatch(main, /circuit-team-0\d|SNU-SSC-Lab|github\.com|_top\b|TERNARY8_CHIP|census8_sop28|ssc30|@[\w.-]+\.(?:ac|com|kr)\b/);
    assert.match(main, locale === "ko" ? /팀원 3명/ : /3 members/);
    assert.match(main, /waiver/);
  }

  const koreanHomeResponse = await fetch(`${baseUrl}/ko`);
  assert.equal(koreanHomeResponse.status, 200);
  const koreanHome = await koreanHomeResponse.text();
  assert.match(koreanHome, /<html[^>]*\blang="ko"/i);
  assert.match(koreanHome, /<meta[^>]*\bproperty="og:locale"[^>]*\bcontent="ko_KR"[^>]*>/i);
  assert.match(koreanHome, /<meta name="description" content="서울대학교 반도체 학회 SNU SemiCon\. 배우고, 만들고, 연결하며 반도체의 내일을 설계합니다\."/i);
});
