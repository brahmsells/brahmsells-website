/* Builds the site into _site/, adding pages for current DDF listings.
   No dependencies: Node 22+.

   Setup incomplete  -> the normal site is published without listings.
   Download failed   -> the run fails and the last published site stays up.
                        js/listings.js hides listings once they are 24 hours old.
   Logs hold counts only: never logins and never listing details. */
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "_site");
const SITE = "https://brahmsells.com";
const API = process.env.DDF_API || "https://ddfapi.realtor.ca/odata/v1";
const TOKEN_URL = process.env.DDF_TOKEN_URL || "https://identity.crea.ca/connect/token";
const { DDF_USERNAME, DDF_PASSWORD } = process.env;
const DEST = (process.env.DDF_DESTINATION_ID || "").trim();
const LOGOS = ["svg", "png", "jpg"].map(x => `assets/lpt-realty-logo.${x}`);

// The areas on brahmsells.com, listed first. Every other town in the feed follows.
const FEATURED = ["Edmonton", "Sherwood Park", "St. Albert", "Spruce Grove", "Stony Plain", "Leduc", "Beaumont", "Fort Saskatchewan"];
const CITY_ALIASES = { "saint albert": "St. Albert", "st albert": "St. Albert", "ft. saskatchewan": "Fort Saskatchewan" };

const read = f => readFile(path.join(ROOT, f), "utf8");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => "$" + Math.round(n).toLocaleString("en-CA");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/* Setup -------------------------------------------------------------------- */
async function terms() {
  const text = (await read("tools/ddf/crea-terms.txt")).split(/\r?\n/).filter(l => !l.startsWith("#")).join("\n");
  const part = name => {
    const body = (text.match(new RegExp(`\\[${name}\\]([\\s\\S]*?)(?=\\n\\[[A-Z]+\\]|$)`)) || [])[1]?.trim() || "";
    return !body || body.includes("PASTE HERE") ? null : body;
  };
  return { trademarks: part("TRADEMARKS"), liability: part("LIABILITY"), copyright: part("COPYRIGHT") };
}

