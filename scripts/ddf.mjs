// Pulls Greater Edmonton listings from the REALTOR.ca DDF® Web API and writes
// data/listings.json for homes.html. Runs every hour on GitHub Actions
// (.github/workflows/listings.yml). Node 20+, no packages.
//
// Credentials come only from the repository secrets DDF_USERNAME and
// DDF_PASSWORD (the data feed's username and password). They are never
// written to a file or printed.
//
// Display rules this file supports (CREA DDF® terms): every listing keeps its
// listing brokerage name and its REALTOR.ca link, data is refreshed at least
// every 24 hours, and listings that may not be shown online are left out.

import { writeFile, readFile, mkdir } from "node:fs/promises";
import path from "node:path";

const TOKEN_URL = "https://identity.crea.ca/connect/token";
const API = "https://ddfapi.realtor.ca/odata/v1";

// Communities shown on the site. Edit this list to change the area.
const CITIES = [
  "Edmonton", "St. Albert", "Sherwood Park", "Strathcona County", "Spruce Grove",
  "Stony Plain", "Leduc", "Beaumont", "Fort Saskatchewan", "Devon", "Morinville"
];
// The site shows only two kinds of homes (Brahm finds the rest):
//  - New builds: built this year or last, or described as new construction.
//  - Best value: price per square foot at least VALUE_GAP below the median for
//    similar homes (same city, condo or house, same bedroom count) in the feed.
const KEEP_NEW = 150, KEEP_VALUE = 150, VALUE_GAP = 0.15, MAX_GAP = 0.45, MIN_PRICE = 150000, MIN_GROUP = 8;
// Special sales that only look cheap: mobile homes on rented land, part interests, court sales.
const SPECIAL = /\b(mobile home|manufactured home|modular home|pad rent|lot rent|site rent|land lease|leased land|judicial sale|court ordered|1\/2 interest|half interest|50% interest|undivided interest|fractional|co-?op(erative)? (unit|share)|life lease|rent to own)\b/i;
// Safety limit on how many records one run reads.
const MAX_READ = 10000;

// Written into the published copy of the site only (_site/), never saved in this project.
const OUT = process.env.LISTINGS_OUT || new URL("../_site/data/listings.json", import.meta.url).pathname;

const { DDF_USERNAME: id, DDF_PASSWORD: secret } = process.env;
if (!id || !secret) {
  // Emergency stop: with either secret deleted, publish the site with no listings at all.
  const { mkdir: mk, writeFile: wf } = await import("node:fs/promises");
  const { dirname, join } = await import("node:path");
  const out = process.env.LISTINGS_OUT || new URL("../_site/data/listings.json", import.meta.url).pathname;
  await mk(dirname(out), { recursive: true });
  const empty = { updated: new Date().toISOString(), count: 0, listings: [] };
  await wf(out, JSON.stringify(empty));
  await wf(join(dirname(out), "featured.json"), JSON.stringify({ updated: empty.updated, collections: [] }));
  console.log("DDF secrets missing: publishing without listings.");
  process.exit(0);
}

function fail(msg) { console.error("::error::" + msg); process.exit(1); }

async function token() {
  const body = new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials", scope: "DDFApi_Read" });
  const r = await fetch(TOKEN_URL, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
  if (!r.ok) fail(`CREA sign-in was refused (HTTP ${r.status}). Check the feed is active and the secrets are correct.`);
  const j = await r.json();
  return j.access_token;
}

async function get(url, bearer) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" } });
    if (r.ok) return r.json();
    if (r.status === 429 || r.status >= 500) { await new Promise(res => setTimeout(res, 2000 * attempt)); continue; }
    const text = (await r.text()).slice(0, 300);
    throw new Error(`HTTP ${r.status} for ${url.replace(API, "")}: ${text}`);
  }
  throw new Error(`Gave up on ${url.replace(API, "")}`);
}

