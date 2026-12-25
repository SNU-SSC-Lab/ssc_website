import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { get } from "node:http";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";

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
  assert.match(englishHome, /<meta name="description" content="SNU SemiCon \(SSC\) is Seoul National University&#x27;s semiconductor club, exploring semiconductor design, AI hardware, circuit design, research projects, and industry collaboration\."/i);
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
  assert.match(koreanHome, /<meta name="description" content="서울대학교 반도체 동아리 SNU SemiCon\(SSC\)\. 반도체 설계, AI 반도체, 회로 설계, 연구 프로젝트 및 산학 활동을 진행하는 서울대학교 학생 커뮤니티입니다\."/i);

  await verifySeo(baseUrl);
});

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
}

// fetch cannot set Host, so ask with node:http
async function requestAsHost(baseUrl, path, host) {
  const request = get(new URL(path, baseUrl), { headers: { host } });
  const [response] = await once(request, "response");
  response.resume();
  return { status: response.statusCode, location: response.headers.location };
}

async function verifySeo(baseUrl) {
  for (const path of ["/", "/ko", "/en/gallery?from=old", "/sitemap.xml"]) {
    const moved = await requestAsHost(baseUrl, path, "ssc-website-black.vercel.app");
    assert.equal(moved.status, 308, path);
    assert.equal(new URL(moved.location).href, `https://www.snussc.com${path}`);
  }
  for (const host of ["www.snussc.com", "ssc-website-git-branch-ssc.vercel.app"]) {
    assert.equal((await requestAsHost(baseUrl, "/ko", host)).status, 200, `${host} is not redirected`);
  }

  const production = "https://www.snussc.com";
  const sections = ["", "/about", "/programs", "/schedule", "/gallery", "/news", "/members", "/contact"];
  const programs = ["study", "chip-design", "chip-design/mychip-2026-fall", "process-device", "technical-workshop", "industry-visit"];
  const paths = [...["ko", "en"].flatMap((locale) => [
    ...sections.map((section) => `/${locale}${section}`),
    ...programs.map((slug) => `/${locale}/programs/${slug}`),
  ])];
  const titles = new Set();
  const descriptions = new Set();
  const hasSocialImage = existsSync(new URL("../public/og-image.png", import.meta.url));

  for (const path of paths) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 200, path);
    assert.doesNotMatch(response.headers.get("x-robots-tag") ?? "", /noindex|nofollow/i);
    const html = await response.text();
    const titleTags = [...html.matchAll(/<title>(.*?)<\/title>/g)];
    assert.equal(titleTags.length, 1, `${path}: exactly one title`);
    const title = titleTags[0][1];
    assert.ok(!titles.has(title), `${path}: unique title`);
    titles.add(title);
    const tags = [...html.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => attributes(tag));
    const meta = (name) => tags.filter((tag) => tag.name === name || tag.property === name).map((tag) => tag.content);
    const description = meta("description");
    assert.equal(description.length, 1, `${path}: exactly one description`);
    assert.ok(description[0].length > 10);
    assert.ok(!descriptions.has(description[0]), `${path}: unique description`);
    descriptions.add(description[0]);
    assert.deepEqual(meta("og:title"), [title]);
    assert.deepEqual(meta("og:description"), description);
    assert.deepEqual(meta("twitter:title"), [title]);
    assert.deepEqual(meta("twitter:description"), description);
    const canonical = `${production}${path}`;
    const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag));
    assert.deepEqual(links.filter((link) => link.rel === "canonical").map((link) => link.href), [canonical]);
    assert.deepEqual(meta("og:url"), [canonical]);
    assert.deepEqual(meta("og:site_name"), ["SNU SemiCon"]);
    assert.deepEqual(meta("og:type"), ["website"]);
    assert.match(meta("robots").join(","), /index, follow/);
    assert.doesNotMatch(meta("robots").join(","), /noindex|nofollow/);
    const locale = path.startsWith("/en") ? "en" : "ko";
    const suffix = path.slice(3);
    assert.deepEqual(meta("og:locale"), [locale === "ko" ? "ko_KR" : "en_US"]);
    assert.deepEqual(meta("og:locale:alternate"), [locale === "ko" ? "en_US" : "ko_KR"]);
    const alternates = Object.fromEntries(links.filter((link) => link.rel === "alternate" && (link.hrefLang ?? link.hreflang)).map((link) => [link.hrefLang ?? link.hreflang, link.href]));
    assert.deepEqual(alternates, {
      ko: `${production}/ko${suffix}`, en: `${production}/en${suffix}`,
      ...(suffix === "" ? { "x-default": production } : {}),
    });
    assert.ok(links.some((link) => link.rel === "icon" && link.href.startsWith("/favicon.ico")));
    assert.ok(links.some((link) => link.rel === "icon" && link.href.startsWith("/icon.png")));
    assert.ok(links.some((link) => link.rel === "apple-touch-icon" && link.href.startsWith("/apple-icon.png")));
    assert.deepEqual(meta("og:image"), hasSocialImage ? [`${production}/og-image.png`] : []);
    assert.deepEqual(meta("twitter:card"), [hasSocialImage ? "summary_large_image" : "summary"]);

    const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(jsonLd.length, 1);
    const [website, organization] = JSON.parse(jsonLd[0][1])["@graph"];
    assert.equal(website["@type"], "WebSite");
    assert.equal(website.name, "SNU SemiCon", "the site name Google shows");
    assert.equal(website.url, `${production}/`);
    assert.equal(organization["@type"], "Organization");
    assert.equal(organization.name, "SNU SemiCon");
    assert.equal(organization.url, production);
    assert.deepEqual(organization.sameAs, ["https://www.instagram.com/snu.ssc/"]);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${path}: one H1`);
  }

  const gallery = JSON.parse(readFileSync(new URL("../data/gallery.json", import.meta.url), "utf8"));
  const albums = ["ko", "en"].flatMap((locale) => gallery.events.map((event) => ({ locale, event, path: `/${locale}/gallery/${event.slug}` })));
  for (const { locale, event, path } of albums) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    const tags = [...html.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => attributes(tag));
    const meta = (name) => tags.filter((tag) => tag.name === name || tag.property === name).map((tag) => tag.content);
    const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag));
    assert.deepEqual(links.filter((link) => link.rel === "canonical").map((link) => link.href), [`${production}${path}`]);
    assert.deepEqual(meta("og:url"), [`${production}${path}`]);
    const alternates = Object.fromEntries(links.filter((link) => link.rel === "alternate" && (link.hrefLang ?? link.hreflang)).map((link) => [link.hrefLang ?? link.hreflang, link.href]));
    assert.deepEqual(alternates, { ko: `${production}/ko/gallery/${event.slug}`, en: `${production}/en/gallery/${event.slug}` });
    const cover = event.photos.find((photo) => photo.id === event.cover) ?? event.photos[0];
    assert.deepEqual(meta("og:image"), [`${production}${cover.src}`], path);
    assert.deepEqual(meta("twitter:card"), ["summary_large_image"]);
    assert.equal(meta("description").length, 1);
    if (locale === "en" && !event.description?.en) assert.match(meta("description")[0], /^Photos from /, path);
    assert.doesNotMatch(meta("robots").join(","), /noindex/);
  }
  const schedule = await (await fetch(`${baseUrl}/ko/schedule`)).text();
  assert.match(schedule, /<link[^>]*rel="alternate"[^>]*type="text\/calendar"[^>]*href="[^"]*\/schedule\.ics"/);

  for (const [language, target] of [["ko-KR,ko;q=0.9", "/ko"], ["en-US,en;q=0.9", "/en"], ["", "/en"]]) {
    const root = await fetch(`${baseUrl}/`, { redirect: "manual", headers: { "accept-language": language } });
    assert.equal(root.status, 307, "/ redirects temporarily, so neither locale replaces it in search");
    assert.equal(new URL(root.headers.get("location"), baseUrl).pathname, target);
  }

  const robotsResponse = await fetch(`${baseUrl}/robots.txt`);
  assert.equal(robotsResponse.status, 200);
  const robots = await robotsResponse.text();
  assert.match(robots, /User-Agent: \*/i);
  assert.match(robots, /Allow: \/\s/);
  assert.match(robots, /Sitemap: https:\/\/www\.snussc\.com\/sitemap\.xml/);
  assert.doesNotMatch(robots, /Disallow: \/\s/);

  const sitemapResponse = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemapResponse.status, 200);
  const sitemap = await sitemapResponse.text();
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => entry);
  const indexed = [...paths, ...albums.map(({ path }) => path)];
  assert.equal(entries.length, indexed.length);
  assert.deepEqual(entries.map((entry) => entry.match(/<loc>(.*?)<\/loc>/)[1]).sort(), indexed.map((path) => `${production}${path}`).sort());
  for (const entry of entries) {
    assert.match(entry, /<lastmod>\d{4}-\d{2}-\d{2}/);
    assert.match(entry, /<changefreq>(weekly|monthly|yearly)<\/changefreq>/);
    assert.match(entry, /<xhtml:link rel="alternate" hreflang="ko"/);
    assert.match(entry, /<xhtml:link rel="alternate" hreflang="en"/);
  }

  for (const [path, size] of [["/icon.png", 96], ["/apple-icon.png", 180]]) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 200);
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  const favicon = await fetch(`${baseUrl}/favicon.ico`);
  assert.equal(favicon.status, 200);
  const ico = Buffer.from(await favicon.arrayBuffer());
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 5);
  assert.equal((await fetch(`${baseUrl}/images/brand/logo-letter-alpha.png`)).status, 200);
  for (const path of ["/fr", "/ko/programs/missing", "/en/programs/missing"]) {
    assert.equal((await fetch(`${baseUrl}${path}`)).status, 404, `${path}: invalid routes stay 404`);
  }
}
