/* Homes for sale (homes.html)
   Reads data/listings.json (refreshed daily from REALTOR.ca DDF® by
   scripts/ddf.mjs), draws the cards, filters them, opens one home in a dialog,
   and after a few homes asks the visitor to sign up. Every card and detail
   shows the listing brokerage and links to the listing on REALTOR.ca. */
(() => {
  const grid = document.getElementById("grid");
  if (!grid) return;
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

  const tagText = l => l.tag === "new" ? "New build" : l.tag === "value" ? `${l.gap}% below similar homes` : "";

  // CREA's official "Powered by REALTOR.ca" logo, linked to the listing. Falls back to text if it can't load.
  const BADGE = "https://www.realtor.ca/images/en-ca/powered_by_realtor.svg";
  function badge(url, label) {
    const a = el("a", "realtor-ca"); a.href = url; a.target = "_blank"; a.rel = "noopener";
    const img = new Image(); img.src = BADGE; img.width = 110; img.alt = label; img.className = "realtor-badge";
    img.onerror = () => { img.remove(); a.textContent = "REALTOR.ca"; a.setAttribute("aria-label", label); };
    a.append(img); return a;
  }

  function card(l) {
    const art = el("article", "listing");
    const open = el("button", "listing-open");
    open.type = "button";
    open.setAttribute("aria-label", `${money(l.price)}, ${l.address}, ${l.city}. Open details`);
    const frame = el("div", "listing-photo");
    if (l.photos[0]) {
      const img = el("img"); img.src = l.photos[0]; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      img.width = 800; img.height = 600; frame.append(img);
    }
    if (l.tag) frame.append(el("span", "listing-tag", tagText(l)));
    open.append(frame, el("p", "listing-price", money(l.price)), el("p", "listing-address", l.address),
      el("p", "listing-place", [l.area, l.city].filter(Boolean).join(", ")), el("p", "listing-facts", facts(l)));
    open.addEventListener("click", () => show(l));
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

  /* One home */
  const dlg = f("detail");
  function show(l) {
    const photos = f("d-photos"); photos.replaceChildren();
    l.photos.forEach((src, i) => { const img = el("img"); img.src = src; img.alt = i ? "" : `Photo of ${l.address}`; img.loading = i ? "lazy" : "eager"; photos.append(img); });
    f("d-price").textContent = money(l.price);
    f("d-address").textContent = `${l.address}, ${l.city}`;
    f("d-facts").textContent = [tagText(l), facts(l), l.year ? `Built ${l.year}` : "", l.mls ? `MLS® ${l.mls}` : ""].filter(Boolean).join(" · ");
    f("d-remarks").textContent = l.remarks;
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
  f("gate-form").addEventListener("submit", e => {
    const form = e.currentTarget;
    const reach = [...form.querySelectorAll("[data-oneof]")].some(i => i.value.trim());
    if (form.checkValidity() && reach) store.set("bsJoined", true);
  });

  /* Filters */
  const prices = [250000, 300000, 350000, 400000, 450000, 500000, 600000, 700000, 800000, 1000000, 1500000];
  prices.forEach(v => { const t = v >= 1e6 ? `$${v / 1e6}M` : `$${v / 1000}k`; ui.min.add(new Option(t, v)); ui.max.add(new Option(t, v)); });
  [ui.tag, ui.city, ui.min, ui.max, ui.beds].forEach(s => s.addEventListener("change", render));

  fetch("data/listings.json", { cache: "no-cache" })
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(d => {
      all = d.listings || [];
      // CREA allows listings at most 24 hours old. If a refresh fails, take them down rather than show old ones.
      if (!all.length || Date.now() - Date.parse(d.updated) > 24 * 3600e3) throw 0;
      [...new Set(all.map(l => l.city))].sort().forEach(c => ui.city.add(new Option(c, c)));
      ui.updated.textContent = `Updated ${new Date(d.updated).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" })}.`;
      render();
    })
    .catch(() => { ui.empty.hidden = false; f("filters").hidden = true; });
})();
