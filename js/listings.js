/* Listing pages: terms of use, freshness, CREA analytics, search. */
(() => {
  const root = document.documentElement;
  if (!root.dataset.built) return;
  const $ = s => document.querySelector(s);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private browsing: ask again next page */ } }
  };
  const KEY = "ddf-terms-2026-06";

  // CREA requires a refresh every 24 hours. If the job stops, hide old listings.
  const stale = () => Date.now() - Date.parse(root.dataset.built) > 24 * 3600e3;
  const hideStale = () => {
    root.classList.add("ddf-old");
    $(".ddf-stale").hidden = false;
  };
  if (stale()) return hideStale();
  setInterval(() => { if (stale()) hideStale(); }, 60000);

  function report() {
    const { listing, dest } = root.dataset;
    if (!listing) return;
    let id = store.get("ddf-visitor");
    if (!id) { id = crypto.randomUUID(); store.set("ddf-visitor", id); }
    const q = new URLSearchParams({ ListingID: listing, DestinationID: dest, EventType: "view", UUID: `${id}-${dest}`, ReferralURL: location.href.split(/[?#]/)[0], LanguageID: "1" });
    new Image().src = "https://analytics.crea.ca/LogEvents.svc/LogEvents?" + q;
  }

  function open() {
    root.classList.remove("ddf-locked");
    report();
    if ($("#ddf-filters")) search();
  }
  if (store.get(KEY)) open();
  else $("#ddf-agree").addEventListener("click", () => {
    store.set(KEY, new Date().toISOString());
    open();
    scrollTo(0, 0);
    const h = $(".ddf h1"); h.tabIndex = -1; h.focus({ preventScroll: true });
  });

  async function search() {
    const form = $("#ddf-filters"), grid = $("#ddf-grid"), count = $("#ddf-count"), more = $("#ddf-more");
    const PAGE = 24;
    let data, found = [], shown = 0, run = 0;
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

    // Shared links keep their filters
    const start = new URLSearchParams(location.search);
    for (const [k, v] of start) {
      const f = form.elements[k];
      if (!f) continue;
      if (k === "area") f.value = [...f.options].find(o => o.text.toLowerCase() === v.toLowerCase())?.value ?? "";
      else { f.value = v; if (f.tagName === "SELECT" && f.selectedIndex < 0) f.selectedIndex = 0; }
    }

    function card(key, d) {
      const li = el("li", "ddf-card"), href = `/homes/${key}.html`;
      const pic = el("a", "ddf-pic"); pic.href = href; pic.tabIndex = -1; pic.setAttribute("aria-hidden", "true");
      if (d.i) { const img = el("img"); img.src = d.i; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; pic.append(img); } else pic.append(el("span", "fine", "No photo supplied"));
      const name = el("a", "ddf-name", d.a); name.href = href;
      const logo = el("a", "powered"); logo.href = d.u; logo.target = "_blank"; logo.rel = "noopener";
      const badge = el("img"); badge.src = "https://www.realtor.ca/images/en-ca/powered_by_realtor.svg"; badge.width = 125; badge.alt = "Powered by REALTOR.ca: view this listing on REALTOR.ca"; logo.append(badge);
      li.append(pic, el("p", "ddf-price", d.p), name, el("p", "", d.c), el("p", "", d.f), el("p", "ddf-by", `Listed by ${d.b}`), logo);
      return li;
    }
    async function next() {
      const mine = run, batch = found.slice(shown, shown + PAGE);
      more.disabled = true;
      const cards = await Promise.all(batch.map(async r => {
        try { const res = await fetch(`/homes/${r[0]}.json`); return res.ok ? card(r[0], await res.json()) : null; } catch { return null; }
      }));
      if (mine !== run) return;
      grid.append(...cards.filter(Boolean));
      if (batch.length && !cards.some(Boolean)) count.textContent = "These homes couldn't load. Check your connection and refresh the page.";
      shown += batch.length;
      more.disabled = false;
      more.hidden = shown >= found.length;
    }
    function apply() {
      const v = Object.fromEntries(new FormData(form)), hood = v.hood.trim().toLowerCase();
      const hoods = hood && new Set(data.hoods.flatMap((h, i) => h.toLowerCase().includes(hood) ? [i] : []));
      found = data.rows.filter(([, c, h, p, bd, ba]) =>
        (v.area === "" || c === +v.area) && (!hoods || hoods.has(h)) && (!v.min || p >= +v.min) && (!v.max || p <= +v.max) && (!v.beds || bd >= +v.beds) && (!v.baths || ba >= +v.baths));
      found.sort((a, b) => v.sort === "down" ? b[3] - a[3] : a[3] - b[3]);
      run++; shown = 0; grid.replaceChildren();
      count.textContent = found.length ? `${found.length.toLocaleString("en-CA")} ${found.length === 1 ? "home" : "homes"}` : "No homes match. Try a wider price range or another area.";
      const q = new URLSearchParams();
      for (const [k, x] of Object.entries(v)) if (x && !(k === "sort" && x === "up")) q.set(k, k === "area" ? form.elements.area.selectedOptions[0].text : x);
      history.replaceState(null, "", q.size ? "?" + q : location.pathname);
      next();
    }
    try {
      const res = await fetch("/homes/index.json");
      if (!res.ok) throw 0;
      data = await res.json();
    } catch {
      count.textContent = "Homes couldn't load. Check your connection and refresh the page.";
      return;
    }
    let wait;
    form.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(apply, 250); });
    form.addEventListener("submit", e => { e.preventDefault(); apply(); });
    more.addEventListener("click", next);
    apply();
  }
})();
