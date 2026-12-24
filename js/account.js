/* My homes (account.html): saved homes, top picks, saved searches, recently viewed,
   showing availability, details and privacy. Everything is read from this browser
   (localStorage) and the public listings file; nothing leaves unless a form is sent.
   Every card shows its listing brokerage and links to REALTOR.ca (CREA DDF rules). */
(() => {
  const $ = id => document.getElementById(id);
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const money = n => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

  const profile = get("bsProfile", {});
  if (profile.name) { $("me-hello").textContent = `Welcome back, ${profile.name.split(" ")[0]}`; }
  ["name", "email", "phone"].forEach(k => { const i = $("me-" + k); if (i && profile[k]) i.value = profile[k]; });
  if (profile.name) $("sh-name").value = profile.name;
  if (profile.phone || profile.email) $("sh-phone").value = profile.phone || profile.email;
  $("me-form").addEventListener("submit", () => put("bsProfile", { name: $("me-name").value.trim(), email: $("me-email").value.trim(), phone: $("me-phone").value.trim() }));

  function card(l) {
    const a = el("article", "me-card");
    const open = el("a", "me-open"); open.href = `homes.html?home=${encodeURIComponent(l.id)}`;
    if (l.photos && l.photos[0]) { const img = el("img"); img.src = l.photos[0]; img.alt = ""; img.loading = "lazy"; open.append(img); }
    open.append(el("p", "me-price", money(l.price)), el("p", "me-addr", `${l.address}, ${l.city}`),
      el("p", "me-facts", [l.beds != null ? `${l.beds} bed` : "", l.baths ? `${l.baths} bath` : "", l.size ? `${l.size.toLocaleString("en-CA")} sq ft` : ""].filter(Boolean).join(" · ")));
    const foot = el("p", "me-foot"); foot.append(el("span", null, `Listed by ${l.office}`));
    const r = el("a", null, "REALTOR.ca"); r.href = l.url; r.target = "_blank"; r.rel = "noopener"; foot.append(r);
    a.append(open, foot); return a;
  }
  const fill = (id, list, empty) => { const g = $(id); g.replaceChildren(...list.map(card)); if (!list.length) g.append(el("p", "me-empty", empty)); };

  Promise.all(["data/listings.json", "data/featured.json"].map(u => fetch(u, { cache: "no-cache" }).then(r => r.ok ? r.json() : {}).catch(() => ({}))))
    .then(([a, f]) => {
      const byId = new Map();
      (a.listings || []).forEach(l => byId.set(l.id, l));
      (f.collections || []).forEach(c => c.homes.forEach(l => byId.has(l.id) || byId.set(l.id, l)));
      const all = [...byId.values()];
      const saved = get("bsSaved", []).map(id => byId.get(id)).filter(Boolean);
      const seen = get("bsSeen", []).slice().reverse().map(id => byId.get(id)).filter(Boolean).slice(0, 6);
      fill("sv-grid", saved, "No saved homes yet. Browse Find My Home and tap ♡ on the ones you like.");
      fill("rc-grid", seen, "Homes you open will show up here.");
      const want = new URLSearchParams(location.search).get("home"), w = want && byId.get(want);
      if (w) $("sh-homes").value = `${w.address}, ${w.city}${w.mls ? ` (MLS® ${w.mls})` : ""}`;
      else if (saved.length) $("sh-homes").value = saved.slice(0, 5).map(l => `${l.address}, ${l.city}`).join("; ");

      // Top picks: homes like the ones you saved or searched for, best matches first
      const searches = get("bsSearches", []);
      const basis = [...saved, ...seen];
      const avg = basis.length ? basis.reduce((s, l) => s + l.price, 0) / basis.length : 0;
      const cities = new Set(basis.map(l => l.city)), beds = basis.map(l => l.beds || 0);
      const savedIds = new Set(saved.map(l => l.id));
      const score = l => {
        let s = 0;
        if (cities.has(l.city)) s += 2;
        if (avg && Math.abs(l.price - avg) / avg < 0.15) s += 2;
        if (beds.some(b => Math.abs((l.beds || 0) - b) <= 1)) s += 1;
        searches.forEach(q => { const p = new URLSearchParams(q.q); if ((!p.get("city") || p.get("city") === l.city) && (!p.get("max") || l.price <= +p.get("max")) && (!p.get("beds") || (l.beds || 0) >= +p.get("beds"))) s += 3; });
        if (l.tag === "new" || l.tag === "value") s += 0.5;
        return s;
      };
      let picks = all.filter(l => !savedIds.has(l.id)).map(l => [score(l), l]).filter(([s]) => s > 0).sort((x, y) => y[0] - x[0]).map(x => x[1]).slice(0, 6);
      if (!picks.length) { picks = (f.collections || []).map(c => c.homes[0]).filter(Boolean).slice(0, 6); $("pk-why").textContent = "To start, a few of this week's featured homes. Save homes or searches and these will tune to you."; }
      fill("pk-grid", picks, "New picks appear as homes are listed.");
    });

  // Saved searches
  const list = $("ss-list");
  const drawSearches = () => {
    const s = get("bsSearches", []);
    list.replaceChildren(...s.map((x, i) => {
      const li = el("li"); const a = el("a", null, x.name); a.href = `homes.html?${x.q}`;
      const del = el("button", "link", "Remove"); del.type = "button"; del.setAttribute("aria-label", `Remove saved search: ${x.name}`);
      del.addEventListener("click", () => { s.splice(i, 1); put("bsSearches", s); drawSearches(); });
      li.append(a, del); return li;
    }));
    if (!s.length) { const li = el("li", "me-empty"); li.append("No saved searches yet. ", Object.assign(el("a", null, "Start a search"), { href: "homes.html" }), "."); list.append(li); }
  };
  drawSearches();

  // Privacy
  $("me-cookies").addEventListener("click", () => { const b = document.querySelector(".cookie-choices"); if (b) b.click(); else alert("This site uses no advertising cookies right now."); });
  $("me-clear").addEventListener("click", () => {
    if (!confirm("Remove your saved homes, searches and details from this device?")) return;
    ["bsSaved", "bsSeen", "bsSearches", "bsProfile", "bsJoined", "bsGateAt", "bsMonthly", "bsSrc"].forEach(k => { try { localStorage.removeItem(k); } catch {} });
    location.reload();
  });
})();