/* DDF Web API --------------------------------------------------------------- */
let token = null, tokenUntil = 0;
async function getToken() {
  if (token && Date.now() < tokenUntil) return token;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    signal: AbortSignal.timeout(60000),
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: DDF_USERNAME, client_secret: DDF_PASSWORD, scope: "DDFApi_Read" })
  });
  if (!res.ok) throw new Error(`Sign-in to DDF failed (HTTP ${res.status}). Check the two secrets and that the feed is Active.`);
  const body = await res.json();
  token = body.access_token;
  tokenUntil = Date.now() + (Math.max(300, body.expires_in || 3600) - 240) * 1000;
  return token;
}
async function get(url) {
  if (new URL(url).origin !== new URL(API).origin) throw new Error("Unexpected address in a DDF response");
  for (let attempt = 1; ; attempt++) {
    let status = "no response";
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${await getToken()}` }, signal: AbortSignal.timeout(120000) });
      if (res.ok) return await res.json();
      status = `HTTP ${res.status}`;
      if (res.status === 401) token = null;
      else if (res.status < 500 && res.status !== 408 && res.status !== 429) attempt = 99;
    } catch (e) {
      if (/Sign-in/.test(e.message)) throw e;
    }
    if (attempt >= 5) throw new Error(`DDF request failed (${status}): ${new URL(url).pathname}`);
    await sleep(2000 * 2 ** attempt);
  }
}
async function all(url) {
  const rows = [];
  for (let next = url; next;) {
    const page = await get(next);
    rows.push(...(page.value || []));
    next = page["@odata.nextLink"];
  }
  return rows;
}
async function byKeys(resource, field, keys) {
  const rows = [];
  for (const group of chunk(keys, 50)) {
    const filter = `${field} in (${group.map(k => `'${String(k).replace(/'/g, "''")}'`).join(",")})`;
    rows.push(...await all(`${API}/${resource}?$top=100&$filter=${encodeURIComponent(filter)}`));
  }
  return rows;
}

/* One feed record -> what the site shows, or a reason it is left out --------- */
const https = u => {
  if (!u) return null;
  try {
    const url = new URL(/^https?:/i.test(u) ? u : "https://" + String(u).replace(/^\/+/, ""));
    url.protocol = "https:";
    return url.href;
  } catch { return null; }
};
const realtorCa = u => { const h = https(u); return h && /(^|\.)realtor\.ca$/.test(new URL(h).hostname) ? h : null; };
const list = v => (Array.isArray(v) ? v : v ? [v] : []).filter(x => typeof x === "string" || typeof x === "number");

function toHome(p, offices) {
  if (!/^\d+$/.test(String(p.ListingKey))) return "bad key";
  if (p.InternetEntireListingDisplayYN === false) return "seller opted out of internet display";
  if (p.PropertySubType && p.PropertySubType !== "Single Family") return "not Single Family";
  if (!(p.ListPrice > 0)) return "no sale price";
  const url = realtorCa(p.ListingURL);
  if (!url) return "no REALTOR.ca link";
  const brokers = [p.ListOfficeKey, p.CoListOfficeKey, p.CoListOfficeKey2, p.CoListOfficeKey3].filter(Boolean).map(k => offices.get(String(k)));
  if (!brokers[0]) return "no listing brokerage name";

  const raw = String(p.City || "").trim();
  const city = CITY_ALIASES[raw.toLowerCase()] || FEATURED.find(f => f.toLowerCase() === raw.toLowerCase()) || raw || "Other areas";
  const photos = (Array.isArray(p.Media) ? p.Media : [])
    .filter(m => m?.MediaURL && (!m.MediaCategory || /photo/i.test(m.MediaCategory)))
    .sort((a, b) => (b.PreferredPhotoYN === true) - (a.PreferredPhotoYN === true) || (a.Order ?? 999) - (b.Order ?? 999))
    .map(m => https(m.MediaURL)).filter(Boolean);
  const kind = p.CommonInterest === "Condo/Strata" ? "Condo" : list(p.StructureType)[0] || "Home";
  const area = p.AboveGradeFinishedArea || p.LivingArea;
  const units = String((p.AboveGradeFinishedArea ? p.AboveGradeFinishedAreaUnits : p.LivingAreaUnits) || "").toLowerCase();
  const sqft = area > 0 ? Math.round(/met/.test(units) ? area * 10.7639 : /feet|sq/.test(units) ? area : 0) : 0;
  return {
    key: String(p.ListingKey), mls: p.ListingId, url, price: p.ListPrice, city, photos, kind, sqft,
    hood: String(p.SubdivisionName || p.CityRegion || "").trim(),
    address: p.InternetAddressDisplayYN === false ? "Address available on request" : String(p.UnparsedAddress || "").trim() || "Address available on request",
    beds: p.BedroomsTotal || 0, baths: p.BathroomsTotalInteger || 0,
    brokers: [...new Set(brokers.filter(Boolean))],
    remarks: String(p.PublicRemarks || "").trim(),
    facts: [
      ["Built", p.YearBuilt], ["Parking", p.ParkingTotal ? `${p.ParkingTotal} spaces` : ""],
      ["Garage and parking", list(p.ParkingFeatures).join(", ")], ["Basement", list(p.Basement).join(", ")],
      ["Style", list(p.ArchitecturalStyle).join(", ")], ["Heating", list(p.Heating).join(", ")], ["Cooling", list(p.Cooling).join(", ")],
      ["Lot", p.LotSizeArea ? `${p.LotSizeArea} ${p.LotSizeUnits || ""}`.trim() : p.LotSizeDimensions],
      ["Condo or HOA fee", p.AssociationFee ? `${money(p.AssociationFee)} ${p.AssociationFeeFrequency || ""}`.trim() : ""]
    ].filter(([, v]) => v)
  };
}

/* Pages: header, menu and footer come from notes.html so they always match --- */
const rooted = html => html.replace(/\b(href|src)="(?!https?:|#|\/|tel:|sms:|mailto:|data:)/g, '$1="/');
function shell(tpl, { title, description, url, main, attrs = "", index = true }) {
  // Function replacements: listing text may contain "$" (prices)
  return rooted(tpl)
    .replace(/<html[^>]*>/, () => `<html lang="en-CA"${attrs}>`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>${index ? "" : '\n  <meta name="robots" content="noindex">'}`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(description))
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + esc(title))
    .replace("</head>", () => `  <link rel="stylesheet" href="/css/listings.css">\n</head>`)
    .replace(/<main id="main">[\s\S]*?<\/main>/, () => `<main id="main">\n${main}\n</main>`)
    .replace("</body>", () => `<script src="/js/listings.js" defer></script>\n</body>`);
}
const badge = url => `<a class="powered" href="${esc(url)}" target="_blank" rel="noopener"><img src="https://www.realtor.ca/images/en-ca/powered_by_realtor.svg" width="125" alt="Powered by REALTOR.ca: view this listing on REALTOR.ca"></a>`;
const para = s => s.split(/\n\s*\n/).map(x => `<p>${esc(x.trim())}</p>`).join("\n");
const facts = h => [h.beds && `${h.beds} bed`, h.baths && `${h.baths} bath`, h.sqft && `${h.sqft.toLocaleString("en-CA")} sq ft`, h.kind].filter(Boolean).join(" · ");
const updated = d => new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Edmonton" }).format(d).replace(/\.$/, "");

