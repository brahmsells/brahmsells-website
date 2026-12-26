/* ==========================================================================
   Brahm Sells: site behaviour. No libraries, no build step.

   SETUP: the three values below are the only things you need to edit.
   ========================================================================== */
const SITE = {
  // Where forms are delivered. Paste the URL from your form service or CRM
  // (Formspree, Basin, Follow Up Boss via Zapier, and so on).
  // While this is empty, a finished form offers text, WhatsApp or email,
  // each with the message already written.
  formEndpoint: "https://formspree.io/f/xeakrwbl",
  // Automatic daily home alerts (shared with Home Sweet YEG): the Brevo sign-up form address. Empty = alerts off.
  alertsForm: "https://ac36601b.sibforms.com/serve/MUIFADREUGMi0Jidw7oUvo0vW_1N-4B4TWog6z0_4rFUYh-7YhECjz2on0b66aPbpMbrsMdS4gQWCLesW4JmatHQIJ3TAfHDW5zavtOVZUHcr9bB-KNeVylyB0OlNes9G4RX3RKC_51b1nP3UVsXHSyyQvQTRtsOaYiJBh0vPOxjhHj9zUbcf73xQ8YqXrRFrqyXcWspYzaGKDw2GQ",

  // Your live IDX results page. When set, the search sentence sends visitors
  // there with ?type=&area=&max= added. While empty, it becomes a request to you.
  idxUrl: "homes.html",

  phone: "+15879870803",
  email: "brahmsells@gmail.com",

  // Meta (Facebook and Instagram) ads: paste the Pixel ID from Meta Events
  // Manager, digits only, e.g. "123456789012345". While empty, the site sets
  // no ad cookies and shows no cookie banner. Once set, the pixel loads only
  // for visitors who press "Accept" in the banner.
  metaPixel: "",

  // Google Ads: paste the conversion ID ("AW-" and digits) and the label of
  // your "Lead" conversion action from Google Ads > Goals > Conversions.
  // Like the Meta Pixel, it loads only for visitors who press "Accept".
  googleAds: "",
  googleAdsLeadLabel: ""
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Header: becomes solid once the page moves -------------------------------- */
const head = $(".head");
const heroImage = $(".hero picture");
let ticking = false;
function onScroll() {
  ticking = false;
  head?.classList.toggle("solid", scrollY > 40 || !heroImage);
  // Gentle parallax: the city drifts at a tenth of the scroll speed
  if (heroImage && !calm && innerWidth > 896 && scrollY < innerHeight) {
    heroImage.style.transform = `translate3d(0, ${scrollY * 0.1}px, 0)`;
  }
}
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* Mobile menu: a native dialog, so focus and Escape are handled ------------ */
const menu = $(".menu");
if (menu) {
  $(".head .menu-open").addEventListener("click", () => menu.showModal());
  $(".menu .menu-open").addEventListener("click", () => menu.close());
  $$("a", menu).forEach(a => a.addEventListener("click", () => menu.close()));
}

/* Slow, one-time reveals ---------------------------------------------------- */
const seen = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("seen"); seen.unobserve(e.target); }
}), { rootMargin: "0px 0px -12% 0px" });
$$(".reveal, .map").forEach(el => seen.observe(el));

/* Current section in the header --------------------------------------------- */
const navLinks = $$(".head nav a[href^='#']");
const spy = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  navLinks.forEach(a => a.getAttribute("href") === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
}), { rootMargin: "-45% 0px -50% 0px" });
$$("main section[id]").forEach(s => spy.observe(s));

/* Contact brief: carries what someone chose elsewhere into the form ---------- */
const contactForm = $("#contact-form");
function brief(text, intent) {
  if (!contactForm) return;
  contactForm.elements.details.value = text;
  const note = $(".brief");
  note.hidden = !text;
  note.textContent = text;
  if (intent) contactForm.elements.intent.value = intent;
}
$$("[data-brief]").forEach(a => a.addEventListener("click", () => brief(a.dataset.brief, a.dataset.intent)));

