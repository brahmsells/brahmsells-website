/* Homes for sale (homes.html)
   Reads data/listings.json (refreshed daily from REALTOR.ca DDF® by
   scripts/ddf.mjs), draws the cards, filters them, opens one home in a dialog,
   and after a few homes asks the visitor to sign up. Every card and detail
   shows the listing brokerage and links to the listing on REALTOR.ca. */
(() => {
  const grid = document.getElementById("grid");
  const rowsEl = document.getElementById("collections");   // featured.html
  const strip = document.getElementById("home-strip");     // index.html: a few of today's homes
  if (!grid && !rowsEl && !strip) return;
  const GATE_AFTER = 3;                      // homes opened before the sign-up appears
  const money = n => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const f = id => document.getElementById(id);
  const ui = { tag: f("f-tag"), city: f("f-city"), min: f("f-min"), max: f("f-max"), beds: f("f-beds"), count: f("count"), empty: f("empty"), updated: f("updated") };
  let all = [];

  const facts = l => [
    l.beds != null ? `${l.beds} bed` : "",
    l.baths ? `${l.baths} bath` : "",
    l.size ? `${l.size.toLocaleString("en-CA")} ${/met/i.test(l.sizeUnits) ? "m²" : "sq ft"}` : "",
    l.type
  ].filter(Boolean).join(" · ");

  /* Estimated monthly mortgage payment, the same maths as the site's calculator:
     minimum down payment, default insurance, 30-year amortization, example rate. */
  let RATE = 0.045, YEARS = 30;
  const minimumDown = v => v <= 500000 ? v * .05 : v >= 1500000 ? v * .2 : 25000 + (v - 500000) * .1;
  function payment(v) {
    const down = minimumDown(v), share = down / v;
    const premium = share >= .2 ? 0 : (share >= .15 ? .028 : share >= .1 ? .031 : .04) + (YEARS === 30 ? .002 : 0);
    const loan = (v - down) * (1 + premium), m = Math.pow(1 + RATE / 2, 1 / 6) - 1;
    return loan * m / (1 - Math.pow(1 + m, -YEARS * 12));
  }
  const monthly = l => l.price > 1500000 ? "" : `About ${money(Math.round(payment(l.price) / 10) * 10)}/month*` + (l.fee ? ` + ${money(l.fee)} condo fee` : "");

  const tagText = l => l.tag === "new" ? "New build" : l.tag === "value" ? `${l.gap}% below similar homes` : "";

  // CREA's official "Powered by REALTOR.ca" logo, linked to the listing. Falls back to text if it can't load.
  const BADGE = "https://www.realtor.ca/images/en-ca/powered_by_realtor.svg";
  function badge(url, label) {
    const a = el("a", "realtor-ca"); a.href = url; a.target = "_blank"; a.rel = "noopener";
    const img = new Image(); img.src = BADGE; img.width = 110; img.alt = label; img.className = "realtor-badge";
    img.onerror = () => { img.remove(); a.textContent = "REALTOR.ca"; a.setAttribute("aria-label", label); };
    a.append(img); return a;
  }

  function card(l, go) {
    const art = el("article", "listing");
    const open = el("button", "listing-open");
    open.type = "button";
    open.setAttribute("aria-label", `${money(l.price)}, ${l.address}, ${l.city}. Open details`);
    const frame = el("div", "listing-photo");
    if (l.photos[0]) {
      const img = el("img"); img.src = l.photos[0]; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      img.width = 800; img.height = 600; frame.append(img);
    }
    open.append(frame, el("p", "listing-price", money(l.price)), el("p", "listing-address", l.address),
      el("p", "listing-place", [/^(none|n\/a)$/i.test(l.area || "") ? "" : l.area, l.city].filter(Boolean).join(", ")), el("p", "listing-facts", facts(l)));
    if (monthly(l)) open.append(el("p", "listing-monthly added", monthly(l)));
    open.addEventListener("click", () => go ? (location.href = go) : show(l));
    const foot = el("p", "listing-foot");
    foot.append(el("span", "listing-office", `Listed by ${l.office}`));
    foot.append(badge(l.url, `View ${l.address} on REALTOR.ca`));
    art.append(open, foot);
    return art;
  }

  function render() {
    const tag = ui.tag.value, city = ui.city.value, min = +ui.min.value || 0, max = +ui.max.value || Infinity, beds = +ui.beds.value || 0;
    const list = all.filter(l => (!tag || l.tag === tag) && (!city || l.city === city) && l.price >= min && l.price <= max && (!beds || (l.beds || 0) >= beds));
    grid.replaceChildren(...list.map(card));
    ui.count.textContent = all.length ? `${list.length} of ${all.length} homes shown` : "";
  }

  /* CREA Analytics Web Service (DDF® rule 5(c)): log a "view" when a listing is opened.
     Fire and forget: an image request, no response handling. UUID = a random id kept
     in this browser with the destination ID appended, as CREA's documentation asks. */
  const DESTINATION_ID = 68545;
  function visitorId() {
    let id = store.get("bsUuid", "");
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()) + "-" + DESTINATION_ID; store.set("bsUuid", id); }
    return id;
  }
  function logView(l) {
    if (!/^\d+$/.test(String(l.id))) return;
    const q = new URLSearchParams({ ListingID: l.id, DestinationID: DESTINATION_ID, EventType: "view", UUID: visitorId(), ReferralURL: location.href, LanguageId: 1 });
    new Image().src = `https://analytics.crea.ca/LogEvents.svc/LogEvents?${q}`;
  }

  /* Estimated monthly payments are added information, so they show only when the visitor turns them on. */
  document.querySelectorAll("[data-show-monthly]").forEach(b => {
    const on = v => { document.documentElement.classList.toggle("show-monthly", v); document.querySelectorAll("[data-show-monthly]").forEach(x => x.setAttribute("aria-pressed", v)); store.set("bsMonthly", v); };
    b.addEventListener("click", () => on(b.getAttribute("aria-pressed") !== "true"));
    if (store.get("bsMonthly", false)) on(true);
  });

  /* One home */
  const dlg = f("detail");
  function show(l) {
    const photos = f("d-photos"); photos.replaceChildren();
    l.photos.forEach((src, i) => { const img = el("img"); img.src = src; img.alt = i ? "" : `Photo of ${l.address}`; img.loading = i ? "lazy" : "eager"; photos.append(img); });
    f("d-price").textContent = money(l.price);
    f("d-address").textContent = `${l.address}, ${l.city}`;
    f("d-facts").textContent = [facts(l), l.year ? `Built ${l.year}` : "", l.mls ? `MLS® ${l.mls}` : ""].filter(Boolean).join(" · ");
    f("d-remarks").textContent = l.remarks;
    const est = f("d-monthly");
    if (est) {
      const bits = [tagText(l), monthly(l) ? `${monthly(l)} with the minimum down payment of ${money(minimumDown(l.price))}` : ""].filter(Boolean);
      est.textContent = bits.length ? `Added by Brahm Josan, not part of the listing: ${bits.join(" · ")}.` : "";
    }
    logView(l);
    f("d-office").textContent = `Listing brokerage: ${l.office}`;
    f("d-url").href = l.url;
    const msg = `Hi Brahm, I'm interested in ${l.address}, ${l.city}${l.mls ? ` (MLS® ${l.mls})` : ""}.`;
    f("d-ask").href = `sms:+15879870803?&body=${encodeURIComponent(msg)}`;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    count(l);
  }

  /* Sign-up after a few homes, once per visitor until they join */
  const gate = f("gate");
  function count(l) {
    if (store.get("bsJoined", false)) return;
    const seen = store.get("bsSeen", []);
    if (!seen.includes(l.id)) seen.push(l.id);
    store.set("bsSeen", seen.slice(-50));
    const asked = store.get("bsGateAt", 0);
    if (seen.length >= GATE_AFTER && seen.length >= asked + GATE_AFTER) {
      store.set("bsGateAt", seen.length);
      f("g-viewed").value = all.filter(x => seen.includes(x.id)).map(x => `${x.address}, ${x.city}`).slice(-5).join("; ");
      dlg.addEventListener("close", () => gate.showModal && gate.showModal(), { once: true });
    }
  }
  f("gate-form")?.addEventListener("submit", e => {
    const form = e.currentTarget;
    const reach = [...form.querySelectorAll("[data-oneof]")].some(i => i.value.trim());
    if (form.checkValidity() && reach) store.set("bsJoined", true);
  });

  const stale = d => Date.now() - Date.parse(d.updated) > 24 * 3600e3;   // CREA: at most 24 hours old
  const stamp = d => { ui.updated.textContent = `Updated ${new Date(d.updated).toLocaleString("en-CA", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}.`; };

  // On the homes page, the home page's quick search arrives as ?city=&max=&beds=
  const params = new URLSearchParams(location.search);

  if (strip) {
    /* Home page: the first home of each featured collection */
    fetch("data/featured.json", { cache: "no-cache" })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        const cols = (d.collections || []).filter(c => c.homes.length);
        if (!cols.length || stale(d)) throw 0;
        RATE = d.rate || RATE; YEARS = d.years || YEARS;
        strip.replaceChildren(...cols.slice(0, 6).map(c => {
          const art = card(c.homes[0], `featured.html#${c.key}`);
          art.prepend(el("p", "strip-label", c.title));
          return art;
        }));
        strip.closest("section").hidden = false;
      })
      .catch(() => {});
  } else if (grid) {
    /* Filters */
    const prices = [250000, 300000, 350000, 400000, 450000, 500000, 600000, 700000, 800000, 1000000, 1500000];
    prices.forEach(v => { const t = v >= 1e6 ? `$${v / 1e6}M` : `$${v / 1000}k`; ui.min.add(new Option(t, v)); ui.max.add(new Option(t, v)); });
    [ui.tag, ui.city, ui.min, ui.max, ui.beds].forEach(s => s.addEventListener("change", render));
    fetch("data/listings.json", { cache: "no-cache" })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        all = d.listings || [];
        if (!all.length || stale(d)) throw 0;
        [...new Set(all.map(l => l.city))].sort().forEach(c => ui.city.add(new Option(c, c)));
        const set = (sel, v) => { if (v && [...sel.options].some(o => o.value === v)) sel.value = v; };
        set(ui.city, params.get("city")); set(ui.max, params.get("max")); set(ui.beds, params.get("beds")); set(ui.tag, params.get("show"));
        stamp(d); render();
      })
      .catch(() => { ui.empty.hidden = false; f("filters").hidden = true; });
  } else {
    /* Featured: one row per collection, swiped or stepped with the arrows */
    fetch("data/featured.json", { cache: "no-cache" })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        const cols = d.collections || [];
        if (!cols.length || stale(d)) throw 0;
        RATE = d.rate || RATE; YEARS = d.years || YEARS;
        all = cols.flatMap(c => c.homes);
        const jump = f("jump");
        cols.forEach((c, i) => {
          const sec = el("section", "collection"); sec.id = c.key; sec.setAttribute("aria-labelledby", `c-${c.key}`);
          const head = el("div", "collection-head");
          const words = el("div");
          const h = el("h2", null, c.title); h.id = `c-${c.key}`;
          words.append(el("p", "kicker", String(i + 1).padStart(2, "0")), h, el("p", "collection-why", c.why));
          const arrows = el("div", "collection-arrows");
          const track = el("div", "collection-track"); track.tabIndex = 0; track.setAttribute("aria-label", c.title);
          [["Previous", -1, "←"], ["Next", 1, "→"]].forEach(([label, dir, sym]) => {
            const b = el("button", "arrow", sym); b.type = "button"; b.setAttribute("aria-label", `${label} homes: ${c.title}`);
            b.addEventListener("click", () => track.scrollBy({ left: dir * track.clientWidth * .9, behavior: "smooth" }));
            arrows.append(b);
          });
          head.append(words, arrows);
          track.append(...c.homes.map(card));
          sec.append(head, track);
          rowsEl.append(sec);
          if (jump) { const a = el("a", null, c.title); a.href = `#${c.key}`; jump.append(a); }
        });
        stamp(d);
      })
      .catch(() => { ui.empty.hidden = false; const j = f("jump"); if (j) j.hidden = true; });
  }
})();