const gate = t => `
  <noscript><section class="section room-light ddf-top"><div class="wrap"><p>Please turn on JavaScript to accept the listing terms and view homes for sale.</p></div></section></noscript>
  <section class="section room-light ddf-top ddf-gate" aria-labelledby="gate-title">
    <div class="wrap">
      <h1 id="gate-title" tabindex="-1">Before you see the listings</h1>
      <p>Please read and accept these terms. You'll only be asked once on this device.</p>
      <div class="ddf-terms" tabindex="0" role="region" aria-label="Listing terms of use">${t}</div>
      <button class="button" type="button" id="ddf-agree">I agree, show the homes</button>
      <p class="fine"><a class="link" href="/">No thanks, back to the site</a></p>
    </div>
  </section>
  <section class="section room-light ddf-top ddf-stale" hidden><div class="wrap"><h1>Listings are being refreshed</h1><p>Current homes will be back shortly. Need something now? Text Brahm at <a class="link" href="sms:+15879870803">587-987-0803</a>.</p></div></section>`;

const termsHtml = t => `
<h2>Trademarks</h2>${para(t.trademarks)}
<h2>Accuracy</h2>${para(t.liability)}
<h2>Who operates this website</h2><p>This website is operated by Brahm Josan, a real estate associate with LPT Realty and a member of The Canadian Real Estate Association.</p>
<h2>Copyright and permitted use</h2>${para(t.copyright)}
<h2>Your privacy</h2><p>When you open a listing, your browser sends the listing number, this site's feed number, a random identifier and the page address to CREA's analytics service. Listing photos and the REALTOR.ca logo load from REALTOR.ca's servers. As with any website, those services can see your IP address.</p>`;