/* Home search: a sentence whose blanks resize to fit the words --------------- */
const say = $("#search-form");
if (say) {
  const ruler = document.createElement("span");
  ruler.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;white-space:pre;pointer-events:none";
  ruler.setAttribute("aria-hidden", "true");
  $(".say").append(ruler);
  const size = s => {
    ruler.textContent = s.selectedOptions[0].text;
    s.style.width = `calc(${Math.ceil(ruler.getBoundingClientRect().width)}px + 1.5em)`;
  };
  const selects = $$("select", say);
  const sizeAll = () => selects.forEach(size);
  selects.forEach(s => s.addEventListener("change", () => size(s)));
  addEventListener("resize", sizeAll);
  document.fonts?.ready.then(sizeAll);
  sizeAll();

  say.addEventListener("submit", e => {
    e.preventDefault();
    const [type, area, max] = selects;
    if (SITE.idxUrl) {
      const u = new URL(SITE.idxUrl, location.href);
      u.searchParams.set("type", type.value); u.searchParams.set("area", area.value); u.searchParams.set("max", max.value);
      location.href = u;
      return;
    }
    const pick = s => s.selectedOptions[0].text;
    brief(`Looking for ${pick(type)} in ${pick(area)}, ${pick(max)}.`, type.value === "investment" ? "Invest" : "Buy a home");
    $("#contact-form-start").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    contactForm.elements.name.focus({ preventScroll: true });
  });
}

/* Neighbourhood plates: native scrolling with previous and next -------------- */
const rail = $(".plates");
if (rail) {
  const [prev, next] = $$(".plate-nav button");
  const plates = $$(".plate", rail);
  const pad = () => parseFloat(getComputedStyle(rail).paddingLeft);
  const nearest = () => plates.reduce((best, p, i) =>
    Math.abs(p.offsetLeft - rail.offsetLeft - pad() - rail.scrollLeft) < Math.abs(plates[best].offsetLeft - rail.offsetLeft - pad() - rail.scrollLeft) ? i : best, 0);
  const go = step => {
    const p = plates[Math.min(plates.length - 1, Math.max(0, nearest() + step))];
    rail.scrollTo({ left: p.offsetLeft - rail.offsetLeft - pad(), behavior: calm ? "auto" : "smooth" });
  };
  const ends = () => {
    prev.disabled = rail.scrollLeft < 8;
    next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8;
  };
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  rail.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); go(e.key === "ArrowRight" ? 1 : -1); }
  });
  rail.addEventListener("scroll", ends, { passive: true });
  addEventListener("resize", ends);
  ends();
}

/* River map: the list lights the map, and the map answers back ---------------- */
const places = $$(".places a");
const light = id => {
  places.forEach(a => a.classList.toggle("on", a.dataset.place === id));
  $$(".dot").forEach(d => d.classList.toggle("on", d.dataset.place === id));
};
places.forEach(a => {
  a.addEventListener("pointerenter", () => light(a.dataset.place));
  a.addEventListener("focus", () => light(a.dataset.place));
});
$$(".dot").forEach(d => d.addEventListener("pointerenter", () => light(d.dataset.place)));
if (matchMedia("(hover: none)").matches) { // touch: follow the scroll instead
  const follow = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && light(e.target.dataset.place)), { rootMargin: "-48% 0px -48% 0px" });
  places.forEach(a => follow.observe(a));
}

/* Services: the photograph changes with the paragraph being read --------------- */
const frames = $$(".frame img");
if (frames.length) {
  const reading = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) frames.forEach((f, i) => f.classList.toggle("on", i === +e.target.dataset.frame));
  }), { rootMargin: "-45% 0px -45% 0px" });
  $$(".service").forEach(s => reading.observe(s));
}

/* Calculators ------------------------------------------------------------------
   Canadian mortgage maths: rates compound twice a year. Default insurance uses
   the standard premium tiers, plus 0.20% for a 30-year amortization. Check the
   premium and minimum down payment rules once a year. */