const q = s => `'${s.replace(/'/g, "''")}'`;
const cityFilter = CITIES.map(c => `City eq ${q(c)}`).join(" or ");
const FIELDS = [
  "ListingKey", "ListingId", "ListPrice", "UnparsedAddress", "UnitNumber", "StreetNumber", "StreetName", "StreetSuffix",
  "City", "StateOrProvince", "PostalCode", "SubdivisionName", "CityRegion", "BedroomsTotal", "BathroomsTotalInteger",
  "BathroomsPartial", "LivingArea", "LivingAreaUnits", "PropertySubType", "StandardStatus", "YearBuilt", "PublicRemarks",
  "ListOfficeKey", "ListingURL", "Latitude", "Longitude", "OriginalEntryTimestamp", "ModificationTimestamp",
  "InternetEntireListingDisplayYN", "AssociationFee", "AssociationFeeFrequency", "Media"
].join(",");

async function readProperties(bearer) {
  const start = `${API}/Property?$filter=${encodeURIComponent(`StateOrProvince eq 'Alberta' and (${cityFilter})`)}` +
    `&$orderby=${encodeURIComponent("OriginalEntryTimestamp desc")}&$top=100`;
  let url = `${start}&$select=${FIELDS}`;
  let rows = [];
  try {
    while (url && rows.length < MAX_READ) {
      const page = await get(url, bearer);
      rows = rows.concat(page.value || []);
      url = page["@odata.nextLink"] || null;
    }
  } catch (e) {
    // Some feeds reject $select with Media; fall back to the full record.
    if (rows.length) throw e;
    console.log("Retrying without $select:", e.message);
    url = start;
    while (url && rows.length < MAX_READ) {
      const page = await get(url, bearer);
      rows = rows.concat(page.value || []);
      url = page["@odata.nextLink"] || null;
    }
  }
  return rows;
}