function homePage(tpl, h, t, built) {
  const title = `${h.address}, ${h.city}`;
  return shell(tpl, {
    title: `${title} | Listed by ${h.brokers[0]}`,
    description: `${money(h.price)}. ${facts(h)}. Listed by ${h.brokers.join(" and ")}.`,
    url: `${SITE}/homes/${h.key}.html`,
    attrs: ` class="ddf-locked" data-built="${built.toISOString()}" data-dest="${esc(DEST)}" data-listing="${h.key}"`,
    main: gate(t) + `
  <article class="section room-light ddf-top ddf">
    <div class="wrap">
      <p class="fine"><a class="link" href="/listings.html">All homes for sale</a></p>
      <header class="ddf-head">
        <div><h1>${esc(h.address)}</h1><p class="quiet">${esc([h.hood, h.city].filter(Boolean).join(", "))}</p></div>
        <div><p class="ddf-price">${money(h.price)}</p><p>${esc(facts(h))}</p></div>
      </header>
      <div class="ddf-credit"><p>Listed by <strong>${esc(h.brokers.join(" and "))}</strong><br><span class="fine">MLS® number ${esc(h.mls)}</span></p>${badge(h.url)}</div>
      ${h.photos.length ? `<div class="ddf-photos" tabindex="0" role="region" aria-label="Photos, scroll sideways">${h.photos.map((u, i) => `<img src="${esc(u)}" alt="Listing photo ${i + 1} of ${h.photos.length}"${i ? ' loading="lazy"' : ""} decoding="async">`).join("")}</div>` : ""}
      <div class="ddf-body">
        <div>${h.remarks ? `<h2>About this home</h2>${para(h.remarks)}` : ""}</div>
        ${h.facts.length ? `<dl>${h.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      </div>
      <p class="fine">Updated ${esc(updated(built))}. <a href="/listing-terms.html">Listing terms</a></p>
    </div>
  </article>
  <section class="section ddf-ask"><div class="wrap"><h2>Questions about buying?</h2><p>Brahm Josan is a real estate associate with LPT Realty. If you're already working with a brokerage, please speak with them.</p><p><a class="button" href="sms:+15879870803">Text Brahm</a></p></div></section>`
  });
}

function searchPage(tpl, cities, hoods, t, built) {
  const prices = [250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 900, 1000, 1250, 1500, 2000];
  const options = prices.map(p => `<option value="${p * 1000}">${money(p * 1000)}</option>`).join("");
  const counts = n => Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${i + 1}+</option>`).join("");
  return shell(tpl, {
    title: "Homes for sale in Greater Edmonton | Brahm Josan, LPT Realty",
    description: "Browse homes for sale in Edmonton, Sherwood Park, St. Albert, Spruce Grove, Stony Plain, Leduc, Beaumont and Fort Saskatchewan.",
    url: `${SITE}/listings.html`,
    attrs: ` class="ddf-locked" data-built="${built.toISOString()}" data-dest="${esc(DEST)}"`,
    main: gate(t) + `
  <section class="section room-light ddf-top ddf" aria-labelledby="ddf-title">
    <div class="wrap">
      <h1 id="ddf-title">Homes for sale</h1>
      <form class="ddf-filters" id="ddf-filters">
        <div class="field"><label for="f-area">Area</label><select id="f-area" name="area"><option value="">All areas</option>${cities.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join("")}</select></div>
        <div class="field"><label for="f-hood">Neighbourhood</label><input id="f-hood" name="hood" list="hoods" autocomplete="off" placeholder="Any"><datalist id="hoods">${[...hoods].sort().filter(Boolean).map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>
        <div class="field"><label for="f-min">Price from</label><select id="f-min" name="min"><option value="">Any</option>${options}</select></div>
        <div class="field"><label for="f-max">Price to</label><select id="f-max" name="max"><option value="">Any</option>${options}</select></div>
        <div class="field"><label for="f-beds">Bedrooms</label><select id="f-beds" name="beds"><option value="">Any</option>${counts(5)}</select></div>
        <div class="field"><label for="f-baths">Bathrooms</label><select id="f-baths" name="baths"><option value="">Any</option>${counts(4)}</select></div>
        <div class="field"><label for="f-sort">Sort by</label><select id="f-sort" name="sort"><option value="up">Price, low to high</option><option value="down">Price, high to low</option></select></div>
      </form>
      <p class="ddf-count" role="status" id="ddf-count">Loading homes…</p>
      <ul class="ddf-grid" id="ddf-grid"></ul>
      <button class="button" type="button" id="ddf-more" hidden>Show more homes</button>
      <p class="fine">Shows homes from brokerages that share listings through REALTOR.ca DDF®, not every home on the market. Updated ${esc(updated(built))}. <a href="/listing-terms.html">Listing terms</a></p>
    </div>
  </section>`
  });
}

/* Build ---------------------------------------------------------------------- */
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const f of await readdir(ROOT)) {
  if (/^(\.git|\.github|_site|tools|node_modules|README\.md)$/.test(f)) continue;
  await cp(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
}

const t = await terms();
const logo = LOGOS.find(l => existsSync(path.join(ROOT, l)));
const missing = [
  !DDF_USERNAME && "secret DDF_USERNAME", !DDF_PASSWORD && "secret DDF_PASSWORD",
  !/^\d+$/.test(DEST) && "variable DDF_DESTINATION_ID (numbers only)",
  !logo && "LPT Realty logo at assets/lpt-realty-logo.svg (or .png, .jpg)",
  !(t.trademarks && t.liability && t.copyright) && "the three CREA notices in tools/ddf/crea-terms.txt"
].filter(Boolean);

if (missing.length) {
  console.log(`::warning::Site built WITHOUT listings. Still needed: ${missing.join("; ")}`);
} else {
  const built = new Date();
  const master = await all(`${API}/Property/PropertyReplication()?$select=ListingKey,ModificationTimestamp`);
  const keys = [...new Set(master.map(r => String(r.ListingKey)))];
  if (!keys.length) throw new Error("The feed returned no listings. Keeping the last published site.");
  const records = new Map((await byKeys("Property", "ListingKey", keys)).map(p => [String(p.ListingKey), p]));
  const officeKeys = [...new Set([...records.values()].flatMap(p => [p.ListOfficeKey, p.CoListOfficeKey, p.CoListOfficeKey2, p.CoListOfficeKey3]).filter(Boolean).map(String))];
  const offices = new Map((await byKeys("Office", "OfficeKey", officeKeys)).map(o => [String(o.OfficeKey), String(o.OfficeName || "").trim()]));

  const homes = [], skipped = {};
  for (const p of records.values()) {
    const h = toHome(p, offices);
    if (typeof h === "string") skipped[h] = (skipped[h] || 0) + 1; else homes.push(h);
  }
  console.log(`Feed: ${keys.length} listings, ${records.size} downloaded, ${homes.length} published`);
  for (const [why, n] of Object.entries(skipped)) console.log(`  left out, ${why}: ${n}`);
  if (records.size < keys.length * 0.95) throw new Error("Too many listings failed to download. Keeping the last published site.");
  if (homes.length < records.size * 0.5) throw new Error("More than half the listings were left out, so something is wrong. Keeping the last published site.");
  console.log(`  without photos: ${homes.filter(h => !h.photos.length).length}`);

  const perCity = new Map();
  homes.forEach(h => perCity.set(h.city, (perCity.get(h.city) || 0) + 1));
  for (const c of FEATURED) {
    console.log(`  ${c}: ${perCity.get(c) || 0}`);
    if (!perCity.get(c)) console.log(`::warning::No listings found for ${c}. Check how the feed spells it.`);
  }
  const others = [...perCity.keys()].filter(c => !FEATURED.includes(c)).sort((a, b) => a.localeCompare(b));
  console.log(`  other towns: ${others.map(c => `${c} ${perCity.get(c)}`).join(", ") || "none"}`);
  const cities = [...FEATURED.filter(c => perCity.has(c)), ...others];
  const hoods = [...new Set(homes.map(h => h.hood))];
  const hoodAt = new Map(hoods.map((x, i) => [x, i])), cityAt = new Map(cities.map((x, i) => [x, i]));

  const tpl = await read("notes.html");
  await mkdir(path.join(OUT, "homes"));
  const save = (f, s) => writeFile(path.join(OUT, f), s);
  const tHtml = termsHtml(t);
  for (const group of chunk(homes, 100)) await Promise.all(group.flatMap(h => [
    save(`homes/${h.key}.html`, homePage(tpl, h, tHtml, built)),
    save(`homes/${h.key}.json`, JSON.stringify({ a: h.address, c: [h.hood, h.city].filter(Boolean).join(", "), p: money(h.price), f: facts(h), i: h.photos[0] || "", b: h.brokers.join(" and "), u: h.url }))
  ]));
  // The search index has no addresses, photos, descriptions or brokerages
  await save("homes/index.json", JSON.stringify({ hoods, rows: homes.map(h => [h.key, cityAt.get(h.city), hoodAt.get(h.hood), h.price, h.beds, h.baths]) }));
  await save("listings.html", searchPage(tpl, cities, hoods, tHtml, built));
  await save("listing-terms.html", shell(tpl, { title: "Listing terms of use | Brahm Josan, LPT Realty", description: "Terms for viewing REALTOR.ca DDF® listings on brahmsells.com.", url: `${SITE}/listing-terms.html`, main: `<section class="section room-light ddf-top"><div class="wrap ddf-terms-page"><h1>Listing terms of use</h1>${tHtml}</div></section>` }));

  // Link the listings from the home page, and show the brokerage logo on every page
  const js = path.join(OUT, "js/site.js");
  const before = await readFile(js, "utf8");
  const after = before.replace('idxUrl: "",', 'idxUrl: "/listings.html",');
  if (before === after) console.log("::warning::Could not set idxUrl in js/site.js, so the home page has no listings link.");
  await writeFile(js, after);
  const mark = `<p class="ddf-broker"><img src="/${logo}" alt="LPT Realty" width="150" loading="lazy"></p>`;
  const pages = (await readdir(OUT)).filter(f => f.endsWith(".html")).concat((await readdir(path.join(OUT, "homes"))).filter(f => f.endsWith(".html")).map(f => `homes/${f}`));
  for (const f of pages) {
    const html = await readFile(path.join(OUT, f), "utf8");
    if (!html.includes('<div class="foot-legal fine">')) throw new Error(`No footer found in ${f.startsWith("homes/") ? "a listing page" : f}`);
    await save(f, html
      .replace('<div class="foot-legal fine">', () => `<div class="foot-legal fine">\n      ${mark}`)
      .replace("Or browse every listing on the MLS® System", "Or browse homes for sale now"));
  }
  const map = path.join(OUT, "sitemap.xml");
  await writeFile(map, (await readFile(map, "utf8")).replace("</urlset>", `<url><loc>${SITE}/listings.html</loc></url></urlset>`));
  // A polite request only: robots.txt does not stop a scraper that ignores it
  await writeFile(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /homes/*.json\n\n${["GPTBot", "CCBot", "ClaudeBot", "Google-Extended", "Bytespider", "PerplexityBot", "Applebot-Extended", "meta-externalagent", "Amazonbot"].map(b => `User-agent: ${b}`).join("\n")}\nDisallow: /homes/\nDisallow: /listings.html\n\nSitemap: ${SITE}/sitemap.xml\n`);
}
console.log("Built _site");