const calc = $("#calc");
if (calc) {
  const f = id => $("#" + id);
  const money = n => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("en-CA");
  const minimumDown = p => p >= 1500000 ? p * .2 : p <= 500000 ? p * .05 : 25000 + (p - 500000) * .1;
  const premiumRate = (share, years) => share >= .2 ? 0 : (share >= .15 ? .028 : share >= .1 ? .031 : .04) + (years === 30 ? .002 : 0);

  const run = () => {
    const price = +f("c-price").value, years = +f("c-years").value, rate = +f("c-rate").value / 100;
    const asked = price * f("c-down").value / 100;
    const down = Math.max(asked, minimumDown(price));
    const insurance = (price - down) * premiumRate(down / price, years);
    const loan = price - down + insurance;
    // Alberta Land Titles: $50 plus $5 per $5,000, for the transfer and for the mortgage
    const register = n => 50 + Math.ceil(n / 5000) * 5;
    const title = register(price) + register(loan);
    const monthly = Math.pow(1 + rate / 2, 1 / 6) - 1;
    const payment = loan * monthly / (1 - Math.pow(1 + monthly, -years * 12));
    const rent = +f("c-rent").value, costs = f("c-costs").value / 100, net = rent * (1 - costs);

    f("o-price").textContent = money(price);
    f("o-down").textContent = f("c-down").value + "%";
    f("o-rate").textContent = (+f("c-rate").value).toFixed(2) + "%";
    f("o-rent").textContent = money(rent);
    f("o-costs").textContent = f("c-costs").value + "% of rent";
    f("r-payment").textContent = money(payment);
    f("r-down").textContent = money(down);
    f("r-insurance").textContent = money(insurance);
    f("r-loan").textContent = money(loan);
    f("r-flow").textContent = money(net - payment);
    f("r-cap").textContent = (net * 12 / price * 100).toFixed(1) + "%";
    f("r-yield").textContent = (rent * 12 / price * 100).toFixed(1) + "%";
    f("r-title").textContent = money(title);
    f("r-close").textContent = f("r-cash").textContent = money(down + title);
    f("c-note").textContent = down > asked + 1 ? `The minimum down payment at this price is ${money(down)}, so that is what we used.` : "";
    $$("input[type=range]", calc).forEach(r => r.style.setProperty("--fill", (r.value - r.min) / (r.max - r.min) * 100 + "%"));
  };
  // On the calculator page: "See homes around this price" opens Find My Home at the price, plus or minus about 10%
  const steps = [150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000, 600000, 700000, 800000, 1000000, 1500000, 2000000];
  const toHomes = () => {
    const a = f("calc-homes"); if (!a) return;
    const p = +f("c-price").value;
    const lo = [...steps].reverse().find(v => v <= p * .9), hi = steps.find(v => v >= p * 1.1);
    a.href = "homes.html?" + new URLSearchParams(Object.assign({}, lo ? { min: lo } : {}, hi ? { max: hi } : {}));
  };
  calc.addEventListener("input", () => { run(); toHomes(); });
  run(); toHomes();
  $("#invest-link")?.addEventListener("click", () => brief(`Investment property around ${money(+f("c-price").value)}, renting near ${money(+f("c-rent").value)} a month.`, "Invest"));
}

/* Send panel: the details are complete, so let the visitor pick the app they
   already use. Nothing is sent, or claimed to be sent, until they press send. */
function offerSend(form, message) {
  let panel = $(".send", form);
  if (!panel) {
    panel = document.createElement("div");
    panel.className = "send";
    panel.tabIndex = -1;
    panel.innerHTML = `<strong>Your message to me is ready.</strong>
      <p>Choose how to send it. It opens already written, so you only press send.</p>
      <div class="actions"><a class="button" data-way="text">Text it to me</a><a class="button" data-way="whatsapp" target="_blank" rel="noopener">WhatsApp</a><a class="link" data-way="email">Email</a></div>
      <button class="link plain" type="button">Change my details</button>`;
    $("button:not([type]), button[type=submit]", form).after(panel);
    $("button", panel).addEventListener("click", () => {
      panel.hidden = true;
      $("button:not([type]), button[type=submit]", form).hidden = false;
      $("input:not([type=hidden]), select", form).focus();
    });
  }
  const text = encodeURIComponent(message);
  $("[data-way=text]", panel).href = `sms:${SITE.phone}?&body=${text}`;
  $("[data-way=whatsapp]", panel).href = `https://wa.me/${SITE.phone.replace("+", "")}?text=${text}`;
  $("[data-way=email]", panel).href = `mailto:${SITE.email}?subject=${encodeURIComponent(form.dataset.send)}&body=${text}`;
  panel.hidden = false;
  $("button:not([type]), button[type=submit]", form).hidden = true;
  panel.focus({ preventScroll: true });
  panel.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
}

