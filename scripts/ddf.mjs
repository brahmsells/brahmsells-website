// Pulls Greater Edmonton listings from the REALTOR.ca DDF® Web API and writes
// data/listings.json for homes.html. Runs once a day on GitHub Actions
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

const TOKEN_URL = "https://identity.crea.ca/connect/token";
const API = "https://ddfapi.realtor.ca/odata/v1";

// Communities shown on the site. Edit this list to change the area.
const CITIES = [
  "Edmonton", "St. Albert", "Sherwood Park", "Strathcona County", "Spruce Grove",
  "Stony Plain", "Leduc", "Beaumont", "Fort Saskatchewan", "Devon", "Morinville"
];
// How many of the newest listings the site shows (Brahm finds the rest).
const KEEP = 300;
// Safety limit on how many records one run reads.
const MAX_READ = 4000;

const OUT = new URL("../data/listings.json", import.meta.url);

const { DDF_USERNAME: id, DDF_PASSWORD: secret } = process.env;
if (!id || !secret) fail("The DDF_USERNAME and DDF_PASSWORD secrets are missing.");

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
  "InternetEntireListingDisplayYN", "Media"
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

const shown = rows
  .filter(p => p.InternetEntireListingDisplayYN !== false)
  .filter(p => !p.StandardStatus || /active/i.test(p.StandardStatus))
  .filter(p => p.ListPrice > 0 && p.ListingURL)
  .slice(0, KEEP);

const offices = await officeNames(shown.map(p => p.ListOfficeKey), bearer);

const listings = shown.map(p => ({
  id: p.ListingKey,
  mls: p.ListingId || "",
  url: cleanUrl(p.ListingURL),
  price: p.ListPrice,
  address: address(p),
  city: p.City || "",
  area: p.SubdivisionName || p.CityRegion || "",
  beds: p.BedroomsTotal ?? null,
  baths: (p.BathroomsTotalInteger ?? 0) + (p.BathroomsPartial ? p.BathroomsPartial * 0.5 : 0) || null,
  size: p.LivingArea ? Math.round(p.LivingArea) : null,
  sizeUnits: p.LivingAreaUnits || "",
  type: p.PropertySubType || "",
  year: p.YearBuilt || null,
  photos: firstPhoto(p),
  office: offices[p.ListOfficeKey] || "",
  remarks: (p.PublicRemarks || "").slice(0, 900),
  lat: p.Latitude ?? null,
  lng: p.Longitude ?? null,
  listed: p.OriginalEntryTimestamp || "",
  updated: p.ModificationTimestamp || ""
})).filter(l => l.office);   // never show a listing without its brokerage name

if (!listings.length) {
  // A new feed can take up to 48 hours to fill. Keep the last good file.
  let had = 0;
  try { had = JSON.parse(await readFile(OUT, "utf8")).listings.length; } catch {}
  console.log(`No listings came back yet. Keeping the existing file (${had} listings).`);
  process.exit(0);
}

await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), count: listings.length, listings }));
console.log(`Wrote ${listings.length} listings.`);
