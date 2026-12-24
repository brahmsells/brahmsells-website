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
  const GATE_AFTER = 2;                      // homes opened before the sign-up appears
  const money = n => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const f = id => document.getElementById(id);
  const ui = { tag: f("f-tag"), city: f("f-city"), min: f("f-min"), max: f("f-max"), beds: f("f-beds"),
    kind: f("f-kind"), baths: f("f-baths"), size: f("f-size"), fee: f("f-fee"), year: f("f-year"), sort: f("f-sort"), q: f("f-q"),
    garage: f("f-garage"), suite: f("f-suite"), count: f("count"), empty: f("empty"), updated: f("updated") };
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
    if (grid && !go) art.append(saveButton(l));
    const foot = el("p", "listing-foot");
    foot.append(el("span", "listing-office", `Listed by ${l.office}`));
    foot.append(badge(l.url, `View ${l.address} on REALTOR.ca`));
    art.append(open, foot);
    return art;
  }

  /* Saved homes: kept in this browser only */
  let saved = new Set(store.get("bsSaved", []));
  function saveButton(l) {
    const b = el("button", "save"); b.type = "button";
    const paint = () => { const on = saved.has(l.id); b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", `${on ? "Saved" : "Save"}: ${l.address}`); b.textContent = on ? "♥" : "♡"; };
    b.addEventListener("click", () => { saved.has(l.id) ? saved.delete(l.id) : saved.add(l.id); store.set("bsSaved", [...saved]); paint(); savedCount(); if (onlySaved) render(); });
    paint(); return b;
  }
  const savedCount = () => { const n = f("saved-n"); if (n) n.textContent = all.filter(l => saved.has(l.id)).length; };
  let onlySaved = false, view = "list";

  /* Every filter, in one place. Keys are also the web address (?city=Leduc&beds=3) so a search can be shared or saved. */
  const sqftOf = l => !l.size ? 0 : /met/i.test(l.sizeUnits) ? l.size * 10.7639 : l.size;
  const FILTERS = {
    show: [ui.tag, (l, v) => l.tag === v],
    city: [ui.city, (l, v) => l.city === v],
    min: [ui.min, (l, v) => l.price >= +v],
    max: [ui.max, (l, v) => l.price <= +v],
    beds: [ui.beds, (l, v) => (l.beds || 0) >= +v],
    type: [ui.kind, (l, v) => l.kind === v],
    baths: [ui.baths, (l, v) => (l.baths || 0) >= +v],
    size: [ui.size, (l, v) => sqftOf(l) >= +v],
    fee: [ui.fee, (l, v) => (l.fee || 0) <= +v],
    built: [ui.year, (l, v) => (l.year || 0) >= +v],
    q: [ui.q, (l, v) => `${l.address} ${l.area} ${l.city} ${l.remarks}`.toLowerCase().includes(v.toLowerCase().trim())],
    garage: [ui.garage, l => l.garage],
    suite: [ui.suite, l => l.suite]
  };
  const valueOf = s => s.type === "checkbox" ? (s.checked ? "1" : "") : s.value;
  const setValue = (s, v) => {
    if (s.type === "checkbox") s.checked = !!v;
    else if (s.tagName === "SELECT") s.value = [...s.options].some(o => o.value === v) ? v : "";
    else s.value = v || "";
  };
  const current = () => Object.fromEntries(Object.entries(FILTERS).map(([k, [s]]) => [k, valueOf(s)]).filter(([, v]) => v));
  const matches = (l, c) => Object.entries(c).every(([k, v]) => FILTERS[k][1](l, v));
  const SORTS = {
    "": (a, b) => (b.listed || "").localeCompare(a.listed || ""),
    low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price,
    big: (a, b) => sqftOf(b) - sqftOf(a),
    ppsf: (a, b) => (sqftOf(a) ? a.price / sqftOf(a) : 1e9) - (sqftOf(b) ? b.price / sqftOf(b) : 1e9)
  };

  function describe(c) {
    const kinds = { house: "houses", attached: "townhouses and duplexes", condo: "condos" };
    const pre = c.show === "new" ? "new " : c.show === "value" ? "best-value " : "";
    const head = c.type ? pre + kinds[c.type] : c.show === "new" ? "new builds" : pre + "homes";
    const rest = [
      c.min && c.max ? `${short(+c.min)} to ${short(+c.max)}` : c.max ? `under ${short(+c.max)}` : c.min ? `over ${short(+c.min)}` : "",
      c.beds ? `${c.beds}+ bedrooms` : "", c.baths ? `${c.baths}+ bathrooms` : "", c.size ? `${(+c.size).toLocaleString("en-CA")}+ sq ft` : "",
      c.fee === "0" ? "no condo fee" : c.fee ? `condo fee up to $${c.fee}` : "", c.built ? `built ${c.built} or newer` : "",
      c.garage ? "with a garage" : "", c.suite ? "with a suite" : "", c.q ? `matching "${c.q.trim()}"` : ""
    ].filter(Boolean);
    return `${head} in ${c.city || "Greater Edmonton"}${rest.length ? ", " + rest.join(", ") : ""}`;
  }
  const short = v => v >= 1e6 ? `$${+(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1000)}k`;

  function render() {
    const c = current();
    let list = all.filter(l => matches(l, c));
    if (onlySaved) list = list.filter(l => saved.has(l.id));
    list.sort(SORTS[ui.sort.value] || SORTS[""]);
    grid.replaceChildren(...list.map(l => card(l)));
    ui.count.textContent = all.length ? `${list.length} of ${all.length} homes shown${onlySaved ? ", saved only" : ""}` : "";
    if (onlySaved && !list.length) grid.append(el("p", "quiet", "No saved homes yet. Tap ♡ on any home to keep it here."));
    // Keep the address bar in step, so the search can be bookmarked or sent to someone
    const q = new URLSearchParams(c); if (ui.sort.value) q.set("sort", ui.sort.value);
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
    const extra = ["type", "baths", "size", "fee", "built", "q", "garage", "suite"].filter(k => c[k]).length + (ui.sort.value ? 1 : 0);
    f("more-count").textContent = extra ? `(${extra})` : "";
    const summary = describe(c);
    f("a-summary").textContent = summary;
    f("a-search").value = summary;
    f("a-link").value = location.href;
    if (view === "map") drawMap(list);
    shown = list;
  }
  let shown = [];

  /* Quick searches: ready-made lists, shown only when at least two homes fit */
  const PRESETS = [
    ["Condos under $250k", { type: "condo", max: "250000" }],
    ["Townhomes under $350k", { type: "attached", max: "350000" }],
    ["Houses with a garage under $500k", { type: "house", garage: "1", max: "500000" }],
    ["Homes with a suite", { suite: "1" }],
    ["New builds", { show: "new" }],
    ["4+ bedrooms", { beds: "4" }],
    ["No condo fee under $400k", { fee: "0", max: "400000" }],
    ["Built 2020 or newer", { built: "2020" }]
  ];
  function presets() {
    const nav = f("presets"); if (!nav) return;
    PRESETS.forEach(([label, c]) => {
      const n = all.filter(l => matches(l, c)).length; if (n < 2) return;
      const b = el("button", "preset", label); b.type = "button";
      b.addEventListener("click", () => {
        Object.entries(FILTERS).forEach(([k, [s]]) => setValue(s, c[k] || ""));
        f("more").open = Object.keys(c).some(k => !["show", "city", "min", "max", "beds"].includes(k));
        render(); grid.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      nav.append(b);
    });
  }

  /* Map view: OpenStreetMap through Leaflet, loaded only when the visitor opens the map */
  let map, layer;
  function leaflet() {
    if (window.L) return Promise.resolve();
    return new Promise((ok, no) => {
      const css = el("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.append(css);
      const js = el("script"); js.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; js.onload = ok; js.onerror = no; document.head.append(js);
    });
  }
  async function drawMap(list) {
    const box = f("map");
    try { await leaflet(); } catch { box.textContent = "The map couldn't load. The list below shows every home."; return; }
    if (!map) {
      map = L.map(box, { scrollWheelZoom: false }).setView([53.5461, -113.4938], 10);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      layer = L.layerGroup().addTo(map);
    }
    layer.clearLayers();
    const pts = list.filter(l => l.lat && l.lng);
    pts.forEach(l => {
      const m = L.circleMarker([l.lat, l.lng], { radius: 7, weight: 2, color: "#2b1f17", fillColor: "#b08d57", fillOpacity: .9 }).addTo(layer);
      const pop = el("div", "map-pop");
      const open = el("button", "link", "See this home"); open.type = "button"; open.addEventListener("click", () => show(l));
      pop.append(el("strong", null, money(l.price)), el("span", null, `${l.address}, ${l.city}`), el("span", "fine", `Listed by ${l.office}`), open);
      m.bindPopup(pop);
    });
    if (pts.length) map.fitBounds(pts.map(l => [l.lat, l.lng]), { padding: [30, 30], maxZoom: 14 });
    setTimeout(() => map.invalidateSize(), 50);
  }
  function setView(v) {
    view = v;
    f("v-list").setAttribute("aria-pressed", v === "list"); f("v-map").setAttribute("aria-pressed", v === "map");
    f("map").hidden = v !== "map";
    if (v === "map") drawMap(shown);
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
    if (mustJoin(l)) return;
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
    const book = f("d-book"); if (book) book.href = `account.html?home=${encodeURIComponent(l.id)}#showings`;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    count(l);
  }

  /* Sign-up: the first GATE_AFTER homes open freely; the next one asks for a free account first.
     Cards, prices, brokerages and the REALTOR.ca links stay visible to everyone. */
  const gate = f("gate");
  let pending = null;
  function mustJoin(l) {
    if (!gate || store.get("bsJoined", false)) return false;
    const seen = store.get("bsSeen", []);
    if (seen.includes(l.id) || seen.length < GATE_AFTER) return false;
    pending = l;
    f("g-viewed").value = all.filter(x => seen.includes(x.id) || x.id === l.id).map(x => `${x.address}, ${x.city}`).slice(-5).join("; ");
    gate.showModal ? gate.showModal() : gate.setAttribute("open", "");
    return true;
  }
  function count(l) {
    if (store.get("bsJoined", false)) return;
    const seen = store.get("bsSeen", []);
    if (!seen.includes(l.id)) seen.push(l.id);
    store.set("bsSeen", seen.slice(-50));
  }
  f("gate-form")?.addEventListener("submit", e => {
    const form = e.currentTarget;
    const reach = [...form.querySelectorAll("[data-oneof]")].some(i => i.value.trim());
    if (form.checkValidity() && reach) {
      store.set("bsJoined", true);
      store.set("bsProfile", { name: f("g-name").value.trim(), email: f("g-email").value.trim(), phone: f("g-phone").value.trim() });
      setTimeout(() => { gate.close?.(); if (pending) { const l = pending; pending = null; show(l); } }, 1600);
    }
  });

  const stale = d => Date.now() - Date.parse(d.updated) > 24 * 3600e3;   // CREA: at most 24 hours old
  const stamp = d => { ui.updated.textContent = `Updated ${new Date(d.updated).toLocaleString("en-CA", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}.`.replace("..", "."); };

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
    const prices = [150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000, 600000, 700000, 800000, 1000000, 1500000, 2000000];
    prices.forEach(v => { const t = short(v); ui.min.add(new Option(t, v)); ui.max.add(new Option(t, v)); });
    Object.values(FILTERS).forEach(([s]) => s.addEventListener(s.type === "search" ? "input" : "change", render));
    ui.sort.addEventListener("change", render);
    f("f-reset").addEventListener("click", () => { Object.values(FILTERS).forEach(([s]) => setValue(s, "")); ui.sort.value = ""; render(); });
    f("v-list").addEventListener("click", () => setView("list"));
    f("v-map").addEventListener("click", () => setView("map"));
    f("v-saved").addEventListener("click", e => { onlySaved = !onlySaved; e.currentTarget.setAttribute("aria-pressed", onlySaved); render(); });
    fetch("data/listings.json", { cache: "no-cache" })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        all = d.listings || [];
        if (!all.length || stale(d)) throw 0;
        [...new Set(all.map(l => l.city).filter(Boolean))].sort().forEach(c => ui.city.add(new Option(c, c)));
        Object.entries(FILTERS).forEach(([k, [s]]) => { if (params.has(k)) setValue(s, params.get(k)); });
        if (params.has("sort")) setValue(ui.sort, params.get("sort"));
        if (["type", "baths", "size", "fee", "built", "q", "garage", "suite", "sort"].some(k => params.has(k))) f("more").open = true;
        stamp(d); presets(); savedCount(); render();
        const want = params.get("home"), home = want && all.find(l => String(l.id) === want);
        if (home) show(home);
        f("v-save")?.addEventListener("click", e => {
          const c = current(), q = new URLSearchParams(c).toString(), list = store.get("bsSearches", []);
          if (!list.some(x => x.q === q)) { list.unshift({ name: describe(c), q, at: Date.now() }); store.set("bsSearches", list.slice(0, 12)); }
          e.currentTarget.textContent = "Search saved ✓";
        });
      })
      .catch(() => { ui.empty.hidden = false; f("filters").hidden = true; ["presets", "alerts"].forEach(id => f(id) && (f(id).hidden = true)); document.querySelector(".listing-bar")?.setAttribute("hidden", ""); });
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
          words.append(h, el("p", "collection-why", c.why));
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