/* Forms -------------------------------------------------------------------------- */
/* Lead source -------------------------------------------------------------------
   Remembers, in this browser only, which ad or site brought the visitor (utm tags,
   Google or Meta click ids, or the referring site) and adds it to every form as
   "Lead source", so each lead shows which ad paid for it. Kept 90 days. */
const leadSource = (() => {
  const q = new URLSearchParams(location.search), keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid"];
  const now = {}; keys.forEach(k => { if (q.get(k)) now[k] = q.get(k).slice(0, 120); });
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("bsSrc") || "null"); } catch {}
  if (saved && Date.now() - saved.at > 90 * 864e5) saved = null;
  const ref = document.referrer && !document.referrer.includes(location.hostname) ? new URL(document.referrer).hostname : "";
  if (Object.keys(now).length || (!saved && ref)) {
    saved = { at: Date.now(), page: location.pathname, ref, ...now };
    try { localStorage.setItem("bsSrc", JSON.stringify(saved)); } catch {}
  }
  if (!saved) return "Direct or unknown";
  const ad = saved.gclid || saved.gbraid || saved.wbraid ? "Google Ads" : saved.fbclid ? "Meta (Facebook/Instagram)" : "";
  return [ad, saved.utm_source && `source ${saved.utm_source}`, saved.utm_medium && `medium ${saved.utm_medium}`, saved.utm_campaign && `campaign ${saved.utm_campaign}`,
    saved.utm_term && `keyword ${saved.utm_term}`, !ad && !saved.utm_source && saved.ref && `from ${saved.ref}`, `first page ${saved.page}`].filter(Boolean).join(", ");
})();
$$("form[data-send]").forEach(form => {
  const i = document.createElement("input"); i.type = "hidden"; i.name = "lead_source"; i.dataset.label = "Lead source"; i.value = leadSource;
  form.append(i);
});