async function officeNames(keys, bearer) {
  const names = {};
  const list = [...new Set(keys.filter(Boolean))];
  let i = 0;
  async function worker() {
    while (i < list.length) {
      const key = list[i++];
      try {
        const o = await get(`${API}/Office/${encodeURIComponent(key)}?$select=OfficeName`, bearer);
        names[key] = o.OfficeName || "";
      } catch { names[key] = ""; }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  return names;
}

function address(p) {
  if (p.UnparsedAddress) return p.UnparsedAddress.replace(/\s+/g, " ").trim();
  const street = [p.StreetNumber, p.StreetName, p.StreetSuffix].filter(Boolean).join(" ");
  return [p.UnitNumber ? `#${p.UnitNumber}` : "", street].filter(Boolean).join(" ");
}

function firstPhoto(p) {
  const m = (p.Media || []).filter(x => x && x.MediaURL);
  m.sort((a, b) => (b.PreferredPhotoYN === true) - (a.PreferredPhotoYN === true) || (a.Order ?? 999) - (b.Order ?? 999));
  return m.slice(0, 6).map(x => x.MediaURL);
}

function cleanUrl(u) {
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, "");
  try { const x = new URL(u); [...x.searchParams.keys()].filter(k => k.startsWith("utm_")).forEach(k => x.searchParams.delete(k)); return x.toString(); }
  catch { return ""; }
}

const bearer = await token();
const rows = await readProperties(bearer);
console.log(`Read ${rows.length} records from DDF.`);
if (!rows.length) {
  // Help diagnose an empty result: show which cities the feed does carry.
  try {
    const sample = await get(`${API}/Property?$top=50&$select=City,StateOrProvince`, bearer);
    const seen = [...new Set((sample.value || []).map(p => `${p.City} (${p.StateOrProvince})`))];
    console.log("No Greater Edmonton matches. Cities in a sample of the feed:", seen.join(", ") || "none");
  } catch (e) { console.log("Sample check failed:", e.message); }
}

const thisYear = new Date().getFullYear();
const NEW_WORDS = /\b(new construction|newly built|brand[- ]new (home|build|house|townhouse|condo|duplex)|new build|never (been )?lived in|builder'?s? warranty|new home warranty|to be built|under construction|pre-?construction)\b/i;
const sqft = p => !p.LivingArea ? 0 : (/met|m2|m²/i.test(p.LivingAreaUnits || "") ? p.LivingArea * 10.7639 : p.LivingArea);
// Compare like with like: apartments, attached homes (townhouses, duplexes) and detached houses.
const kind = p => {
  const text = `${p.UnparsedAddress || ""} ${p.PublicRemarks || ""}`;
  if (p.UnitNumber || /^#/.test(p.UnparsedAddress || "") || /\b(apartment|condo(minium)? unit|suite in (a|the) building)\b/i.test(text)) return "condo";
  if (/\b(town ?house|town ?home|row ?house|half[- ]duplex|duplex|attached home|villa)\b/i.test(text)) return "attached";
  return "house";
};
const group = p => `${p.City}|${kind(p)}|${Math.min(p.BedroomsTotal ?? 0, 4)}`;

// Residential only (Brahm is a residential real estate associate). CREA's DDF® gives each listing a
// PropertySubType: only "Single Family" (houses, townhouses, duplexes, condos) is kept. Commercial,
// business, industrial, office, retail, farm, vacant land, parking, recreational and multi-family
// buildings are all left out. A listing with no type is left out too.
const RESIDENTIAL = /^single[- ]family$/i;
const COMMERCIAL_WORDS = /\b(business for sale|commercial (property|building|space|unit)|industrial (property|building|bay|unit|land)|warehouse (for sale|space)|retail (space|unit|bay)|office (space|building)|restaurant for sale|franchise|investment property with \d{2,} units|shop space|bay for (sale|lease)|zoned (commercial|industrial)|cm\d? zoning)\b/i;
const typeCount = {};
rows.forEach(p => { const t = p.PropertySubType || "(none)"; typeCount[t] = (typeCount[t] || 0) + 1; });
console.log("Property types in the feed: " + Object.entries(typeCount).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
const eligible = rows
  .filter(p => RESIDENTIAL.test((p.PropertySubType || "").trim()) && !COMMERCIAL_WORDS.test(p.PublicRemarks || ""))
  .filter(p => p.InternetEntireListingDisplayYN !== false)
  .filter(p => !p.StandardStatus || /active/i.test(p.StandardStatus))
  .filter(p => p.ListPrice > 0 && p.ListingURL);

// Median price per square foot for each group of similar homes
const per = {};
eligible.forEach(p => { const a = sqft(p); if (a >= 400) (per[group(p)] ||= []).push(p.ListPrice / a); });
const median = arr => { const v = [...arr].sort((a, b) => a - b); const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const medians = Object.fromEntries(Object.entries(per).filter(([, v]) => v.length >= MIN_GROUP).map(([k, v]) => [k, median(v)]));

const isNew = p => (p.YearBuilt && p.YearBuilt >= thisYear - 1) || NEW_WORDS.test(p.PublicRemarks || "");
const gapOf = p => { const m = medians[group(p)], a = sqft(p); return m && a >= 400 ? 1 - (p.ListPrice / a) / m : null; };

const newBuilds = eligible.filter(isNew).slice(0, KEEP_NEW).map(p => ({ p, tag: "new" }));
const newIds = new Set(newBuilds.map(x => x.p.ListingKey));
const values = eligible.filter(p => !newIds.has(p.ListingKey))
  .filter(p => p.ListPrice >= MIN_PRICE && !SPECIAL.test(p.PublicRemarks || ""))
  .map(p => ({ p, gap: gapOf(p) })).filter(x => x.gap != null && x.gap >= VALUE_GAP && x.gap <= MAX_GAP)
  .sort((a, b) => b.gap - a.gap).slice(0, KEEP_VALUE).map(x => ({ p: x.p, tag: "value", gap: x.gap }));
const picked = [...newBuilds, ...values];
console.log(`New builds: ${newBuilds.length}. Best value: ${values.length}.`);

/* Featured homes (featured.html): what first-time buyers look for, picked from
   every listing read, not only the ones above. Each home appears in one collection. */
const GARAGE = /\b(attached|detached|double|single|oversized|heated|tandem|triple)[- ](car )?garage\b|\bgarage\b/i;
const NO_GARAGE = /\bno garage\b|\bgarage (pad|potential)\b|\broom for a garage\b/i;
const SUITE = /\b(legal|secondary|basement|garden|in-law|nanny|mortgage helper) suite\b|\bseparate (side |rear )?entrance\b|\bmortgage helper\b|\btwo kitchens\b|\bsecond kitchen\b|\bsummer kitchen\b/i;
const clean = p => !SPECIAL.test(p.PublicRemarks || "") && p.ListPrice >= MIN_PRICE;
const rate = 0.045, years = 30;                     // same example as the site's calculator
const minimumDown = v => v <= 500000 ? v * .05 : v >= 1500000 ? v * .2 : 25000 + (v - 500000) * .1;
function payment(v) {
  const down = minimumDown(v), share = down / v;
  const premium = share >= .2 ? 0 : (share >= .15 ? .028 : share >= .1 ? .031 : .04) + .002;
  const loan = (v - down) * (1 + premium), m = Math.pow(1 + rate / 2, 1 / 6) - 1;
  return loan * m / (1 - Math.pow(1 + m, -years * 12));
}
const feeMonthly = p => {
  const f = +p.AssociationFee || 0; if (!f) return 0;
  const q = (p.AssociationFeeFrequency || "monthly").toLowerCase();
  return Math.round(q.startsWith("ann") || q.startsWith("year") ? f / 12 : q.startsWith("quart") ? f / 3 : f);
};
const appeal = p => ((p.BedroomsTotal || 0) >= 3 ? 2 : 0) + ((p.BathroomsTotalInteger || 0) >= 2 ? 1 : 0) +
  (GARAGE.test(p.PublicRemarks || "") && !NO_GARAGE.test(p.PublicRemarks || "") ? 1 : 0) +
  ((p.YearBuilt || 0) >= 2005 ? 1 : 0) + ((p.Media || []).length >= 15 ? 1 : 0);
const COLLECTIONS = [
  { key: "new", title: "Brand new, under $550,000",
    why: "Nobody has lived here. First-time buyers may get back the full 5% GST on a new home up to $1 million and can choose a 30-year mortgage, and new homes in Alberta come with a warranty required by law.",
    pick: p => isNew(p) && p.ListPrice <= 550000 && (p.BedroomsTotal || 0) >= 2, sort: (a, b) => (gapOf(b) ?? -1) - (gapOf(a) ?? -1) },
  { key: "first", title: "A first home under $400,000",
    why: "Room to grow without stretching: at least two bedrooms, and the most space and features for the price.",
    pick: p => p.ListPrice <= 400000 && (p.BedroomsTotal || 0) >= 2 && sqft(p) >= 700, sort: (a, b) => appeal(b) - appeal(a) || a.ListPrice - b.ListPrice },
  { key: "garage", title: "A house with a garage, under $475,000",
    why: "A detached house, three bedrooms or more, and a garage for Edmonton winters.",
    pick: p => kind(p) === "house" && p.ListPrice <= 475000 && (p.BedroomsTotal || 0) >= 3 && GARAGE.test(p.PublicRemarks || "") && !NO_GARAGE.test(p.PublicRemarks || ""),
    sort: (a, b) => (b.YearBuilt || 0) - (a.YearBuilt || 0) || a.ListPrice - b.ListPrice },
  { key: "helper", title: "Room for a mortgage helper",
    why: "The listing mentions a suite, a second kitchen or a separate entrance. Rent from part of the home can help with the payment. Always check that a suite is legal and permitted.",
    pick: p => p.ListPrice <= 650000 && SUITE.test(p.PublicRemarks || ""), sort: (a, b) => a.ListPrice - b.ListPrice },
  { key: "value", title: "Priced below similar homes",
    why: "An asking price per square foot at least 15% below similar homes in the same city today.",
    pick: p => { const g = gapOf(p); return g != null && g >= VALUE_GAP && g <= MAX_GAP; }, sort: (a, b) => gapOf(b) - gapOf(a) },
  { key: "monthly", title: "The lowest monthly cost",
    why: "At least two bedrooms and 800 sq ft, sorted by estimated mortgage payment plus any condo fee.",
    pick: p => (p.BedroomsTotal || 0) >= 2 && sqft(p) >= 800, sort: (a, b) => (payment(a.ListPrice) + feeMonthly(a)) - (payment(b.ListPrice) + feeMonthly(b)) }
];
const PER_ROW = 12, usedIds = new Set();
const featured = COLLECTIONS.map(c => {
  const homes = eligible.filter(p => clean(p) && !usedIds.has(p.ListingKey) && (p.Media || []).length && c.pick(p)).sort(c.sort).slice(0, PER_ROW);
  homes.forEach(p => usedIds.add(p.ListingKey));
  return { ...c, homes };
});
console.log("Featured: " + featured.map(c => `${c.key} ${c.homes.length}`).join(", "));

const shown = [...picked.map(x => x.p), ...featured.flatMap(c => c.homes)];
const offices = await officeNames(shown.map(p => p.ListOfficeKey), bearer);

const record = (p, extra = {}) => ({
  ...extra,
  id: p.ListingKey,
  mls: p.ListingId || "",
  url: cleanUrl(p.ListingURL),
  price: p.ListPrice,
  fee: feeMonthly(p) || null,
  address: address(p),
  city: p.City || "",
  area: [p.SubdivisionName, p.CityRegion].find(a => a && !/^(none|n\/a|unknown)$/i.test(a.trim())) || "",
  beds: p.BedroomsTotal ?? null,
  baths: (p.BathroomsTotalInteger ?? 0) + (p.BathroomsPartial ? p.BathroomsPartial * 0.5 : 0) || null,
  size: p.LivingArea ? Math.round(p.LivingArea) : null,
  sizeUnits: p.LivingAreaUnits || "",
  type: p.PropertySubType || "",
  kind: kind(p),                                                     // house, attached or condo, for the Type filter
  garage: GARAGE.test(p.PublicRemarks || "") && !NO_GARAGE.test(p.PublicRemarks || ""),   // the listing mentions a garage
  suite: SUITE.test(p.PublicRemarks || ""),                          // the listing mentions a suite or second kitchen
  year: p.YearBuilt || null,
  photos: firstPhoto(p),
  office: offices[p.ListOfficeKey] || "",
  remarks: p.PublicRemarks || "",   // shown whole: listing content is never shortened or changed
  lat: p.Latitude ?? null,
  lng: p.Longitude ?? null,
  listed: p.OriginalEntryTimestamp || "",
  updated: p.ModificationTimestamp || ""
});
const ok = l => l.office && l.url;   // never show a listing without its brokerage name

const listings = picked.map(({ p, tag, gap }) => record(p, { tag, gap: gap != null ? Math.round(gap * 100) : null })).filter(ok);
const collections = featured.map(c => ({
  key: c.key, title: c.title, why: c.why,
  homes: c.homes.map(p => { const g = gapOf(p); return record(p, { tag: isNew(p) ? "new" : g != null && g >= VALUE_GAP && g <= MAX_GAP ? "value" : null, gap: g != null ? Math.round(g * 100) : null }); }).filter(ok)
})).filter(c => c.homes.length >= 3);

if (!listings.length) {
  fail("No listings came back. Nothing was published, so the last good version stays up.");
}

await mkdir(path.dirname(OUT), { recursive: true });
const stamp = new Date().toISOString();
await writeFile(OUT, JSON.stringify({ updated: stamp, count: listings.length, listings }));
await writeFile(path.join(path.dirname(OUT), "featured.json"), JSON.stringify({ updated: stamp, rate, years, collections }));
console.log(`Wrote ${listings.length} listings.`);