$$("form[data-send]").forEach(form => form.addEventListener("submit", async e => {
  e.preventDefault();
  const status = $(".status", form);
  const say = (text, tone = "ok") => { status.dataset.tone = tone; status.textContent = text; };
  if (form.elements.company?.value) return; // spam trap

  // Validate with clear words, and move to the first field that needs attention
  $$("[aria-invalid]", form).forEach(i => i.removeAttribute("aria-invalid"));
  const bad = $$("input, select", form).find(i => !i.checkValidity());
  if (bad) {
    bad.setAttribute("aria-invalid", "true");
    bad.focus();
    return say(bad.dataset.need || "Please check this field.", "error");
  }
  // Some forms need at least one of two fields (email or phone)
  const oneOf = $$("[data-oneof]", form);
  if (oneOf.length && !oneOf.some(i => i.value.trim())) {
    oneOf[0].setAttribute("aria-invalid", "true");
    oneOf[0].focus();
    return say(oneOf[0].dataset.need, "error");
  }
  const picks = $$("input[name=guide]", form);
  if (picks.length && !picks.some(p => p.checked)) return say("Choose at least one guide from the list.", "error");

  const data = new FormData(form);
  data.delete("company");
  const lines = [];
  for (const key of new Set(data.keys())) {
    const v = data.getAll(key).filter(Boolean).join(", ");
    const el = form.elements.namedItem(key), field = el && (el.dataset ? el : el[0]);
    if (v) lines.push(`${field?.dataset.label || key}: ${v}`);
  }

  if (!SITE.formEndpoint) {
    say("");
    return offerSend(form, `${form.dataset.send}\n${lines.join("\n")}`);
  }
  const button = $("button[type=submit], button:not([type])", form);
  button.disabled = true;
  say("Sending…");
  try {
    const who = [data.get("name"), data.get("phone") || data.get("email")].filter(Boolean).join(" · ");
    let src = {}; try { src = JSON.parse(localStorage.getItem("bsSrc") || "{}") || {}; } catch {}
    const via = { tiktok: "TikTok", "facebook-marketplace": "Marketplace", facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", google: "Google" }[src.utm_source] || (src.gclid ? "Google Ads" : "");
    const subj = `${form.dataset.send}${who ? " · " + who : ""} (brahmsells.com${via ? " · via " + via : ""})`;
    data.append("subject", subj); data.append("_subject", subj);
    const r = await fetch(SITE.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error(r.status);
    const alertSignup = SITE.alertsForm && /alert|home search request/i.test(form.dataset.send || "") && data.get("email");
    if (alertSignup) sendToAlerts(data);
    // Guides with a file (data-file) are handed over right away: a download link appears
    const files = $$("input[data-file]:checked", form.id ? document : form).filter(i => i.form === form);
    form.reset();
    if (form.elements.lead_source) form.elements.lead_source.value = leadSource;
    if (form === contactForm) brief("");
    say(form.dataset.done + (alertSignup ? " Check your inbox and tap the confirm link. New matches come each morning from alerts@homesweetyeg.ca." : ""));
    if (files.length) {
      $(".ready", form)?.remove();
      const box = document.createElement("div"); box.className = "ready"; box.tabIndex = -1;
      box.innerHTML = "<strong>Your download is ready.</strong>";
      files.forEach(i => {
        const a = document.createElement("a"); a.className = "button"; a.href = i.dataset.file; a.download = ""; a.target = "_blank"; a.rel = "noopener";
        a.textContent = "Download " + i.value + " (PDF)"; box.append(a);
      });
      status.before(box); box.focus();
      adEvent("CompleteRegistration");
    }
    adEvent("Lead");
  } catch {
    say("That didn't go through. Try again, or text 587-987-0803.", "error");
  }
  button.disabled = false;
}));

/* Phone dock: shows once the hero is passed, hides over the contact section */
(function () {
  const dock = document.querySelector(".dock");
  const hero = document.querySelector(".hero");
  const contact = document.querySelector("#contact");
  if (!dock || !hero || !("IntersectionObserver" in window)) return;
  let pastHero = false, atContact = false, atFoot = false;
  const update = () => dock.classList.toggle("on", pastHero && !atContact && !atFoot);
  const foot = document.querySelector(".foot");
  if (foot) new IntersectionObserver(([e]) => { atFoot = e.isIntersecting; update(); }, { threshold: 0 }).observe(foot);
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; update(); }, { threshold: 0.15 }).observe(hero);
  if (contact) new IntersectionObserver(([e]) => { atContact = e.isIntersecting; update(); }, { threshold: 0.05 }).observe(contact);
})();

/* The House: "Ask me about this" picks the room in the form -------------------------- */
$$("[data-room]").forEach(a => a.addEventListener("click", () => { $("#h-room").value = a.dataset.room; }));


/* Home search request ---------------------------------------------------------
   Price from/to are kept in order, and the live MLS® search link appears once
   SITE.idxUrl is set. */
const homes = $("#homes-form");
if (homes) {
  const lo = homes.elements.min, hi = homes.elements.max;
  const order = () => { if (lo.value && hi.value && +lo.value > +hi.value) [lo.value, hi.value] = [hi.value, lo.value]; };
  lo.addEventListener("change", order); hi.addEventListener("change", order);
  if (SITE.idxUrl) { $("#idx-link").href = SITE.idxUrl; $(".idx-link", homes).hidden = false; }
}

/* Fill the home search form from elsewhere on the page, then bring it into view */
function fillHomes({ min, max, areas } = {}) {
  if (!homes) return;
  const nearest = (sel, v, dir) => {
    const vals = [...sel.options].map(o => +o.value).filter(Boolean);
    const pick = dir < 0 ? vals.filter(x => x <= v).pop() ?? vals[0] : vals.find(x => x >= v) ?? vals[vals.length - 1];
    sel.value = String(pick);
  };
  if (min) nearest(homes.elements.min, min, -1);
  if (max) nearest(homes.elements.max, max, 1);
  if (areas) homes.elements.areas.value = areas;
  setTimeout(() => homes.elements.name.focus({ preventScroll: true }), calm ? 0 : 700);
}

/* Calculators: "Send me homes around this amount" uses the price above, plus or minus 10% */
$$("[data-homes]").forEach(a => a.addEventListener("click", () => {
  const price = +document.getElementById("c-price").value;
  fillHomes({ min: price * 0.9, max: price * 1.1 });
}));

/* Neighbourhood shortlist ------------------------------------------------------
   Each area lists the budgets it usually suits (1 under $450k, 2 $450–600k,
   3 $600–800k, 4 $800k+) and what it is known for. Edit these as the market moves.
   Picks are scored on budget first, then on what matters most; "Investing"
   favours areas with condos, suites and rentals. */
const AREAS = [
  { name: "Downtown and Wîhkwêntôwin", budgets: [1, 2], known: ["commute"], rental: true },
  { name: "Glenora", budgets: [3, 4], known: ["established", "commute"] },
  { name: "Windermere", budgets: [3, 4], known: ["newer"] },
  { name: "Keswick", budgets: [3, 4], known: ["newer"] },
  { name: "Terwillegar", budgets: [2, 3], known: ["established", "commute"] },
  { name: "Chappelle", budgets: [2, 3], known: ["newer"] },
  { name: "The Orchards and Ellerslie", budgets: [1, 2], known: ["newer", "space"], rental: true },
  { name: "Laurel", budgets: [1, 2, 3], known: ["newer"], rental: true },
  { name: "Sherwood Park", budgets: [2, 3, 4], known: ["established", "commute"] },
  { name: "St. Albert", budgets: [2, 3, 4], known: ["established"] },
  { name: "Beaumont", budgets: [2, 3], known: ["space", "newer"] },
  { name: "Spruce Grove and Stony Plain", budgets: [1, 2], known: ["space"] },
  { name: "Leduc", budgets: [1, 2], known: ["space"], rental: true },
  { name: "Fort Saskatchewan", budgets: [1, 2], known: ["space"] }
];
const short = $("#short-form");
if (short) {
  const list = $("#short-list");
  const pickAreas = () => {
    const v = n => short.querySelector(`input[name=${n}]:checked`).value;
    const budget = +v("budget"), want = v("want"), who = v("who");
    return AREAS
      .map((a, i) => ({ a, i, score: (a.budgets.includes(budget) ? 4 : 0) + (a.known.includes(want) ? 2 : 0) + (who === "invest" && a.rental ? 2 : 0) }))
      .sort((x, y) => y.score - x.score || x.i - y.i)
      .slice(0, 3).map(x => x.a.name);
  };
  const show = () => { list.innerHTML = ""; pickAreas().forEach(n => { const li = document.createElement("li"); li.textContent = n; list.append(li); }); };
  short.addEventListener("change", show);
  show();
  $("#short-send").addEventListener("click", () => {
    const budget = +short.querySelector("input[name=budget]:checked").value;
    const range = { 1: [0, 450000], 2: [450000, 600000], 3: [600000, 800000], 4: [800000, 0] }[budget];
    fillHomes({ min: range[0] || undefined, max: range[1] || undefined, areas: pickAreas().join(", ") });
  });
}


/* Ad cookies (Meta Pixel) --------------------------------------------------------
   Off until SITE.metaPixel is set. Then a banner asks each visitor once; the pixel
   loads only after "Accept". It sends page views, and a "Lead" event when a form
   is sent. It never sends what people type, and no listing details from the
   REALTOR.ca feed. "Cookie choices" in the footer lets a visitor change their mind. */
function adEvent(name) {
  if (consent() !== "yes") return;
  if (window.fbq) window.fbq("track", name);
  const g = String(SITE.googleAds || "").trim(), label = String(SITE.googleAdsLeadLabel || "").trim();
  if (window.gtag && g && label && (name === "Lead" || name === "CompleteRegistration")) window.gtag("event", "conversion", { send_to: `${g}/${label}` });
}
function consent() { try { return localStorage.getItem("bsAds"); } catch { return null; } }
/* Audience signals for remarketing, only after "Accept". They say what kind of page a
   visitor looked at or that they tapped call or text. Never listing details, never form contents. */
function adSignal(name, category) {
  if (consent() !== "yes") return;
  if (window.fbq) window.fbq("track", name, category ? { content_category: category } : {});
  if (window.gtag) window.gtag("event", name === "ViewContent" ? "view_item_list" : name === "Search" ? "search" : "contact", category ? { item_list_name: category } : {});
}
const PAGE_TYPE = (() => {
  const p = location.pathname;
  if (/home-value|sell\.html/.test(p)) return "Sellers: home value";
  if (/first-home|featured/.test(p)) return "Buyers: first-time";
  if (/homes\.html/.test(p)) return "Buyers: home search";
  if (/mortgage-calculator/.test(p)) return "Buyers: mortgage calculator";
  return "";
})();
function sendSignals() {
  if (PAGE_TYPE) adSignal("ViewContent", PAGE_TYPE);
  document.addEventListener("click", e => { const a = e.target.closest('a[href^="tel:"], a[href^="sms:"], a[href*="wa.me"]'); if (a) adSignal("Contact", PAGE_TYPE || "Site"); });
  let searched = false;
  document.addEventListener("change", e => { if (!searched && e.target.closest("#filters, .quick")) { searched = true; adSignal("Search", "Find My Home"); } });
}
(function ads() {
  const id = String(SITE.metaPixel || "").replace(/\D/g, "");
  const gid = /^AW-\d+$/.test(String(SITE.googleAds || "").trim()) ? SITE.googleAds.trim() : "";
  if (!id && !gid) return;
  const load = () => {
    if (id && !window.fbq) {
      /* Meta's standard pixel loader */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
      s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", id);
      window.fbq("track", "PageView");
    }
    if (gid && !window.gtag) {
      /* Google's standard tag (gtag.js) for Google Ads conversions */
      const t = document.createElement("script"); t.async = true; t.src = `https://www.googletagmanager.com/gtag/js?id=${gid}`; document.head.append(t);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", gid);
    }
    if (!window.bsSignals) { window.bsSignals = true; sendSignals(); }
  };
  const set = v => { try { localStorage.setItem("bsAds", v); } catch {} };
  function ask(manage) {
    document.querySelector(".cookie-ask")?.remove();
    const box = document.createElement("div");
    box.className = "cookie-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Cookie choices");
    box.innerHTML = `<div class="cookie-main">
        <p class="cookie-t">Your privacy, your choice</p>
        <p>Essential cookies keep this site working. With your OK, I'd also use advertising cookies from Google and Meta to show you my homes and tips on Google, Facebook and Instagram, and to see which ads help. <a href="legal.html#cookies">Cookie policy</a></p>
      </div>
      <div class="cookie-prefs" hidden>
        <label class="cookie-row"><span><b>Essential</b>Needed for the site to work: forms, your saved homes and this choice. Always on.</span><input type="checkbox" checked disabled aria-label="Essential cookies, always on"></label>
        <label class="cookie-row"><span><b>Statistics</b>Visit counts by GoatCounter, with no cookies and no profile of you. Always on.</span><input type="checkbox" checked disabled aria-label="Statistics, always on"></label>
        <label class="cookie-row"><span><b>Advertising</b>Google and Meta, to show you relevant ads and measure them. Off unless you turn it on.</span><input type="checkbox" class="cookie-ads"></label>
      </div>
      <div class="cookie-actions">
        <button type="button" class="cookie-manage">Manage choices</button>
        <button type="button" class="cookie-save" hidden>Save choices</button>
        <button type="button" class="cookie-no">Essential only</button>
        <button type="button" class="cookie-yes">Accept all</button>
      </div>`;
    const decide = v => {
      const had = consent() === "yes"; set(v); box.remove();
      if (v === "yes") load(); else if (had) location.reload();   // stop tags already running
    };
    const prefs = box.querySelector(".cookie-prefs"), ads = box.querySelector(".cookie-ads");
    ads.checked = consent() === "yes";
    const open = () => { prefs.hidden = false; box.querySelector(".cookie-manage").hidden = true; box.querySelector(".cookie-save").hidden = false; box.classList.add("open"); };
    box.querySelector(".cookie-manage").addEventListener("click", open);
    box.querySelector(".cookie-save").addEventListener("click", () => decide(ads.checked ? "yes" : "no"));
    box.querySelector(".cookie-yes").addEventListener("click", () => decide("yes"));
    box.querySelector(".cookie-no").addEventListener("click", () => decide("no"));
    document.body.append(box);
    if (manage) open();
    box.querySelector(manage ? ".cookie-ads" : ".cookie-no").focus({ preventScroll: true });
  }
  const c = consent();
  if (c === "yes") load(); else if (c !== "no") ask();
  // "Cookie choices" in every footer
  const list = document.querySelector(".foot-legal ul");
  if (list) {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.className = "cookie-choices"; b.textContent = "Cookie choices";
    b.addEventListener("click", () => ask(true)); li.append(b); list.append(li);
  }
})();

/* Home value page: a note for sellers who are already listed with a brokerage */
(function () {
  const listed = document.getElementById("hv-listed"), note = document.getElementById("hv-listed-note");
  if (!listed || !note) return;
  const show = () => { note.hidden = listed.value !== "Yes"; };
  listed.addEventListener("change", show); show();
})();

/* Photos: if one fails (for example during the hourly republish), try again twice,
   a few seconds apart, instead of leaving a broken-image icon. */
(function () {
  const retry = img => {
    const n = +(img.dataset.retry || 0);
    if (n >= 2 || !img.currentSrc && !img.src) return;
    img.dataset.retry = n + 1;
    img.style.visibility = "hidden";
    setTimeout(() => {
      const base = img.getAttribute("src").split("#")[0].replace(/([?&])r=\d+/, "$1").replace(/[?&]$/, "");
      if (img.srcset) img.removeAttribute("srcset");
      img.src = base + (base.includes("?") ? "&" : "?") + "r=" + Date.now();
    }, 2500 * (n + 1));
  };
  document.addEventListener("error", e => { const t = e.target; if (t.tagName === "IMG" && !/realtor|listing/i.test(t.className + t.src)) retry(t); }, true);
  document.addEventListener("load", e => { if (e.target.tagName === "IMG") e.target.style.visibility = ""; }, true);
})();

/* Automatic alerts: the sign-up also joins the shared alert list (Brevo, double opt-in), with the search
   written as Home Sweet YEG filters. Each morning, people who confirmed get a count of new matching homes. */
function alertQuery(data) {
  const out = new URLSearchParams();
  let from = null;
  try { from = new URL(String(data.get("link") || "")).searchParams; } catch {}
  const get = k => (from && from.get(k)) || String(data.get(k) || "");
  const place = from ? get("city") : String(data.get("areas") || "").split(/\s*(?:,|\/|\bor\b|\band\b)\s*/i).filter(Boolean).join("|");
  if (place && !/anywhere/i.test(place)) out.set("place", place);
  ["min", "max", "beds", "baths", "size", "fee", "built"].forEach(k => { const v = get(k).replace(/\D/g, ""); if (v) out.set(k, v); });
  if (get("q")) out.set("q", get("q"));
  const type = get("type"); if (type) out.set("kind", type === "apartment" ? "condo" : type);
  return out.toString();
}
function sendToAlerts(data) {
  const b = new FormData();
  b.append("EMAIL", data.get("email") || ""); b.append("FIRSTNAME", String(data.get("name") || "").split(" ")[0]);
  b.append("SEARCH", alertQuery(data)); b.append("SITE", "brahmsells"); b.append("email_address_check", ""); b.append("locale", "en"); b.append("html_type", "simple");
  fetch(SITE.alertsForm, { method: "POST", body: b, mode: "no-cors" }).catch(() => {});
}
