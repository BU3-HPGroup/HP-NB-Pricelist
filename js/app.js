/* HP Product Pricelist — Iontech
   Renders everything from data/products.json, data/types.json and data/sites.json.
   No build step and no server code: works on GitHub Pages as plain static files. */
(function () {
  "use strict";

  // ---------- Constants ----------
  const PRICE_START = 40000;
  const PRICE_STEP = 10000;
  const PRICE_TOP = 100000;
  const PAGE_SIZE_ALL = Infinity;

  const pesoWhole = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  // prices are shown rounded to the whole peso (Excel may hold centavos, e.g. SRP x 0.85)
  const fmtPrice = (v) => (typeof v === "number"
    ? pesoWhole.format(Math.round(v)).replace("PHP", "₱").replace(/\s/g, "")
    : "—");
  const hasPromoDp = (p) => typeof p.promoDp === "number" && typeof p.dp === "number" && p.promoDp < p.dp;
  // "Promo SRP" column: a temporary consumer price below the regular SRP (with an optional note from "Comments")
  const hasPromoSrp = (p) => typeof p.promoSrp === "number" && typeof p.srp === "number" && p.promoSrp < p.srp;
  const srpNow = (p) => (hasPromoSrp(p) ? p.promoSrp : p.srp);
  const fmtNum = (v) => new Intl.NumberFormat("en-PH").format(v);

  const ICONS = {
    shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.3-3 8-7 9.5-4-1.5-7-5.2-7-9.5V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    upgrade: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/><path d="M5 21h14"/></svg>',
    cpu: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg>',
    ram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M7 17v2M11 17v2M15 17v2M7 10v4M11 10v4M15 10v4"/></svg>',
    storage: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="17" cy="12" r="1"/><path d="M6 12h6"/></svg>',
    display: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M2 19h20"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></svg>',
    photos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M11 8v6M8 11h6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    external: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    catalog: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 15h7M14 18h5M14 21h6"/></svg>',
    service: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a1.8 1.8 0 0 0 2.5 2.5l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.3-.4-.4-2.3z"/><path d="M17 17l3 3"/></svg>',
    warranty: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>',
    gift: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8H8.5a2.5 2.5 0 1 1 0-5C11 3 12 8 12 8zM12 8h3.5a2.5 2.5 0 1 0 0-5C13 3 12 8 12 8z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    tag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></svg>',
  };

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
  };

  // ---------- State ----------
  const state = {
    products: [],
    types: [],          // [{code,label,description}]
    typeMap: {},
    sites: [],
    query: "",
    fTypes: new Set(),
    fCpu: new Set(),
    fPrice: new Set(),
    fChg: new Set(),     // "What's new" filter: new / price / status
    fStock: new Set(),   // Availability filter: "On hand", "Order basis", "Limited" … (labels from availability())
    changes: { main: { byKey: {} }, ltb: { byKey: {} } },
    sort: "default",
    view: store.get("hpPricelist.view") === "list" ? "list" : "grid",
    meta: null,
    mode: "main",        // "main" = pricelist, "ltb" = last-time-buy catalog
    ds: {},              // datasets: { main: {products, types, typeMap}, ltb: {...} }
    saved: {},           // filter selections remembered per dataset
    promos: [],
    freebie: null,
    noFreebie: {},
    rewards: {},         // SKU (upper case) -> { amount, label, promoId }
  };

  const PLACEHOLDER = "assets/images/laptop-placeholder.svg";
  const priceKey = (p) => (p.sale != null ? p.sale : srpNow(p));
  const skuKey = (s) => String(s || "").toUpperCase();

  function setMode(m) {
    if (!state.ds[m]) m = "main";
    if (state.mode === m && state.products === state.ds[m].products) return;
    state.saved[state.mode] = { t: new Set(state.fTypes), c: new Set(state.fCpu), p: new Set(state.fPrice), g: new Set(state.fChg), s: new Set(state.fStock) };
    state.mode = m;
    const d = state.ds[m];
    state.products = d.products; state.types = d.types; state.typeMap = d.typeMap;
    const sv = state.saved[m] || { t: new Set(), c: new Set(), p: new Set(), g: new Set() };
    state.fTypes = sv.t; state.fCpu = sv.c; state.fPrice = sv.p; state.fChg = sv.g || new Set(); state.fStock = sv.s || new Set();
    searchMode = { q: null, phrase: true };
    document.body.classList.toggle("mode-ltb", m === "ltb");
  }

  // ---------- Price bands (based on SRP) ----------
  function buildBands() {
    const bands = [{ id: "lt" + PRICE_START, label: "Below " + fmtPrice(PRICE_START), min: -Infinity, max: PRICE_START - 0.01 }];
    for (let lo = PRICE_START; lo < PRICE_TOP; lo += PRICE_STEP) {
      bands.push({ id: String(lo), label: fmtPrice(lo) + "–" + fmtPrice(lo + PRICE_STEP - 1), min: lo, max: lo + PRICE_STEP - 0.01 });
    }
    bands.push({ id: PRICE_TOP + "plus", label: fmtPrice(PRICE_TOP) + "+", min: PRICE_TOP, max: Infinity });
    return bands;
  }
  const BANDS = buildBands();
  const bandOf = (srp) => (typeof srp === "number" ? (BANDS.find((b) => srp >= b.min && srp <= b.max) || {}).id : null);

  // ---------- Search ----------
  const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  const compact = (s) => norm(s).replace(/[^a-z0-9]/g, "");

  function indexProduct(p) {
    const t = state.typeMap[p.type];
    const fields = [p.model, p.sku, p.type, t && t.label, p.platform, p.cpu, p.cpuBrand, p.ram, p.storage, p.graphics,
      p.display, p.displayShort, p.os, p.color, p.camera, p.formFactor, p.series, p.specsRaw,
      p.extra && Object.values(p.extra).join(" "), p.tagging, p.partNo, p.matNo, hasPromoDp(p) && "promo dp promo", hasPromoSrp(p) && "promo srp promo price sale", p.promoState === "upcoming" && "upcoming promo", tiersOf(p).length && "promo dp tier group dealer promo", p.note, p.segment, p.otherSpecs && p.otherSpecs.join(" "),
      p.title, p.specSheet && "wolf security sure start sure click sure sense sure run sure recover sure admin business"];
    p._hay = norm(fields.filter(Boolean).join(" | "));
    p._hayC = compact(p._hay);
    p._band = bandOf(priceKey(p));
  }

  // Phrase matching first ("Ultra 7", "14-kb0105", "OmniBook 5 Flip"). Only when no product contains the
  // whole phrase do we fall back to "every word must appear" so loose word matches never dilute exact hits.
  const phraseHit = (p, nq, cq) => p._hay.includes(nq) || (cq.length >= 3 && p._hayC.includes(cq));
  let searchMode = { q: null, phrase: true };
  function prepareQuery() {
    const nq = norm(state.query), cq = compact(state.query);
    searchMode = { q: state.query, nq, cq, words: nq.split(" ").filter(Boolean),
      phrase: !nq || state.products.some((p) => phraseHit(p, nq, cq)) };
  }
  function matchesQuery(p) {
    if (!state.query) return true;
    if (searchMode.q !== state.query) prepareQuery();
    if (searchMode.phrase) return phraseHit(p, searchMode.nq, searchMode.cq);
    return searchMode.words.length > 1 && searchMode.words.every((w) => p._hay.includes(w));
  }

  // ---------- Filtering ----------
  function passes(p, skip) {
    if (!matchesQuery(p)) return false;
    if (skip !== "type" && state.fTypes.size && !state.fTypes.has(p.type)) return false;
    if (skip !== "cpu" && state.fCpu.size && !state.fCpu.has(p.cpuBrand || "Other")) return false;
    if (skip !== "price" && state.fPrice.size && !state.fPrice.has(p._band)) return false;
    if (skip !== "chg" && state.fChg.size && !chgKinds(p).some((k) => state.fChg.has(k))) return false;
    if (skip !== "stock" && state.fStock.size && !state.fStock.has(stockKey(p))) return false;
    return true;
  }

  function sorted(list) {
    const l = list.slice();
    if (state.sort === "srp-asc") l.sort((a, b) => (priceKey(a) ?? Infinity) - (priceKey(b) ?? Infinity));
    else if (state.sort === "srp-desc") l.sort((a, b) => (priceKey(b) ?? -Infinity) - (priceKey(a) ?? -Infinity));
    else if (state.sort === "model-asc") l.sort((a, b) => a.model.localeCompare(b.model));
    else l.sort((a, b) => a.row - b.row);
    return l;
  }

  // Availability filter value for a product ("No status" when the pricelist has none)
  function stockKey(p) { const a = availability(p); return a ? a.label : "No status"; }
  const STOCK_ORDER = ["On hand", "Limited", "Very limited", "Incoming", "On order", "Order basis", "Sold out", "Out of stock"];
  const ONHAND = "On hand";

  // ---------- Rendering: filters ----------
  function checkHTML(group, value, label, count, checked) {
    return `<label class="check${count === 0 && !checked ? " is-empty" : ""}">
      <input type="checkbox" data-group="${group}" value="${esc(value)}"${checked ? " checked" : ""}>
      <span class="box">${ICONS.check}</span>
      <span class="label">${esc(label)}</span>
      <span class="n">${count}</span>
    </label>`;
  }

  function renderFilters() {
    const countBy = (skip, keyFn) => {
      const m = {};
      state.products.forEach((p) => { if (passes(p, skip)) { const k = keyFn(p); m[k] = (m[k] || 0) + 1; } });
      return m;
    };
    const tc = countBy("type", (p) => p.type);
    $("#fType").innerHTML = state.types.map((t) => checkHTML("type", t.code, t.label, tc[t.code] || 0, state.fTypes.has(t.code))).join("");

    const cc = countBy("cpu", (p) => p.cpuBrand || "Other");
    const brands = Array.from(new Set(state.products.map((p) => p.cpuBrand || "Other")));
    const order = ["Intel", "AMD", "Qualcomm", "NVIDIA", "Other"];
    brands.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    $("#fCpu").innerHTML = brands.map((b) => checkHTML("cpu", b, b, cc[b] || 0, state.fCpu.has(b))).join("");

    const kc = {};
    state.products.forEach((p) => { if (passes(p, "chg")) chgKinds(p).forEach((k) => { kc[k] = (kc[k] || 0) + 1; }); });
    const kinds = Object.keys(CHG_LABEL).filter((k) => state.products.some((p) => chgKinds(p).includes(k)));
    $("#fChgGroup").hidden = kinds.length === 0;
    $("#chgLegend").textContent = `(last ${state.changes.windowDays || 14} days)`;
    $("#fChg").innerHTML = kinds.map((k) => checkHTML("chg", k, CHG_LABEL[k], kc[k] || 0, state.fChg.has(k))).join("");

    const sc = countBy("stock", stockKey);
    const stocks = Array.from(new Set(state.products.map(stockKey)));
    stocks.sort((a, b) => (STOCK_ORDER.indexOf(a) + 1 || 99) - (STOCK_ORDER.indexOf(b) + 1 || 99));
    $("#fStockGroup").hidden = stocks.length < 2 && !state.fStock.size;
    $("#fStock").innerHTML = stocks.map((v) => checkHTML("stock", v, v, sc[v] || 0, state.fStock.has(v))).join("");
    const ob = $("#onhandToggle");
    if (ob) {
      const on = state.fStock.size === 1 && state.fStock.has(ONHAND);
      ob.hidden = !stocks.includes(ONHAND) || stocks.length < 2;
      ob.setAttribute("aria-pressed", on ? "true" : "false");
      ob.classList.toggle("on", on);
      $("#onhandN").textContent = countBy("stock", stockKey)[ONHAND] || 0;
    }

    const pc = countBy("price", (p) => p._band);
    $("#fPrice").innerHTML = BANDS.map((b) => checkHTML("price", b.id, b.label, pc[b.id] || 0, state.fPrice.has(b.id))).join("");
  }

  function renderChips() {
    const chips = [];
    if (state.query) chips.push({ g: "q", v: "", label: `“${state.query}”` });
    state.fTypes.forEach((v) => chips.push({ g: "type", v, label: (state.typeMap[v] || {}).label || v }));
    state.fCpu.forEach((v) => chips.push({ g: "cpu", v, label: v }));
    state.fPrice.forEach((v) => chips.push({ g: "price", v, label: (BANDS.find((b) => b.id === v) || {}).label || v }));
    state.fChg.forEach((v) => chips.push({ g: "chg", v, label: CHG_LABEL[v] || v }));
    state.fStock.forEach((v) => chips.push({ g: "stock", v, label: v === ONHAND ? "On hand only" : v }));
    $("#activeChips").innerHTML = chips.map((c) =>
      `<button type="button" class="chip" data-g="${c.g}" data-v="${esc(c.v)}" aria-label="Remove filter ${esc(c.label)}">${esc(c.label)}${ICONS.x}</button>`).join("");
    const n = state.fTypes.size + state.fCpu.size + state.fPrice.size + state.fChg.size + state.fStock.size;
    const badge = $("#filterBadge");
    badge.textContent = n;
    badge.hidden = n === 0;
  }

  // ---------- Rendering: products ----------
  function heroImg(p, cls, sizes) {
    const img = p.images && p.images[0];
    if (!img) {
      return `<img class="ph" src="${PLACEHOLDER}" alt="${esc(p.model)} — image coming soon" loading="lazy" decoding="async" width="400" height="300">`;
    }
    return `<img src="${esc(img.thumb)}" srcset="${esc(img.thumb)} 360w, ${esc(img.src)} 1200w" sizes="${sizes}" alt="${esc(p.model)} — ${esc(img.angle)}" loading="lazy" decoding="async" width="360" height="${Math.round(360 * img.height / img.width)}"${cls ? ` class="${cls}"` : ""}>`;
  }

  function idsHTML(p, cls) {
    if (!p.partNo && !p.matNo) return "";
    return `<p class="pn-line${cls ? " " + cls : ""}">${p.partNo ? `<span title="Part number"><i>PN</i>${esc(p.partNo)}</span>` : ""}${p.matNo ? `<span title="Material number"><i>Mat</i>${esc(p.matNo)}</span>` : ""}</p>`;
  }

  function skuTitle(p) {
    const name = p.sku && p.model.endsWith(p.sku) ? p.model.slice(0, -p.sku.length).trim() : p.model;
    return p.sku && p.model.endsWith(p.sku)
      ? `${esc(name)} <span class="sku"><b>${esc(p.sku)}</b></span>`
      : esc(p.model);
  }

  function keySpecs(p) {
    return [
      p.cpu && { k: "cpu", label: "Processor", v: p.cpu },
      p.ram && { k: "ram", label: "Memory", v: p.ram },
      p.storage && { k: "storage", label: "Storage", v: p.storage },
      (p.displayShort || p.display) && { k: "display", label: "Display", v: p.displayShort || p.display },
    ].filter(Boolean);
  }

  // Two fixed columns (SRP | DP or Promo DP), each with label, value and one sub-line,
  // so every card's price block has the same height and lines up across a row.
  // ---------- Tiered promo dealer prices (Excel "Promo DP" → Group A / B / C; dealer lists on sheet 2) ----------
  const tiersOf = (p) => (p && p.sale == null && Array.isArray(p.promoTiers) ? p.promoTiers : []);
  const groupOf = (code) => (state.groups || []).find((g) => g.code === code) || { code, label: "Group " + code, dealers: [] };
  const groupWho = (g) => (g.everyoneElse ? "All other dealers" : `${g.dealers.length} named dealer${g.dealers.length === 1 ? "" : "s"}`);
  function tierStripHTML(p, cls) {
    const T = tiersOf(p);
    if (!T.length) return "";
    return `<div class="tier-strip${cls ? " " + cls : ""}" title="Promo dealer price depends on the dealer's group — see Promos for the dealer list">
      <span class="ts-h">${ICONS.tag}Promo DP by dealer group</span>
      <ul>${T.map((t) => { const g = groupOf(t.group); return `<li class="tg-${esc(t.group)}"><span>${esc(g.label)}<small>${esc(g.everyoneElse ? "All other dealers" : "Selected dealers")}</small></span><b>${fmtPrice(t.dp)}</b></li>`; }).join("")}</ul>
    </div>`;
  }
  function tierTableHTML(p) {
    const T = tiersOf(p);
    if (!T.length) return "";
    return `<section class="tier-detail" aria-labelledby="tierH">
      <h3 class="detail-h" id="tierH">Promo dealer price — by dealer group</h3>
      <p class="tier-lead">The promo DP a dealer gets depends on their group. Check the dealer's group before quoting.</p>
      <table class="tier-table"><thead><tr><th>Dealer group</th><th>Who can avail</th><th>Promo DP</th><th>vs regular DP</th></tr></thead><tbody>
      ${T.map((t) => { const g = groupOf(t.group), save = p.dp - t.dp; return `<tr class="tg-${esc(t.group)}"><th scope="row">${esc(g.label)}</th>
        <td>${g.everyoneElse ? "All other dealers" : `<details><summary>${esc(groupWho(g))}</summary><ul>${g.dealers.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></details>`}</td>
        <td><b>${fmtPrice(t.dp)}</b></td><td>${save > 0.5 ? `<span class="save">Save ${fmtPrice(save)}</span>` : `<span class="muted">Same as regular DP</span>`}</td></tr>`; }).join("")}
      </tbody></table>
      <p class="tier-note">Regular DP ${fmtPrice(p.dp)}${hasPromoSrp(p) ? ` · Promo SRP ${fmtPrice(p.promoSrp)} (regular ${fmtPrice(p.srp)})` : ` · SRP ${fmtPrice(p.srp)}`}</p>
    </section>`;
  }

  function priceHTML(p) {
    const srp = hasPromoSrp(p)
      ? `<div class="price promo-srp"><span class="lbl">${ICONS.tag}Promo SRP</span><span class="val">${fmtPrice(p.promoSrp)}</span>` +
        `<span class="sub"><s class="was-dp">SRP ${fmtPrice(p.srp)}</s> <span class="save">Save ${fmtPrice(p.srp - p.promoSrp)}</span></span></div>`
      : `<div class="price srp"><span class="lbl">SRP</span><span class="val">${fmtPrice(p.srp)}</span><span class="sub">Suggested retail</span></div>`;
    if (tiersOf(p).length) {
      return srp + `<div class="price dp"><span class="lbl">DP</span><span class="val">${fmtPrice(p.dp)}</span><span class="sub">Regular dealer price</span></div>`;
    }
    if (hasPromoDp(p)) {
      return srp + `<div class="price promo-dp"><span class="lbl">${ICONS.tag}Promo DP</span><span class="val">${fmtPrice(p.promoDp)}</span>` +
        `<span class="sub"><s class="was-dp">DP ${fmtPrice(p.dp)}</s> <span class="save">Save ${fmtPrice(p.dp - p.promoDp)}</span></span></div>`;
    }
    return srp + `<div class="price dp"><span class="lbl">DP</span><span class="val">${fmtPrice(p.dp)}</span><span class="sub">Dealer price</span></div>`;
  }

  function promoBadge(p, inline) {
    const cls = "pdp-badge" + (inline ? " inline" : "") + (hasPromoSrp(p) ? " promo-price" : "");
    if (hasPromoSrp(p)) return `<span class="${cls}">${ICONS.tag}Promo price</span>`;
    if (hasPromoDp(p)) return `<span class="${cls}">${ICONS.tag}Promo DP</span>`;
    return "";
  }
  // "Comments" from the pricelist, e.g. "Maximum 50 units only until Oct 31, 2026"
  function noteHTML(p, cls) {
    const c = cls ? " " + cls : "";
    if (p.promoState === "upcoming") {   // "Don't offer yet" — reference only, regular price is still the selling price
      const v = [p.upcomingSrp != null && `SRP ${fmtPrice(p.upcomingSrp)}`, p.upcomingDp != null && `DP ${fmtPrice(p.upcomingDp)}`].filter(Boolean).join(" · ");
      return `<p class="promo-note upcoming${c}" title="${esc(p.note || "")}">${ICONS.clock}<span><b>Upcoming promo — don't offer yet</b>${v ? `<em>${esc(v)}</em>` : ""}<small>${esc(p.note || "For reference only")}</small></span></p>`;
    }
    if (p.promoState === "soldout") return `<p class="promo-note ended${c}">${ICONS.clock}<span><b>Promo-priced units sold out</b><small>${esc(p.note || "")}</small></span></p>`;
    return p.note ? `<p class="promo-note${cls ? " " + cls : ""}">${ICONS.clock}<span>${esc(p.note)}</span></p>` : "";
  }

  // paid upgrade offers from data/promos.json "addons" (matched by part number / SKU)
  function addonFor(p) {
    return (state.addons || []).find((a) => (a.partNo && p.partNo && skuKey(a.partNo) === skuKey(p.partNo)) || (a.sku && skuKey(a.sku) === skuKey(p.sku))) || null;
  }
  function addonHTML(p, cls) {
    const a = p.sale == null ? addonFor(p) : null;
    return a ? `<p class="addon-line${cls ? " " + cls : ""}" title="${esc(a.caption || a.title)}">${ICONS.upgrade}<span>${esc(a.to || a.label)} upgrade <b>+${fmtPrice(a.price)}</b></span></p>` : "";
  }
  function addonBox(p) {
    const a = p.sale == null ? addonFor(p) : null;
    return a ? `<div class="addon-box">${ICONS.upgrade}<div><b>${esc(a.title)}</b><span>${esc(a.caption || "")}</span></div><em>+${fmtPrice(a.price)}</em></div>` : "";
  }
  // key visuals for a model (data/promos.json "modelKVs", matched by part number) — shown in the details for sales reference
  function kvFor(p) { return (state.kvs || []).filter((k) => p.partNo && skuKey(k.partNo) === skuKey(p.partNo)); }
  function kvHTML(p) {
    const L = p.sale == null ? kvFor(p) : [];
    if (!L.length) return "";
    return `<div class="kv-ref"><h3 class="detail-h">Sales reference</h3>${L.map((k, i) => `
      <div class="kv-item">
        <button type="button" class="kv-thumb" data-kv="${i}" aria-label="Enlarge ${esc(k.title)}"><img src="${esc(k.thumb || k.image)}" alt="${esc(k.title)}" loading="lazy" decoding="async"><span class="enlarge-hint">${ICONS.zoom}Enlarge</span></button>
        <div class="kv-txt"><b>${esc(k.title)}</b><span>${esc(k.caption || "")}</span>
          <span class="kv-acts"><button type="button" class="btn btn-outline" data-kv="${i}">${ICONS.zoom} View full size</button>
          <a class="btn btn-outline" href="${esc(k.image)}" download>Save image</a></span></div>
      </div>`).join("")}</div>`;
  }
  // HP Wolf Security "Sure" features, from the HP spec sheet (source/specsheets)
  function wolfHTML(p) {
    const sh = p.specSheet;
    if (!sh || !(sh.sure || []).length) return "";
    const ORDER = ["HP Sure Start", "HP Sure Sense", "HP Sure Click", "HP Sure Run", "HP Sure Recover", "HP Sure Admin"];
    const rank = (n) => (ORDER.indexOf(n) + 1) || 99;
    const known = sh.sure.filter((x) => x.what).sort((a, b) => rank(a.name) - rank(b.name)), other = sh.sure.filter((x) => !x.what).map((x) => x.name);
    const reqs = known.filter((x) => (x.notes || []).length);
    return `<section class="wolf" aria-labelledby="wolfH">
      <div class="wolf-head">${ICONS.shield}<div><h3 id="wolfH">HP Wolf Security — the “Sure” features</h3>
        <p>Built-in, hardware-enforced protection listed on HP's spec sheet for ${esc(p.partNo || p.sku)}.</p></div></div>
      <ul class="wolf-list">${known.map((x) => `<li><b>${esc(x.name)}</b><span>${esc(x.what)}</span></li>`).join("")}</ul>
      ${reqs.length ? `<details class="wolf-more"><summary>Requirements (HP spec sheet footnotes)</summary>
        <ul class="wolf-reqs">${reqs.map((x) => `<li>${esc(x.notes.join(" "))}</li>`).join("")}</ul></details>` : ""}
      ${other.length || (sh.security || []).length ? `<details class="wolf-more"><summary>All security &amp; manageability features (${(sh.security || []).length + other.length})</summary>
        <ul>${other.concat(sh.security || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
    </section>`;
  }
  function sheetHTML(p) {
    const sh = p.specSheet;
    if (!sh || !(sh.rows || []).length) return "";
    return `<details class="raw sheet" open><summary>HP spec sheet — ${esc(sh.name || p.model)}</summary>
      <table class="spec-table"><tbody>${sh.rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
      <p class="spec-src-note">Source: HP technical specifications, ${esc(sh.sourceFile || "")}</p></details>`;
  }
  function wolfChips(p) {
    const sh = p.specSheet;
    if (!sh || !(sh.sure || []).length) return "";
    return `<p class="wolf-chip" title="${esc(sh.sure.map((x) => x.name).join(", "))}">${ICONS.shield}<span>HP Wolf Security · ${sh.sure.filter((x) => x.what).length} Sure features</span></p>`;
  }

  function typeLabel(p) { return (state.typeMap[p.type] || {}).label || p.type; }

  function rewardBadge(p) {
    const r = state.rewards[skuKey(p.sku)];
    return r ? `<span class="promo-badge" title="${esc(r.title)}">${ICONS.gift}${fmtPrice(r.amount)} ${esc(r.label)}</span>` : "";
  }

  function hasFreebie(p) {
    const f = state.freebie;
    if (!f) return false;
    return !(p && (state.noFreebie[skuKey(p.sku)] || (p.partNo && state.noFreebie[skuKey(p.partNo)])));
  }

  function freebieHTML(p) {
    const f = state.freebie;
    if (!hasFreebie(p)) return "";
    return `<div class="freebie-line" title="${esc(f.caption || "")}">
      <img src="${esc(f.thumb || f.image)}" alt="" width="40" height="32" loading="lazy" decoding="async">
      <span><b>${esc(f.label || "FREE")}</b> ${esc(f.shortName || f.name)}</span>
    </div>`;
  }

  // Availability label: "Status" column (current pricelist) or the LTB label made from Qty at build time.
  const AVAIL = {
    onhand: ["On hand", "ok"], instock: ["On hand", "ok"], available: ["On hand", "ok"],
    limited: ["Limited", "warn"], limitedstock: ["Limited", "warn"],
    verylimited: ["Very limited", "low"], lowstock: ["Very limited", "low"],
    incoming: ["Incoming", "info"], arriving: ["Incoming", "info"], onorder: ["On order", "info"], pipeline: ["Incoming", "info"],
    orderbasis: ["Order basis", "order"], basis: ["Order basis", "order"],
    soldout: ["Sold out", "out"], outofstock: ["Out of stock", "out"], nostock: ["Out of stock", "out"],
  };
  function availability(p) {
    const raw = p.availability || p.status;
    if (!raw) return null;
    const hit = AVAIL[String(raw).toLowerCase().replace(/[^a-z]/g, "")];
    return hit ? { label: hit[0], level: hit[1] } : { label: String(raw), level: "neutral" };
  }
  const AVAIL_NOTE = "Availability is indicative only. Please check with your account manager for actual stock before confirming an order.";
  function stockHTML(p) {
    const a = availability(p);
    return a ? `<span class="stock lvl-${a.level}" title="${esc(AVAIL_NOTE)}"><i></i>${esc(a.label)}</span>` : "";
  }

  // ---------- What changed in recent updates (data/changes.json, written by tools/build_data.py) ----------
  const CHG_LABEL = { new: "New models", price: "Price changes", status: "Stock status changes" };
  const CHG_FIELD = { srp: "SRP", dp: "DP", sale: "Sale price", promoSrp: "Promo SRP", promoDp: "Promo DP" };
  const chgKey = (p) => String(p.partNo || p.model || p.id).toUpperCase();
  const dsOf = (p) => (String(p.id).startsWith("ltb-") ? "ltb" : "main");
  function chgOf(p) {
    const c = state.changes[dsOf(p)];
    return (c && c.byKey[chgKey(p)]) || [];
  }
  function chgKinds(p) { return Array.from(new Set(chgOf(p).map((e) => e.kind))); }
  // the price change sales care about most: sale price (LTB), then SRP, then DP
  function headlinePrice(ev) {
    for (const f of ["sale", "srp", "dp"]) {
      const e = ev.filter((x) => x.kind === "price" && x.field === f && typeof x.from === "number" && typeof x.to === "number").pop();
      if (e) return e;
    }
    return null;
  }
  const statusLabel = (v) => { const a = availability({ status: v }); return a ? a.label : String(v); };
  function chgBadges(p, inline) {
    const ev = chgOf(p);
    if (!ev.length) return "";
    const out = [];
    const isNew = ev.some((e) => e.kind === "new");
    if (isNew) out.push(`<span class="chg-badge chg-new" title="Added to the pricelist on ${esc(fmtDate(ev.find((e) => e.kind === "new").date))}">New</span>`);
    const pe = headlinePrice(ev);
    if (pe) {
      const d = pe.to - pe.from;
      out.push(`<span class="chg-badge ${d < 0 ? "chg-down" : "chg-up"}" title="${esc(CHG_FIELD[pe.field] || pe.field)} was ${esc(fmtPrice(pe.from))} until ${esc(fmtDate(pe.date))}">${d < 0 ? "Price drop" : "Price up"} ${d < 0 ? "↓" : "↑"} ${esc(fmtPrice(Math.abs(d)))}</span>`);
    }
    const se = ev.filter((e) => e.kind === "status").pop();
    if (se && !isNew) {
      const a = availability({ status: se.to });
      out.push(`<span class="chg-badge chg-status lvl-${a ? a.level : "neutral"}" title="Was ${esc(statusLabel(se.from))} until ${esc(fmtDate(se.date))}">Now ${esc(statusLabel(se.to).toLowerCase())}</span>`);
    }
    return out.length ? `<span class="chg-badges${inline ? " inline" : ""}">${out.join("")}</span>` : "";
  }
  function chgText(e) {
    if (e.kind === "new") return "Added to the pricelist";
    if (e.kind === "price") {
      const lbl = CHG_FIELD[e.field] || e.label || e.field;
      if (typeof e.from !== "number") return `${lbl} added: ${fmtPrice(e.to)}`;
      if (typeof e.to !== "number") return `${lbl} removed (was ${fmtPrice(e.from)})`;
      const d = e.to - e.from;
      return `${lbl} ${fmtPrice(e.from)} → ${fmtPrice(e.to)} (${d < 0 ? "down" : "up"} ${fmtPrice(Math.abs(d))})`;
    }
    if (e.kind === "status") return `${e.field === "availability" ? "Availability" : "Status"}: ${statusLabel(e.from)} → ${statusLabel(e.to)}`;
    return "";
  }
  function chgRows(p) {
    const ev = chgOf(p);
    if (!ev.length) return [];
    return [["Recent changes", "x", `<ul class="chg-list">${ev.slice().reverse().map((e) => `<li><time>${esc(fmtDate(e.date))}</time>${esc(chgText(e))}</li>`).join("")}</ul>`]];
  }

  // ---------- Copy a short product summary to share with sales / staff ----------
  function shareText(p) {
    const L = [p.model];
    if (p.partNo) L.push("Part no.: " + p.partNo);
    const specs = [p.cpu, p.ram, p.storage, p.displayShort || p.display, p.graphics, p.color].filter(Boolean);
    if (specs.length) L.push("Specs: " + specs.join(" | "));
    if (p.sale != null) {
      L.push("LAST TIME TO BUY - Sale price: " + fmtPrice(p.sale));
      if (p.dp != null) L.push("Regular DP: " + fmtPrice(p.dp));
      if (p.srp != null) L.push("SRP: " + fmtPrice(p.srp));
    } else {
      if (hasPromoSrp(p)) L.push("PROMO SRP: " + fmtPrice(p.promoSrp) + " (regular SRP " + fmtPrice(p.srp) + ", save " + fmtPrice(p.srp - p.promoSrp) + ")");
      else if (p.srp != null) L.push("SRP: " + fmtPrice(p.srp));
      if (p.dp != null) L.push("DP: " + fmtPrice(p.dp));
      if (tiersOf(p).length) L.push("Promo DP by dealer group: " + tiersOf(p).map((t) => { const g = groupOf(t.group); return `${g.label}${g.everyoneElse ? " (all other dealers)" : ""} ${fmtPrice(t.dp)}`; }).join(" | "));
      else if (hasPromoDp(p)) L.push("Promo DP: " + fmtPrice(p.promoDp) + " (save " + fmtPrice(p.dp - p.promoDp) + ")");
      if (p.note) L.push("Note: " + p.note);
    }
    const a = availability(p);
    if (a) L.push("Availability: " + a.label + " (subject to confirmation with account manager)");
    chgOf(p).forEach((e) => { if (e.kind !== "status") L.push("Update " + fmtDate(e.date) + ": " + chgText(e)); });
    if (hasFreebie(p)) L.push("Freebie: " + (state.freebie.shortName || state.freebie.name));
    const r = state.rewards[skuKey(p.sku)];
    if (r) L.push("Promo: " + fmtPrice(r.amount) + " " + r.label + " - " + r.title + " (" + r.period + ")");
    return L.join("\n");
  }
  function copyBtnHTML(p, cls) {
    return `<button type="button" class="btn btn-outline copy-spec${cls ? " " + cls : ""}" data-copyspec="${esc(p.id)}" title="Copy model, specs, SRP and DP to paste in a chat or email" aria-label="Copy details of ${esc(p.model)}">${ICONS.copy}<span>Copy</span></button>`;
  }
  function viewAndCopy(p) {
    return `<div class="card-actions"><button type="button" class="btn btn-outline" data-open="${esc(p.id)}">View Details</button>${copyBtnHTML(p)}</div>`;
  }
  function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    return legacyCopy(text);
  }
  function legacyCopy(text) {
    return new Promise((res, rej) => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? res() : rej(); } catch (e) { rej(e); } finally { ta.remove(); }
    });
  }
  let toastTimer = null;
  function toast(msg) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }
  function findProduct(id) {
    for (const m of ["main", "ltb"]) { const ds = state.ds[m]; const p = ds && ds.products.find((x) => x.id === id); if (p) return p; }
    return null;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copyspec]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const p = findProduct(b.dataset.copyspec);
    if (!p) return;
    copyToClipboard(shareText(p)).then(() => {
      toast("Copied - paste it in a chat or email");
      b.classList.add("done"); const sp = b.querySelector("span"); const old = sp.textContent; sp.textContent = "Copied";
      setTimeout(() => { b.classList.remove("done"); sp.textContent = old; }, 1600);
    }, () => toast("Couldn't copy - please select the text manually"));
  }, true);

  function salePriceHTML(p, big) {
    const save = p.dp != null && p.sale != null && p.dp > p.sale ? p.dp - p.sale : null;
    return `<div class="sale-box${big ? " big" : ""}">
        <span class="lbl">SALE PRICE</span>
        <span class="val">${fmtPrice(p.sale)}</span>
      </div>
      <div class="was">
        ${p.dp != null ? `<span>Regular DP <s>${fmtPrice(p.dp)}</s></span>` : ""}
        ${p.srp != null ? `<span>SRP ${fmtPrice(p.srp)}</span>` : ""}
        ${save ? `<span class="save">Save ${fmtPrice(save)} vs DP</span>` : ""}
      </div>`;
  }

  function ltbCardHTML(p) {
    const imgs = (p.images || []).length;
    return `<article class="card ltb-card" data-id="${esc(p.id)}">
      <button type="button" class="card-media" data-open="${esc(p.id)}" aria-label="View details for ${esc(p.model)}">
        ${heroImg(p, "", "(max-width: 720px) 50vw, 300px")}
        <span class="ltb-badge">${ICONS.clock}Last time to buy</span>
        ${rewardBadge(p)}
        ${promoBadge(p)}
        ${imgs > 1 ? `<span class="img-count">${ICONS.photos}${imgs}</span>` : ""}
        ${chgBadges(p)}
      </button>
      <div class="card-body">
        <span class="type-tag">${esc(typeLabel(p))}</span>
        <h3 class="card-title">${skuTitle(p)}</h3>
        ${idsHTML(p)}
        <div class="sale-wrap">${salePriceHTML(p)}</div>
        <ul class="spec-list">${keySpecs(p).map((s) => `<li title="${esc(s.label)}">${ICONS[s.k]}<span>${esc(s.v)}</span></li>`).join("")}</ul>
        ${stockHTML(p)}
        ${freebieHTML(p)}
        ${addonHTML(p)}
        ${wolfChips(p)}
        <div class="card-foot">${viewAndCopy(p)}</div>
      </div>
    </article>`;
  }

  function ltbRowHTML(p) {
    return `<article class="row ltb-row" data-id="${esc(p.id)}">
      <button type="button" class="row-media" data-open="${esc(p.id)}" aria-label="View details for ${esc(p.model)}">${heroImg(p, "", "112px")}</button>
      <div class="row-main">
        <span class="ltb-badge inline">${ICONS.clock}Last time to buy</span>${chgBadges(p, true)}
        <h3 class="card-title">${skuTitle(p)}</h3>
        ${idsHTML(p)}
        <span class="row-meta">${esc(typeLabel(p))}${availability(p) ? " · " : ""}${stockHTML(p)}</span>
      </div>
      <div class="row-specs">${keySpecs(p).map((s) => `<span title="${esc(s.label + ": " + s.v)}"><b>${esc(s.label)}</b>${esc(s.v)}</span>`).join("")}</div>
      <div class="row-side ltb-side">
        ${salePriceHTML(p)}
        ${viewAndCopy(p)}
      </div>
    </article>`;
  }

  function cardHTML(p) {
    if (state.mode === "ltb") return ltbCardHTML(p);
    const imgs = (p.images || []).length;
    return `<article class="card" data-id="${esc(p.id)}">
      <button type="button" class="card-media" data-open="${esc(p.id)}" aria-label="View details for ${esc(p.model)}">
        ${heroImg(p, "", "(max-width: 720px) 50vw, 300px")}
        ${rewardBadge(p)}
        ${promoBadge(p)}
        ${imgs > 1 ? `<span class="img-count">${ICONS.photos}${imgs}</span>` : ""}
        ${chgBadges(p)}
      </button>
      <div class="card-body">
        <span class="type-tag">${esc(typeLabel(p))}</span>
        <h3 class="card-title">${skuTitle(p)}</h3>
        ${idsHTML(p)}
        <ul class="spec-list">${keySpecs(p).map((s) => `<li title="${esc(s.label)}">${ICONS[s.k]}<span>${esc(s.v)}</span></li>`).join("")}</ul>
        ${stockHTML(p)}
        ${freebieHTML(p)}
        ${addonHTML(p)}
        ${wolfChips(p)}
        <div class="card-foot">
          ${noteHTML(p)}
          ${tierStripHTML(p)}
          <div class="prices">${priceHTML(p)}</div>
          ${viewAndCopy(p)}
        </div>
      </div>
    </article>`;
  }

  function rowHTML(p) {
    if (state.mode === "ltb") return ltbRowHTML(p);
    const rw = rewardBadge(p);
    return `<article class="row" data-id="${esc(p.id)}">
      <button type="button" class="row-media" data-open="${esc(p.id)}" aria-label="View details for ${esc(p.model)}">${heroImg(p, "", "112px")}</button>
      <div class="row-main">
        <span class="type-tag">${esc(typeLabel(p))}</span>
        <h3 class="card-title">${skuTitle(p)}</h3>
        ${idsHTML(p)}
        <div class="row-extras">${chgBadges(p, true)}${p.sale == null ? stockHTML(p) : ""}${promoBadge(p, true)}${rw}${freebieHTML(p)}${addonHTML(p, "inline")}</div>
        ${noteHTML(p, "inline")}
      </div>
      <div class="row-specs">${keySpecs(p).map((s) => `<span title="${esc(s.label + ": " + s.v)}"><b>${esc(s.label)}</b>${esc(s.v)}</span>`).join("")}</div>
      <div class="row-side">
        <div class="prices">${priceHTML(p)}</div>${tierStripHTML(p)}
        ${viewAndCopy(p)}
      </div>
    </article>`;
  }

  function renderProducts() {
    const list = sorted(state.products.filter((p) => passes(p)));
    state.lastList = list;
    const box = $("#products");
    box.className = "products " + state.view;
    box.innerHTML = list.slice(0, PAGE_SIZE_ALL).map(state.view === "list" ? rowHTML : cardHTML).join("");
    $("#emptyState").hidden = list.length !== 0;
    box.hidden = list.length === 0;
    const total = state.products.length;
    $("#resultCount").innerHTML = list.length === total
      ? `<strong>${list.length}</strong> product${list.length === 1 ? "" : "s"}`
      : `<strong>${list.length}</strong> of ${total} products match`;
    $("#filtersApply").textContent = `Show ${list.length} result${list.length === 1 ? "" : "s"}`;
  }

  function renderHeader() {
    const one = state.fTypes.size === 1 ? state.typeMap[Array.from(state.fTypes)[0]] : null;
    $("#priceLegend").textContent = state.mode === "ltb" ? "(Sale price)" : "(SRP)";
    $("#sort").options[1].textContent = state.mode === "ltb" ? "Sale price: Low to high" : "SRP: Low to high";
    $("#sort").options[2].textContent = state.mode === "ltb" ? "Sale price: High to low" : "SRP: High to low";
    $("#ltbNotice").hidden = state.mode !== "ltb";
    if (state.mode === "ltb") {
      $("#catEyebrow").textContent = "Last time to buy";
      $("#catTitle").textContent = "Last-time-buy models";
      $("#catDesc").textContent = "Secure your stock while available. These models are on their final purchase cycle — once current stocks are sold, they will no longer be offered.";
    } else if (one) {
      $("#catEyebrow").textContent = "HP Notebooks · " + one.code;
      $("#catTitle").textContent = one.label;
      $("#catDesc").textContent = one.description;
    } else if (state.fTypes.size > 1) {
      $("#catEyebrow").textContent = "HP Notebooks";
      $("#catTitle").textContent = Array.from(state.fTypes).map((c) => (state.typeMap[c] || {}).label || c).join(" + ");
      $("#catDesc").textContent = "Showing products from the selected types.";
    } else {
      $("#catEyebrow").textContent = "HP Notebooks";
      $("#catTitle").textContent = "All Products";
      $("#catDesc").textContent = "Browse every model on the current pricelist. Search, filter and compare SRP and DP at a glance.";
    }
    // nav active state
    const route = currentRoute();
    $$(".nav-link").forEach((a) => {
      const k = a.dataset.nav;
      let on = false;
      if (["sites", "promos", "ltb", "finder", "allocation"].includes(route.view)) on = k === route.view;
      else if (k === "all") on = state.fTypes.size === 0;
      else if (!["sites", "promos", "ltb", "finder", "allocation"].includes(k)) on = state.fTypes.size === 1 && state.fTypes.has(k);
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    const hf = $(".header-finder");
    if (hf) { hf.classList.toggle("active", route.view === "finder"); if (route.view === "finder") hf.setAttribute("aria-current", "page"); else hf.removeAttribute("aria-current"); }
  }

  function render() {
    renderFilters();
    renderChips();
    renderProducts();
    renderHeader();
  }

  function renderNav() {
    const counts = {};
    const main = state.ds.main;
    main.products.forEach((p) => { counts[p.type] = (counts[p.type] || 0) + 1; });
    const ltbN = state.ds.ltb ? state.ds.ltb.products.length : 0;
    $("#navLtbCount").textContent = ltbN || "";
    $("#navPromoCount").textContent = state.promos.length || "";
    if ($("#navAllocCount")) $("#navAllocCount").textContent = state.alloc ? state.alloc.rows.length : "";
    $("#navList").innerHTML =
      `<li><a class="nav-link" href="#/" data-nav="all">All Products <span class="count">${main.products.length}</span></a></li>` +
      main.types.map((t) => `<li><a class="nav-link" href="#/type/${encodeURIComponent(t.code)}" data-nav="${esc(t.code)}">${esc(t.label)} <span class="count">${counts[t.code] || 0}</span></a></li>`).join("");
  }

  function renderSites() {
    $("#sitesGrid").innerHTML = state.sites.map((s) => {
      let host = "";
      try { host = new URL(s.url).host; } catch (e) { host = s.url; }
      return `<article class="site-card">
        <span class="site-icon">${ICONS[s.icon] || ICONS.link}</span>
        <img class="site-hp" src="assets/logos/hp-logo.png" alt="" width="26" height="26" aria-hidden="true">
        <h2>${esc(s.name)}</h2>
        <p>${esc(s.description)}</p>
        <span class="site-url">${esc(host)}</span>
        <a class="btn btn-primary" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open Site ${ICONS.external}<span class="visually-hidden"> (opens in a new tab)</span></a>
      </article>`;
    }).join("");
  }

  // ---------- Promos ----------
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function parseDate(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; }
  function fmtRange(a, b) {
    const s = parseDate(a), e = parseDate(b);
    if (!s || !e) return [a, b].filter(Boolean).join(" – ");
    if (s.y === e.y && s.m === e.m) return `${MONTHS[s.m]} ${s.d}–${e.d}, ${s.y}`;
    if (s.y === e.y) return `${MONTHS[s.m]} ${s.d} – ${MONTHS[e.m]} ${e.d}, ${s.y}`;
    return `${MONTHS[s.m]} ${s.d}, ${s.y} – ${MONTHS[e.m]} ${e.d}, ${e.y}`;
  }
  function fmtDate(a) { const s = parseDate(a); return s ? `${MONTHS[s.m]} ${s.d}, ${s.y}` : a; }
  function todayISO() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  function productLink(p, mode) {
    return (mode === "ltb" ? "#/ltb/product/" : "#/product/") + encodeURIComponent(p.id);
  }

  // ---------- Program allocation (data/allocation.json v2, built by tools/build_program_allocation.py) ----------
  // Each model has program qty per dealer group (A/B/C); split into areas, or open to all areas; minus placements.
  const ALLOC_KEY = "hppl-alloc-area", ALLOC_GKEY = "hppl-alloc-group";
  const isoDate = (iso, long) => { const t = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return t ? new Date(+t[1], +t[2] - 1, +t[3]).toLocaleDateString("en-PH", { year: "numeric", month: long ? "long" : "short", day: "numeric" }) : ""; };
  const allocEnded = () => !!(state.alloc && state.alloc.validUntil && todayISO() > state.alloc.validUntil);
  const allocRow = (p) => (state.alloc && p ? state.alloc.rows.find((r) => r.id === p.id || (p.partNo && r.pn === String(p.partNo).toUpperCase())) : null);
  const fmtQty = (n) => (n == null ? "—" : Number(n).toLocaleString("en-PH"));
  function allocArea() { let a = ""; try { a = localStorage.getItem(ALLOC_KEY) || ""; } catch (e) {} return state.alloc && state.alloc.areas.includes(a) ? a : ""; }
  function allocGroup() { let g = ""; try { g = localStorage.getItem(ALLOC_GKEY) || ""; } catch (e) {} return state.alloc && (state.alloc.groups || []).includes(g) ? g : ""; }
  const allocDealerGroups = () => state.allocGroups || [];
  function allocValidText() {
    const A = state.alloc;
    if (!A.validUntil) return `As of ${isoDate(A.asOf, true)}.`;
    const re = A.reallocation ? ` Reallocation on ${isoDate(A.reallocation, true).replace(/, \d{4}$/, "")}.` : "";
    if (allocEnded()) return `Allocation ended ${isoDate(A.validUntil, true)}.${re}`;
    const f = isoDate(A.validFrom || A.asOf, true), u = isoDate(A.validUntil, true);
    return `Valid ${f.replace(/, \d{4}$/, "")} to ${u} only.${re}`;
  }
  function allocNoteHTML() {
    return `<div class="alloc-valid${allocEnded() ? " ended" : ""}" role="note">${ICONS.clock}<span><b>${esc(allocValidText())}</b></span></div>`;
  }
  const groupLabel = (g) => { const x = allocDealerGroups().find((d) => d.code === g); return x ? (x.everyoneElse ? "All other dealers" : `${x.dealers.length} named dealers`) : ""; };
  function allocDetailHTML(p) {
    const r = allocRow(p);
    if (!r) return "";
    const A = state.alloc, mine = allocArea();
    return `<section class="alloc-detail" aria-labelledby="allocH">
      <h3 class="detail-h" id="allocH">Program allocation</h3>
      <div class="alloc-dgroups">${r.groups.map((v) => `<div class="adg"><div class="adg-h"><span class="chip-g g${esc(v.g)}">Group ${esc(v.g)}</span><b>${fmtQty(v.left)}</b> left${v.placed ? ` of ${fmtQty(v.qty)}` : ""}${v.over ? ` <em class="alloc-over-i">${fmtQty(v.over)} over</em>` : ""}</div>
        ${v.open ? `<p class="alloc-open-line"><span class="alloc-open">Open to all areas</span> Any area can sell up to ${fmtQty(v.left)}.</p>`
          : `<ul class="alloc-mini">${A.areas.map((a, i) => `<li class="${a === mine ? "mine" : ""}"><span>${esc(a)}</span><b>${fmtQty(v.areas[i])}</b></li>`).join("")}</ul>`}</div>`).join("")}</div>
      ${allocNoteHTML()}
      <a class="alloc-link" href="#/allocation">See all allocations</a>
    </section>`;
  }
  function areaBtns(mine, label) {
    const A = state.alloc;
    return `<div class="alloc-area" role="group" aria-label="${esc(label)}"><span class="alloc-area-l">${esc(label)}</span>
      <button type="button" class="aa-btn" data-area="" aria-pressed="${!mine}">All areas</button>
      ${A.areas.map((a) => `<button type="button" class="aa-btn" data-area="${esc(a)}" aria-pressed="${a === mine}">${esc(a)}</button>`).join("")}</div>`;
  }
  function groupBtns(gsel) {
    const A = state.alloc;
    return `<div class="alloc-area" role="group" aria-label="Dealer group"><span class="alloc-area-l">Group</span>
      <button type="button" class="ag-btn" data-g="" aria-pressed="${!gsel}">All groups</button>
      ${(A.groups || []).map((g) => `<button type="button" class="ag-btn" data-g="${esc(g)}" aria-pressed="${g === gsel}" title="${esc(groupLabel(g))}">Group ${esc(g)}</button>`).join("")}</div>`;
  }
  function dealerFinderHTML() {
    if (!allocDealerGroups().length) return "";
    return `<details class="alloc-finder"><summary>Which group is my dealer?</summary>
      <div class="alloc-finder-b"><input type="search" id="allocDealer" placeholder="Type the dealer's name…" autocomplete="off"><p id="allocDealerRes" aria-live="polite"></p>
      <ul class="adg-list">${allocDealerGroups().map((g) => `<li><b>Group ${esc(g.code)}</b> · ${g.everyoneElse ? "every dealer not listed in the other groups" : g.dealers.map(esc).join(" · ")}</li>`).join("")}</ul></div></details>`;
  }
  function renderAlloc() {
    const box = $("#allocBody");
    if (!box) return;
    const A = state.alloc;
    if (!A) { box.innerHTML = `<p class="muted">No allocation published right now.</p>`; return; }
    const sub = currentRoute().sub || "";
    box.dataset.sub = sub;
    const P = (A.placements && A.placements.entries) || [];
    const subTabs = `<nav class="alloc-sub" aria-label="Allocation pages">
        <a href="#/allocation" class="${sub ? "" : "on"}"${sub ? "" : ' aria-current="page"'}>Allocation</a>
        <a href="#/allocation/placements" class="${sub ? "on" : ""}"${sub ? ' aria-current="page"' : ""}>Placements${P.length ? ` <span>${fmtQty(A.placements.units)}</span>` : ""}</a>
      </nav>`;
    $("#allocTitle").textContent = sub ? "Placements" : "Program allocation";
    const ad = $("#allocView .category-desc"); if (ad) ad.hidden = true;
    if (sub) { box.innerHTML = subTabs + placementsHTML(A, P); return; }
    const mine = allocArea(), gsel = allocGroup();
    const q = (box.dataset.q || "").toUpperCase();
    const rows = A.rows.filter((r) => !q || (r.model + " " + r.pn + " " + r.type).toUpperCase().includes(q));
    const tg = { qty: 0, left: 0 }; A.rows.forEach((r) => r.groups.forEach((v) => { if (!gsel || v.g === gsel) { tg.qty += v.qty; tg.left += v.left; } }));
    const name = (r) => (r.id ? `<a href="#/allocation/product/${encodeURIComponent(r.id)}">${esc(r.model)}</a>` : esc(r.model));
    const prodOf = (r) => (r.id && findProduct(r.id)) || null;
    const psrp = (r) => { const p = prodOf(r); return p ? (hasPromoSrp(p) ? `<b class="a-psrp">${fmtPrice(p.promoSrp)}</b><small><s>${fmtPrice(p.srp)}</s></small>` : fmtPrice(p.srp)) : "—"; };
    const pdp = (r, g) => { const p = prodOf(r); if (!p) return "—"; const t = (tiersOf(p) || []).find((x) => x.group === g); return t && t.dp < p.dp - 0.5 ? `<b class="a-pdp">${fmtPrice(t.dp)}</b><small><s>${fmtPrice(p.dp)}</s></small>` : fmtPrice(p.dp); };
    const body = rows.map((r) => {
      const gs = r.groups.filter((v) => !gsel || v.g === gsel);
      return gs.map((v, i) => `<tr class="${i === 0 ? "first" : "cont"}${v.open ? " is-open" : ""}"><th scope="row"><span class="mname">${name(r)}<small>${esc(r.pn)}</small></span></th>
        <td class="grp" data-l="Group"><span class="chip-g g${esc(v.g)}">Group ${esc(v.g)}</span></td>
        <td class="aprice psrp-c" data-l="Promo SRP"><span class="psv">${psrp(r)}</span></td>
        <td class="aprice" data-l="Promo DP">${pdp(r, v.g)}</td>
        <td class="tot" data-l="Program qty">${fmtQty(v.qty)}</td>
        <td class="tot" data-l="Placed">${v.placed ? fmtQty(v.placed) : "—"}</td>
        <td class="left" data-l="Left"><b>${fmtQty(v.left)}</b>${v.over ? `<small class="alloc-over">${fmtQty(v.over)} over</small>` : ""}</td>
        ${v.open ? `<td class="open-cell" colspan="${A.areas.length}" data-l="Per area">Open to all areas · up to ${fmtQty(v.left)}</td>`
          : A.areas.map((a, j) => `<td class="${a === mine ? "mine" : ""}${mine && a !== mine ? " other" : ""}${v.areas[j] ? "" : " zero"}" data-l="${esc(a)}">${fmtQty(v.areas[j])}</td>`).join("")}</tr>`).join("");
    }).join("");
    box.innerHTML = `${subTabs}${allocNoteHTML(false)}
      <ul class="pl-areas ag-tiles">${(A.groups || []).map((g) => { let qq = 0, ll = 0; A.rows.forEach((r) => r.groups.forEach((v) => { if (v.g === g) { qq += v.qty; ll += v.left; } })); return `<li class="${g === gsel ? "mine" : ""}"><span>Group ${esc(g)}</span><b>${fmtQty(ll)}</b><small>${ll !== qq ? `left of ${fmtQty(qq)} · ` : "left · "}${esc(groupLabel(g))}</small></li>`; }).join("")}</ul>
      ${dealerFinderHTML()}
      <div class="alloc-tools">
        <div class="alloc-filters">${groupBtns(gsel)}${areaBtns(mine, "My area")}</div>
        <div class="alloc-right">
        <button type="button" class="btn-dl-alloc" id="allocDl"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg><span>Download Excel</span></button>
        <label class="alloc-search"><span class="sr-only">Search models</span><input type="search" id="allocFind" placeholder="Search model or part number…" value="${esc(box.dataset.q || "")}" autocomplete="off"></label>
        </div>
      </div>
      <p class="alloc-dl-status" id="allocDlStatus" aria-live="polite"></p>
      <div class="alloc-scroll"><table class="alloc-table alloc-v2${mine ? " has-mine" : ""}${gsel ? " one-group" : ""}">
        <thead><tr><th>Model</th><th>Group</th><th>Promo SRP</th><th>Promo DP</th><th>Program qty</th><th>Placed</th><th>Left</th>${A.areas.map((a) => `<th class="${a === mine ? "mine" : ""}">${esc(a)}</th>`).join("")}</tr></thead>
        <tbody>${body || `<tr><td colspan="${A.areas.length + 7}" class="muted">No model matches “${esc(box.dataset.q)}”.</td></tr>`}</tbody></table></div>
`;
  }
  // who placed what, from which group and area (placements.entries)
  function placementsHTML(A, P) {
    if (!P.length) return `${allocNoteHTML()}<p class="alloc-empty">No placements logged ${esc(A.placements.label || "")} yet.</p>`;
    const mine = allocArea();
    const list = mine ? P.filter((e) => e.area === mine) : P;
    const sum = (arr) => arr.reduce((n, e) => n + e.qty, 0);
    const byArea = A.areas.map((a) => { const e = P.filter((x) => x.area === a); return { a, units: sum(e), reps: new Set(e.map((x) => x.rep)).size }; });
    const reps = {};
    list.forEach((e) => { const k = e.rep + "|" + e.area; (reps[k] = reps[k] || { rep: e.rep, area: e.area, dept: e.dept, units: 0, cust: new Set(), models: new Set() }); reps[k].units += e.qty; reps[k].cust.add(e.customer); reps[k].models.add(e.model); });
    const repRows = Object.values(reps).sort((x, y) => y.units - x.units);
    const model = (e) => e.id ? `<a href="#/allocation/placements/product/${encodeURIComponent(e.id)}">${esc(e.model)}</a>` : esc(e.model);
    const gchip = (e) => `<span class="chip-g g${esc(e.group)}">Group ${esc(e.group)}</span>${e.dealerGroup && e.dealerGroup !== e.group ? `<small>Group ${esc(e.dealerGroup)} dealer · model only in Group ${esc(e.group)}</small>` : ""}`;
    const sideTable = (rowsX, title, lead, extra) => rowsX.length ? `<h3 class="pl-h">${title}</h3>
      <div class="alloc-scroll"><table class="alloc-table pl-table pl-early">
        <thead><tr><th>Model</th><th class="num">Qty</th><th>Sales rep</th><th>Area</th><th>Customer</th><th>Billed</th><th>${extra}</th></tr></thead>
        <tbody>${rowsX.map((e) => `<tr><th scope="row">${model(e)}<small>${esc(e.pn)}</small></th><td class="num" data-l="Qty">${fmtQty(e.qty)}</td><td data-l="Sales rep">${esc(e.rep || "—")}</td><td data-l="Area"><span class="pl-area">${esc(e.area || e.dept)}</span></td><td data-l="Customer">${esc(e.customer)}</td><td data-l="Billed">${esc(isoDate(e.date))}</td><td data-l="${extra}">${esc(extra === "Why" ? e.why : e.src)}</td></tr>`).join("")}</tbody>
      </table></div>` : "";
    const EA = (A.placements.earlier || []).filter((e) => !mine || e.area === mine);
    const IG = (A.placements.ignored || []).filter((e) => !mine || e.area === mine);
    const OV = A.placements.over || [];
    const overHTML = OV.length ? `<div class="alloc-overbox" role="alert"><b>Placed more than the group's program qty</b><ul>${OV.map((o) => `<li><span>${esc(o.model)}</span> · Group ${esc(o.group)}: program ${fmtQty(o.qty)}, placed ${fmtQty(o.placed)} <em>${fmtQty(o.over)} over</em></li>`).join("")}</ul></div>` : "";
    return `${allocNoteHTML()}${overHTML}
      <ul class="pl-areas">${byArea.map((x) => `<li class="${x.units ? "" : "zero"}${x.a === mine ? " mine" : ""}"><span>${esc(x.a)}</span><b>${fmtQty(x.units)}</b><small>${x.units ? `${x.reps} ${x.reps === 1 ? "sales rep" : "sales reps"}` : "No placements"}</small></li>`).join("")}</ul>
      <div class="alloc-tools">${areaBtns(mine, "Area")}</div>
      ${list.length ? `
      <h3 class="pl-h">By sales rep</h3>
      <div class="alloc-scroll"><table class="alloc-table pl-table">
        <thead><tr><th>Sales rep</th><th>Area</th><th class="num">Units</th><th>Customers</th><th>Models</th></tr></thead>
        <tbody>${repRows.map((r) => `<tr><th scope="row">${esc(r.rep || "—")}</th><td data-l="Area"><span class="pl-area">${esc(r.area)}</span><small>${esc(r.dept)}</small></td><td class="num" data-l="Units">${fmtQty(r.units)}</td><td data-l="Customers">${Array.from(r.cust).map(esc).join("<br>")}</td><td data-l="Models">${r.models.size}</td></tr>`).join("")}</tbody>
      </table></div>
      <h3 class="pl-h">Every placement</h3>
      <div class="alloc-scroll"><table class="alloc-table pl-table">
        <thead><tr><th>Model</th><th class="num">Qty</th><th>Group</th><th>Sales rep</th><th>Area</th><th>Customer</th><th>Billed</th><th>Billing doc</th></tr></thead>
        <tbody>${list.map((e) => `<tr><th scope="row">${model(e)}<small>${esc(e.pn)}</small></th><td class="num" data-l="Qty">${fmtQty(e.qty)}</td><td data-l="Group">${gchip(e)}</td><td data-l="Sales rep">${esc(e.rep || "—")}</td><td data-l="Area"><span class="pl-area">${esc(e.area)}</span></td><td data-l="Customer">${esc(e.customer)}</td><td data-l="Billed">${esc(isoDate(e.date))}</td><td data-l="Billing doc">${esc(e.doc)}</td></tr>`).join("")}</tbody>
      </table></div>` : `<p class="alloc-empty">No placements from ${esc(mine)} in ${esc(A.placements.label)}.</p>`}
      ${sideTable(EA, "Earlier orders · not deducted", `Ordered before the allocation (source document starting with 8) and only billed in ${esc(A.placements.label)}, so they don't count. ${fmtQty(sum(EA))} units.`, "Source doc")}
      ${sideTable(IG, "Not deducted", "Returns, and sales of a model that isn't in the dealer group's program.", "Why")}
`;
  }

  function bindAlloc() {
    const box = $("#allocBody");
    if (!box) return;
    box.addEventListener("click", async (e) => {
      const dl = e.target.closest("#allocDl");
      if (dl) {
        const st = $("#allocDlStatus");
        if (!window.HPPLX || !window.HPPLX.allocExcel) { st.textContent = "The download tool is still loading. Try again in a moment."; return; }
        dl.disabled = true; st.textContent = "Preparing the Excel file…";
        try {
          const A = state.alloc, P = A.placements || {};
          await window.HPPLX.allocExcel(A, { asOf: isoDate(A.asOf, true), text: allocValidText(), ended: allocEnded(), price: (r, g) => { const p = r.id && findProduct(r.id); if (!p) return [null, null]; const t = (tiersOf(p) || []).find((x) => x.group === g); return [hasPromoSrp(p) ? p.promoSrp : p.srp, t && t.dp < p.dp - 0.5 ? t.dp : p.dp]; } });
          st.textContent = "Downloaded. The file has an All areas sheet plus one sheet per area.";
        } catch (x) { st.textContent = "The Excel file could not be made. Check your connection and try again."; }
        dl.disabled = false;
        return;
      }
      const gb = e.target.closest(".ag-btn");
      if (gb) {
        try { if (gb.dataset.g) localStorage.setItem(ALLOC_GKEY, gb.dataset.g); else localStorage.removeItem(ALLOC_GKEY); } catch (x) {}
        renderAlloc();
        const nb = box.querySelector(`.ag-btn[data-g="${CSS.escape(gb.dataset.g)}"]`); if (nb) nb.focus();
        return;
      }
      const b = e.target.closest(".aa-btn");
      if (!b) return;
      try { if (b.dataset.area) localStorage.setItem(ALLOC_KEY, b.dataset.area); else localStorage.removeItem(ALLOC_KEY); } catch (x) {}
      renderAlloc();
      const nb = box.querySelector(`.aa-btn[data-area="${CSS.escape(b.dataset.area)}"]`); if (nb) nb.focus();
    });
    box.addEventListener("input", (e) => {
      if (e.target.id === "allocDealer") {
        const nm = (x) => String(x).toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
        const qd = nm(e.target.value), out = $("#allocDealerRes");
        if (qd.length < 2) { out.innerHTML = ""; return; }
        const hits = [];
        allocDealerGroups().forEach((g) => (g.dealers || []).forEach((d) => { if (nm(d).includes(qd)) hits.push({ d, g }); }));
        const dflt = allocDealerGroups().find((g) => g.everyoneElse);
        out.innerHTML = hits.length ? hits.slice(0, 6).map((h) => `<span class="hit"><b>${esc(h.d)}</b> → Group ${esc(h.g.code)}</span>`).join("")
          : `<span class="hit">Not on the named lists${dflt ? ` → <b>Group ${esc(dflt.code)}</b>` : ""}</span>`;
        return;
      }
      if (e.target.id !== "allocFind") return;
      box.dataset.q = e.target.value.trim();
      const pos = e.target.selectionStart;
      renderAlloc();
      const f = $("#allocFind"); f.focus(); try { f.setSelectionRange(pos, pos); } catch (x) {}
    });
  }

  // Promos page has two tabs: Dealer Promos (#/promos, promo DP / dealer-group tiers / upgrade offers)
  // and End User Promos (#/promos/end-user, consumer programs like GCash, HyperX, Home Credit + the freebie).
  // promos.json entries carry "audience": "end-user" (default) or "dealer".
  const PROMO_TABS = {
    dealer: { title: "Dealer Promos", eyebrow: "For dealers", desc: "Promo dealer prices by dealer group and other dealer offers from the current pricelist." },
    "end-user": { title: "End User Promos", eyebrow: "For your customers", desc: "HP consumer promotions your customers can claim, their validity periods and rewards. Always check the official mechanics before quoting." }
  };
  function promoAudience(pr) { return pr.audience === "dealer" ? "dealer" : "end-user"; }
  function renderPromos() {
    const f = state.freebie;
    const today = todayISO();
    const route = currentRoute();
    const sub = route.view === "promos" ? route.sub : "dealer";
    state.promosReady = true;
    const T = PROMO_TABS[sub];
    $("#promosTitle").textContent = T.title;
    const eb = $("#promosView .eyebrow"); if (eb) eb.textContent = T.eyebrow;
    const cd = $("#promosView .category-desc"); if (cd) cd.textContent = T.desc;
    const cards = state.promos.filter((pr) => promoAudience(pr) === sub).map((pr) => {
      const upcoming = pr.start && pr.start > today;
      // models on our lists that are in the official eligible products table
      const onList = [];
      (pr.eligible || []).forEach((el) => {
        if (!el.sku) return;
        ["main", "ltb"].forEach((m) => {
          const ds = state.ds[m]; if (!ds) return;
          ds.products.filter((p) => skuKey(p.sku) === el.sku).forEach((p) => onList.push({ p, m, reward: el.reward, rewardText: el.rewardText }));
        });
      });
      onList.sort((a, b) => (b.reward || 0) - (a.reward || 0));
      const rw = (o) => (typeof o.reward === "number" ? fmtPrice(o.reward) : esc(o.rewardText || ""));
      const href = pr.url || "";
      return `<article class="promo-card${href ? " clickable" : ""}" ${href ? `data-href="${esc(href)}"` : ""} id="promo-${esc(pr.id)}">
        <div class="promo-media">
          <button type="button" class="promo-zoom" data-flyer="${esc(pr.id)}" aria-label="Enlarge ${esc(pr.name)} promo flyer">
            <img src="${esc(pr.image)}" alt="${esc(pr.imageAlt || pr.name)}" loading="lazy" decoding="async">
          <span class="enlarge-hint">${ICONS.zoom}Enlarge</span></button>
        </div>
        <div class="promo-body">
          <span class="promo-name">${esc(pr.name)}${upcoming ? ' <em class="soon">Starts soon</em>' : ""}</span>
          <h2>${esc(pr.title || pr.name)}</h2>
          <div class="promo-period"><span class="lbl">Promo period</span><span class="val">${esc(fmtRange(pr.start, pr.end))}</span></div>
          <p class="promo-caption">${esc(pr.caption || "")}</p>
          ${(pr.highlights || []).length ? `<ul class="promo-points">${pr.highlights.map((h) => `<li>${ICONS.check}<span>${esc(h)}</span></li>`).join("")}</ul>` : ""}
          ${onList.length ? `<details class="eligible"><summary>${onList.length} eligible model${onList.length === 1 ? "" : "s"} on our lists</summary>
            <ul>${onList.map((o) => `<li><a href="${productLink(o.p, o.m)}"><span>${esc(o.p.model)}${o.m === "ltb" ? ' <em class="mini-ltb">LTB</em>' : ""}</span><b>${rw(o)}</b></a></li>`).join("")}</ul>
          </details>` : (pr.eligible || []).length ? `<p class="eligible-none">None of the participating models are on our current pricelist.</p>` : ""}
          ${(pr.eligible || []).length ? `<details class="eligible eligible-all"><summary>All ${pr.eligible.length} participating models (HP list)</summary>
            <ul>${pr.eligible.map((e) => `<li><span>${esc(e.name)}</span><b>${typeof e.reward === "number" ? fmtPrice(e.reward) : esc(e.rewardText || "")}${e.double ? ' <em class="x2">2X</em>' : ""}</b></li>`).join("")}</ul>
          </details>` : ""}
          <div class="promo-actions">
            ${href ? `<a class="btn btn-primary" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(pr.cta || "View Promo Details")} ${ICONS.external}<span class="visually-hidden"> (opens in a new tab)</span></a>` : ""}
            <button type="button" class="btn btn-outline" data-flyer="${esc(pr.id)}">${ICONS.zoom} View promo flyer</button>
            ${pr.mechanics ? `<button type="button" class="btn btn-outline" data-flyer="${esc(pr.id)}" data-page="mechanics">${ICONS.zoom} Mechanics &amp; claim steps</button>` : ""}
          </div>
          ${pr.permit ? `<p class="promo-fine">${esc(pr.permit)}</p>` : ""}
        </div>
      </article>`;
    }).join("");
    const mainList = state.ds.main ? state.ds.main.products : [];
    const psrp = mainList.filter(hasPromoSrp);
    const tiered = mainList.filter((p) => tiersOf(p).length);
    const codes = Array.from(new Set(tiered.flatMap((p) => tiersOf(p).map((t) => t.group)))).sort();
    const tierPanel = tiered.length ? `<section class="pdp-panel tier-panel" aria-labelledby="tierTitle">
        <div class="pdp-head"><span class="freebie-tag pdp-tag">${ICONS.tag}Promo pricing</span>
          <h2 id="tierTitle">Promo prices on ${tiered.length} models — tiered by dealer group</h2>
          <p>Promo SRP is the same for everyone. The promo dealer price (DP) depends on the dealer's group: find the dealer below, then read that group's column.</p></div>
        <div class="tier-groups">
          <label class="tier-find"><span>Which group is my dealer?</span><input type="search" id="tierFind" placeholder="Type the dealer's name…" autocomplete="off"></label>
          <p class="tier-find-res" id="tierFindRes" aria-live="polite"></p>
          <div class="tg-cards">${codes.map((c) => { const g = groupOf(c); return `<div class="tg-card tg-${esc(c)}"><b>${esc(g.label)}</b><span>${esc(groupWho(g))}</span>
            ${g.everyoneElse ? `<p>Every dealer not listed in the other groups.</p>` : `<details><summary>Show dealers</summary><ul>${g.dealers.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></details>`}</div>`; }).join("")}</div>
        </div>
        <div class="tier-scroll"><table class="tier-all"><thead><tr><th>Model</th><th>SRP</th><th>Promo SRP</th><th>Regular DP</th>${codes.map((c) => `<th class="tg-${esc(c)}">${esc(groupOf(c).label)}<small>${esc(groupOf(c).everyoneElse ? "All other dealers" : "Promo DP")}</small></th>`).join("")}</tr></thead><tbody>
          ${tiered.map((p) => `<tr><th scope="row"><a href="#/product/${encodeURIComponent(p.id)}">${esc(p.model)}</a>${availability(p) ? ` <span class="stock-mini lvl-${esc(availability(p).level)}">${esc(availability(p).label)}</span>` : ""}</th>
            <td data-l="SRP">${hasPromoSrp(p) ? `<s>${fmtPrice(p.srp)}</s>` : fmtPrice(p.srp)}</td><td data-l="Promo SRP">${hasPromoSrp(p) ? `<b class="psrp">${fmtPrice(p.promoSrp)}</b>` : `<span class="muted">—</span>`}</td><td data-l="Regular DP">${fmtPrice(p.dp)}</td>
            ${codes.map((c) => { const t = tiersOf(p).find((x) => x.group === c); return `<td class="tg-${esc(c)}" data-l="${esc(groupOf(c).label)}">${t ? `<b>${fmtPrice(t.dp)}</b>` : "—"}</td>`; }).join("")}</tr>`).join("")}
        </tbody></table></div>
      </section>` : "";
    const psrpPanel = psrp.length && !tiered.length ? `<section class="pdp-panel psrp-panel" aria-labelledby="psrpTitle">
        <div class="pdp-head"><span class="freebie-tag pdp-tag">${ICONS.tag}Promo price</span>
          <h2 id="psrpTitle">Promo SRP on ${psrp.length} model${psrp.length === 1 ? "" : "s"}</h2>
          <p>Limited-time retail prices from the current pricelist, with matching Promo DP. Regular prices shown struck through.</p></div>
        <ul>${psrp.map((p) => `<li><a href="#/product/${encodeURIComponent(p.id)}"><span class="m">${esc(p.model)}${p.note ? `<small>${esc(p.note)}</small>` : ""}</span>
          <span class="nums"><i>SRP</i><s>${fmtPrice(p.srp)}</s><b>${fmtPrice(p.promoSrp)}</b>${hasPromoDp(p) ? `<i>DP</i><s>${fmtPrice(p.dp)}</s><b>${fmtPrice(p.promoDp)}</b>` : ""}</span></a></li>`).join("")}</ul>
      </section>` : "";
    const addonList = mainList.map((p) => ({ p, a: addonFor(p) })).filter((x) => x.a);
    const addonPanel = addonList.length ? `<section class="pdp-panel addon-panel" aria-labelledby="addonTitle">
        <div class="pdp-head"><span class="freebie-tag pdp-tag">${ICONS.upgrade}Upgrade offer</span>
          <h2 id="addonTitle">${addonList.length === 1 ? esc(addonList[0].a.title) : "Upgrade offers"}</h2>
          <p>${addonList.length === 1 ? esc(addonList[0].a.caption || "") : "Paid configuration upgrades available on these models."}</p></div>
        <ul>${addonList.map(({ p, a }) => `<li><a href="#/product/${encodeURIComponent(p.id)}"><span class="m">${esc(p.title || p.model)}<small>${esc(a.from || "")} → ${esc(a.to || "")} · ${esc(p.partNo || p.sku)}</small></span>
          <span class="nums"><i>Upgrade</i><b>+${fmtPrice(a.price)}</b></span></a></li>`).join("")}</ul>
      </section>` : "";
    const pdp = mainList.filter((p) => hasPromoDp(p) && !hasPromoSrp(p) && !tiersOf(p).length);
    const pdpPanel = addonPanel + tierPanel + psrpPanel + (pdp.length ? `<section class="pdp-panel" aria-labelledby="pdpTitle">
        <div class="pdp-head"><span class="freebie-tag pdp-tag">${ICONS.tag}Dealer promo</span>
          <h2 id="pdpTitle">Promo DP on ${pdp.length} model${pdp.length === 1 ? "" : "s"}</h2>
          <p>Special dealer prices from the current pricelist. Regular DP shown struck through.</p></div>
        <ul>${pdp.map((p) => `<li><a href="#/product/${encodeURIComponent(p.id)}"><span class="m">${esc(p.model)}</span>
          <span class="nums"><s>${fmtPrice(p.dp)}</s><b>${fmtPrice(p.promoDp)}</b><em>Save ${fmtPrice(p.dp - p.promoDp)}</em></span></a></li>`).join("")}</ul>
      </section>` : "");
    const nEU = state.promos.filter((pr) => promoAudience(pr) === "end-user").length;
    const nDealer = (addonPanel ? 1 : 0) + (tierPanel || psrpPanel ? 1 : 0) + (pdp.length ? 1 : 0) + state.promos.filter((pr) => promoAudience(pr) === "dealer").length;
    const tabs = `<nav class="alloc-sub promo-sub" aria-label="Promo pages">
        <a href="#/promos" class="${sub === "dealer" ? "on" : ""}"${sub === "dealer" ? ' aria-current="page"' : ""}>Dealer Promos${nDealer ? ` <span>${nDealer}</span>` : ""}</a>
        <a href="#/promos/end-user" class="${sub === "end-user" ? "on" : ""}"${sub === "end-user" ? ' aria-current="page"' : ""}>End User Promos${nEU ? ` <span>${nEU}</span>` : ""}</a>
      </nav>`;
    const grid = $("#promosGrid");
    grid.dataset.sub = sub;
    if (sub === "dealer") {
      grid.innerHTML = tabs + pdpPanel + (cards || "") + (pdpPanel || cards ? "" : '<p class="empty-note">No dealer promos right now.</p>');
      return;
    }
    grid.innerHTML = tabs + (f ? `<aside class="freebie-banner">
        <img src="${esc(f.image)}" alt="${esc(f.name)}" width="160" height="128" loading="lazy">
        <div><span class="freebie-tag">${esc(f.label || "FREE")} with HP laptops</span>
        <h2>${esc(f.name)}${f.sku ? ` <small>${esc(f.sku)}</small>` : ""}</h2>
        <p>${esc(f.caption || "")}</p>
        ${(f.excluded || []).length ? `<details class="eligible excluded"><summary>Not included with ${f.excluded.length} models</summary>
          <ul>${f.excluded.map((x) => `<li><span>${esc(x.name)}</span><b>${esc(x.productNumber)}</b></li>`).join("")}</ul>
        </details>` : ""}</div>
      </aside>` : "") + (cards || '<p class="empty-note">No end user promos right now.</p>');
  }

  // ---------- Details modal + gallery ----------
  let current = null; // { p, idx }
  let lastFocus = null;

  function inclusionsHTML(p) {
    const r = state.rewards[skuKey(p.sku)];
    const f = hasFreebie(p) ? state.freebie : null;
    if (!r && !f) return "";
    return `<div class="inclusions">
      <h3 class="detail-h">Promos &amp; inclusions</h3>
      ${f ? `<div class="incl freebie"><img src="${esc(f.thumb || f.image)}" alt="" width="56" height="45"><div><b>${esc(f.label || "FREE")}: ${esc(f.name)}${f.sku ? ` (${esc(f.sku)})` : ""}</b><span>${esc(f.caption || "")}</span></div></div>` : ""}
      ${r ? `<a class="incl reward" href="#/promos/end-user">${ICONS.gift}<div><b>${fmtPrice(r.amount)} ${esc(r.label)} reward</b><span>${esc(r.title)} · ${esc(r.period)}</span></div></a>` : ""}
    </div>`;
  }

  // RAM / M.2 upgradeability from data/upgrades.json (researched in HP Maintenance and Service Guides)
  function upgradeInfo(p) {
    const u = state.upgrades;
    const g = u && u.skus && u.groups[u.skus[skuKey(p.sku)]];
    return g || null;
  }
  function upgradeRows(p) {
    const g = upgradeInfo(p);
    if (!g) return [];
    const note = (t) => (t ? `<small class="spec-note">${esc(t)}</small>` : "");
    return [
      ["RAM upgradeability", g.ram, `${esc(g.ram)}${note(g.ramNote)}`],
      ["M.2 SSD slots", g.ssd, `${esc(g.ssd)}${note(g.ssdNote)}`],
      ["Upgrade info source", g.title, `<a class="spec-src" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${g.docPN ? "HP Maintenance and Service Guide" : "HP product specifications"}</a>` +
        `<small class="spec-note">${esc(g.title)}${g.docPN ? ` · Doc. ${esc(g.docPN)}` : ""} · ${esc(g.edition)}</small>`],
    ];
  }

  function specRows(p) {
    const rows = [
      ["Model", p.model],
      ["SKU", p.sku],
      ["Part number", p.partNo],
      ["Material number", p.matNo],
      ["Tagging", p.tagging],
      ["Type", p.type ? `${typeLabel(p)}${typeLabel(p).toLowerCase() !== String(p.type).toLowerCase() ? " (" + p.type + ")" : ""}` : null],
      ["Platform", p.platform],
      ["Series / form factor", p.series],
      ["Processor", p.cpu],
      ["Processor brand", p.cpuBrand],
      ["Memory", p.ram],
      ["Storage", p.storage],
      ...upgradeRows(p),
      ["Graphics", p.graphics],
      ["Display", p.display],
      ["Operating system / software", p.os],
      ["Color", p.color],
      ["Camera", p.camera],
      ["Power adapter", p.adapter],
      ["Warranty", p.warranty],
      ["Care Pack / service", p.carePack],
      ["Availability", availability(p) ? availability(p).label + " (indicative - confirm with account manager)" : null],
      ["Promo note", p.note],
      ...chgRows(p),
    ];
    (p.otherSpecs || []).forEach((o) => rows.push(["Other", o]));
    if (p.extra) Object.entries(p.extra).forEach(([k, v]) => rows.push([k, v]));
    return rows.filter((r) => r[1] != null && r[1] !== "");
  }

  function galleryHTML(p, idx) {
    const imgs = p.images || [];
    if (!imgs.length) return `<div class="gallery-main"><img class="ph" src="${PLACEHOLDER}" alt="${esc(p.model)} — image coming soon"></div>`;
    const img = imgs[idx];
    return `<div class="gallery-main" id="gMain">
        <button type="button" class="zoom" id="gZoom" aria-label="Enlarge image: ${esc(img.angle)}">
          <img src="${esc(img.src)}" alt="${esc(p.model)} — ${esc(img.angle)}" width="${img.width}" height="${img.height}">
        </button>
        <span class="angle">${esc(img.angle)} · ${idx + 1}/${imgs.length}</span>
        <span class="enlarge-hint">${ICONS.zoom}Enlarge</span>
        ${imgs.length > 1 ? `<button type="button" class="g-nav g-prev" data-step="-1" aria-label="Previous image">${ICONS.left}</button>
        <button type="button" class="g-nav g-next" data-step="1" aria-label="Next image">${ICONS.right}</button>` : ""}
      </div>
      ${imgs.length > 1 ? `<div class="thumbs" role="list">${imgs.map((im, i) => `<button type="button" class="thumb" role="listitem" data-idx="${i}" aria-label="Show ${esc(im.angle)} image" aria-current="${i === idx}"><img src="${esc(im.thumb)}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : ""}`;
  }

  function openDetail(id, push = true) {
    const p = state.products.find((x) => x.id === id);
    if (!p) return;
    if (!current) lastFocus = document.activeElement;
    current = { p, idx: 0 };
    const rows = specRows(p);
    $("#detailBody").innerHTML = `
      <div class="detail-gallery" id="gallery">${galleryHTML(p, 0)}</div>
      <div class="detail-info">
        <div>
          <span class="type-tag">${esc(typeLabel(p))}</span>
          <h2 id="dmTitle">${p.sku && p.model.endsWith(p.sku) ? esc(p.model.slice(0, -p.sku.length)) + `<span class="nowrap">${esc(p.sku)}</span>` : esc(p.model)}</h2>
          ${p.title && p.title !== p.model ? `<p class="detail-hpname">${esc(p.title)}</p>` : ""}
        </div>
        <div class="detail-sku">SKU <b>${esc(p.sku)}</b>
          ${p.partNo ? `<span class="sep">·</span><span class="nowrap">Part no. <b>${esc(p.partNo)}</b></span>` : ""}
          ${p.matNo ? `<span class="sep">·</span><span class="nowrap">Material no. <b>${esc(p.matNo)}</b></span>` : ""}
          ${copyBtnHTML(p, "copy-detail")}
        </div>
        ${p.sale != null ? `<div class="ltb-detail">
            <span class="ltb-badge inline">${ICONS.clock}Last time to buy</span>
            <p>Last chance to order this model. Once existing stocks are sold, it will no longer be available.</p>
            ${salePriceHTML(p, true)}
            ${stockHTML(p)}
          </div>` : `<div class="price-panel">
          ${p.srp != null ? `<div class="price-box srp${hasPromoSrp(p) ? " was-dp" : ""}"><span class="lbl">SRP <span class="sub">Suggested retail price</span></span><span class="val">${hasPromoSrp(p) ? `<s>${fmtPrice(p.srp)}</s>` : fmtPrice(p.srp)}</span></div>` : ""}
          ${hasPromoSrp(p) ? `<div class="price-box promo-dp promo-srp"><span class="lbl">Promo SRP <span class="sub">Promo retail price · save ${fmtPrice(p.srp - p.promoSrp)}</span></span><span class="val">${fmtPrice(p.promoSrp)}</span></div>` : ""}
          ${p.dp != null ? `<div class="price-box dp${hasPromoDp(p) && !tiersOf(p).length ? " was-dp" : ""}"><span class="lbl">DP <span class="sub">${tiersOf(p).length ? "Regular dealer price" : "Dealer price"}</span></span><span class="val">${hasPromoDp(p) && !tiersOf(p).length ? `<s>${fmtPrice(p.dp)}</s>` : fmtPrice(p.dp)}</span></div>` : ""}
          ${hasPromoDp(p) && !tiersOf(p).length ? `<div class="price-box promo-dp"><span class="lbl">Promo DP <span class="sub">Dealer promo price · save ${fmtPrice(p.dp - p.promoDp)}</span></span><span class="val">${fmtPrice(p.promoDp)}</span></div>` : ""}
        </div>`}
        ${tierTableHTML(p)}
        ${allocDetailHTML(p)}
        ${p.sale == null ? noteHTML(p, "detail") : ""}
        ${addonBox(p)}
        ${p.sale == null && availability(p) ? `<div class="avail-line">${stockHTML(p)}</div>` : ""}
        ${availability(p) ? `<p class="avail-note">${ICONS.clock}${esc(AVAIL_NOTE)}</p>` : ""}
        ${inclusionsHTML(p)}
        ${kvHTML(p)}
        ${wolfHTML(p)}
        <h3 class="detail-h">Specifications</h3>
        <table class="spec-table"><tbody>
          ${rows.map(([k, v, html]) => `<tr><th scope="row">${esc(k)}</th><td>${html || esc(v)}</td></tr>`).join("")}
        </tbody></table>
        ${sheetHTML(p)}
        ${p.specsRaw ? `<details class="raw"><summary>Full specification text (from pricelist)</summary><p>${esc(p.specsRaw)}</p></details>` : ""}
      </div>`;
    const modal = $("#detailModal");
    modal.hidden = false;
    document.body.classList.add("no-scroll");
    $(".modal-panel", modal).scrollTop = 0;
    $(".modal-close", modal).focus({ preventScroll: true });
    if (push) {
      const r = currentRoute();
      const base = r.view === "type" ? "#/type/" + encodeURIComponent(r.type) : r.view === "ltb" ? "#/ltb/" : r.view === "promos" ? "#/promos/" + (r.sub === "end-user" ? "end-user/" : "") : r.view === "allocation" ? "#/allocation/" + (r.sub ? r.sub + "/" : "")
        : r.view === "finder" ? "#/finder/" + (r.params ? r.params + "/" : "") : "#/";
      history.pushState({ product: id }, "", base + (base.endsWith("/") ? "" : "/") + "product/" + encodeURIComponent(id));
    }
  }

  function setImage(idx) {
    if (!current) return;
    const n = (current.p.images || []).length;
    if (!n) return;
    current.idx = (idx + n) % n;
    $("#gallery").innerHTML = galleryHTML(current.p, current.idx);
  }

  function closeDetail(fromHistory) {
    if ($("#detailModal").hidden) return;
    $("#detailModal").hidden = true;
    document.body.classList.remove("no-scroll");
    current = null;
    if (!fromHistory && /\/product\//.test(location.hash)) {
      history.pushState({}, "", location.hash.replace(/\/?product\/[^/]*$/, "") || "#/");
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // lightbox
  let lbPromo = null; // { src, alt, caption } when showing a promo image
  function openLightbox() {
    if (!current || !(current.p.images || []).length) return;
    lbPromo = null;
    updateLightbox();
    $("#lightbox").hidden = false;
    $("#lbClose").focus();
  }
  function openPromoLightbox(pr) {
    lbFocus = document.activeElement;
    lbPromo = { src: pr.image, alt: pr.imageAlt || pr.name, caption: pr.name + (pr.start || pr.end ? " · " + fmtRange(pr.start, pr.end) : "") };
    const lb = $("#lbImg");
    lb.src = lbPromo.src; lb.alt = lbPromo.alt;
    $("#lbCaption").textContent = lbPromo.caption;
    $("#lbPrev").hidden = true; $("#lbNext").hidden = true;
    $("#lightbox").hidden = false;
    $("#lbClose").focus();
  }
  let lbFocus = null;
  function updateLightbox() {
    const img = current.p.images[current.idx];
    const lb = $("#lbImg");
    lb.src = img.src;
    lb.alt = `${current.p.model} — ${img.angle}`;
    $("#lbCaption").textContent = `${img.angle} · ${current.idx + 1} of ${current.p.images.length}`;
    const multi = current.p.images.length > 1;
    $("#lbPrev").hidden = !multi;
    $("#lbNext").hidden = !multi;
  }
  function lbStep(d) { if (lbPromo || !current) return; setImage(current.idx + d); updateLightbox(); }
  function closeLightbox() {
    $("#lightbox").hidden = true;
    if (lbPromo) { lbPromo = null; if (lbFocus && lbFocus.focus) lbFocus.focus(); return; }
    const z = $("#gZoom"); if (z) z.focus();
  }

  // swipe helper
  function swipe(el, onLeft, onRight) {
    let x0 = null, y0 = null;
    el.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    el.addEventListener("touchend", (e) => {
      if (x0 == null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) (dx < 0 ? onLeft : onRight)();
    }, { passive: true });
  }

  // ---------- Welcome banner (home page only) ----------
  const WELCOME_PICKS = ["16-bu0398tu", "14-hg0079tu", "14-hg0080tu"];   // left, centre, right
  const WELCOME_HERO = "bq5b1pt";   // featured model shown as the hero; falls back to the line-up if it leaves the pricelist
  function heroName(p) { return (p.title || p.model).replace(/\s+inch\s+Notebook\s+/i, "″ "); }
  function heroHTML(p) {
    const im = (p.images || []).find((x) => /front left|front right/i.test(x.angle)) || p.images[0];
    const a = addonFor(p), sh = p.specSheet;
    const specs = [p.cpu && p.cpu.replace(/\s*\(\d+C\).*$/, ""), p.ram && p.ram.replace(/\s*\(.*\)$/, ""), p.storage && p.storage.replace(/ PCIe NVMe/, ""), p.displayShort && p.displayShort.replace(/\s*\(.*\)$/, "")].filter(Boolean);
    const now = srpNow(p);
    return `<a class="hero-spot" href="#/product/${encodeURIComponent(p.id)}" aria-label="View ${esc(heroName(p))}">
      <img class="hero-img" src="${esc(im.src)}" alt="${esc(heroName(p))}" width="${im.width}" height="${im.height}" decoding="async">
      <div class="hero-card">
        <span class="hero-tag">New · ${esc(typeLabel(p))}</span>
        <h2 class="hero-name">${esc(heroName(p))}</h2>
        <p class="hero-specs">${specs.map(esc).join(" · ")}</p>
        <div class="hero-price">${hasPromoSrp(p) ? `<s>${fmtPrice(p.srp)}</s>` : ""}<b>${fmtPrice(now)}</b><small>${hasPromoSrp(p) ? "Promo SRP" : "SRP"}</small></div>
        ${a ? `<p class="hero-upg">${ICONS.upgrade}<span><b>${esc(a.to)} upgrade</b> for only <b>${fmtPrice(a.price)}</b></span></p>` : ""}
        ${sh && (sh.sure || []).length ? `<p class="hero-wolf">${ICONS.shield}<span><b>HP Wolf Security</b> ${["Start", "Sense", "Click", "Run", "Recover", "Admin"].map((n) => sh.sure.find((x) => x.what && x.name === "HP Sure " + n)).filter(Boolean).map((x) => `<i>${esc(x.name.replace(/^HP /, ""))}</i>`).join(" · ")}</span></p>` : ""}
        <span class="hero-cta">View details <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
      </div>
    </a>`;
  }
  function welcomeImg(p, cls) {
    const im = (p.images || []).find((x) => /front right/i.test(x.angle)) || (p.images || [])[0];
    const front = (p.images || []).find((x) => /^front$/i.test(x.angle));
    const use = cls === "w-center" && front ? front : im;
    return use ? `<img class="${cls}" src="${esc(use.src)}" alt="" width="${use.width}" height="${use.height}" decoding="async">` : "";
  }
  // Home spotlight banner (data/spotlight.json): one model in several colours on a bright banner.
  // Words and swatches come from the JSON; photos, prices and stock from products.json.
  function spotData() {
    const S = state.spotlight;
    if (!S || !S.active || !state.ds.main) return null;
    const main = state.ds.main.products;
    const cols = (S.colors || []).map((c) => ({ ...c, p: main.find((p) => p.id === c.id) })).filter((c) => c.p && c.p.images && c.p.images.length);
    if (cols.length < 2) return null;
    const fam = main.filter((p) => p.type === S.type);
    const from = fam.reduce((m, p) => (srpNow(p) != null && (!m || srpNow(p) < srpNow(m)) ? p : m), null);
    return { S, cols, fam, from };
  }
  function spotHTML(d) {
    const { S, cols, fam, from } = d;
    const img = (p) => (p.images.find((x) => /^front$/i.test(x.angle)) || p.images[0]);
    const nNew = state.ds.main.products.filter((p) => chgKinds(p).length).length;
    return `<div class="spot-panel" id="spotPanel-kudle" role="tabpanel" aria-labelledby="spotTab-kudle"><div class="container spot-in">
      <p class="spot-ey">${esc(S.eyebrow || "New")}</p>
      <h1 class="spot-title">${esc(S.title || "")}</h1>
      ${S.lead ? `<p class="spot-lead">${esc(S.lead)}</p>` : ""}
      <div class="spot-line" role="list">${cols.map((c, i) => { const im = img(c.p); const a = availability(c.p);
        return `<button type="button" role="listitem" class="spot-pick${i === 0 ? " on" : ""}" data-i="${i}" aria-pressed="${i === 0}" aria-label="${esc(c.name)}">
          <img src="${esc(im.src)}" alt="${esc(heroName(c.p))} in ${esc(c.name)}" width="${im.width}" height="${im.height}" decoding="async">
          <span class="spot-cap"><i style="background:${esc(c.swatch || "#ccc")}"></i>${esc(c.name)}</span></button>`; }).join("")}</div>
      <p class="spot-sel" id="spotSel" aria-live="polite"></p>
      ${from ? `<p class="spot-price">From<b>${fmtPrice(srpNow(from))}</b>SRP${from.dp != null ? ` · DP ${fmtPrice(from.dp)}` : ""}</p>` : ""}
      <div class="spot-ctas">
        <a class="spot-btn dark" href="#/type/${encodeURIComponent(S.type)}">${esc(S.cta || `See all ${fam.length} configurations`)} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="spot-btn" href="#catalogStart" id="spotBrowse">Browse the pricelist</a>
        ${nNew ? `<button type="button" class="spot-btn" id="spotNew">What's new <span class="wcount">${nNew}</span></button>` : ""}
      </div>
      ${(S.facts || []).length ? `<ul class="spot-facts">${S.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
      <p class="spot-stats" id="spotStats"></p>
    </div></div>`;
  }
  // Banner switch (OmniBook 5 colours | NVIDIA RTX Spark): one banner at a time; the page background follows it.
  const SPOT_KEY = "hppl-spot";
  function spotChoice() {
    const sec = state.spotlight && state.spotlight.secondary && state.spotlight.secondary.active;
    let v = ""; try { v = localStorage.getItem(SPOT_KEY) || ""; } catch (e) {}
    return sec && v === "rtx" ? "rtx" : "kudle";
  }
  function spotTabsHTML() {
    const S = state.spotlight, B = S && S.secondary;
    if (!B || !B.active) return "";
    const on = spotChoice();
    const tab = (k, label, sub) => `<button type="button" role="tab" class="spot-tab tab-${k}" id="spotTab-${k}" aria-controls="spotPanel-${k}" aria-selected="${on === k}" tabindex="${on === k ? 0 : -1}" data-skin="${k}"><b>${esc(label)}</b><small>${esc(sub)}</small></button>`;
    return `<div class="container spot-tabs-wrap"><div class="spot-tabs" role="tablist" aria-label="Featured laptops">
      ${tab("kudle", S.tabLabel || "OmniBook 5", S.tabSub || "Pick your colour")}${tab("rtx", B.tabLabel || "OmniBook Ultra 16", B.tabSub || "NVIDIA RTX Spark")}</div></div>`;
  }
  function spotShow(k, focus) {
    try { localStorage.setItem(SPOT_KEY, k); } catch (e) {}
    $$("#spot .spot-tab").forEach((t) => { const on = t.dataset.skin === k; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    const a = $("#spotPanel-kudle"), b = $("#spotPanel-rtx");
    if (a) a.hidden = k !== "kudle";
    if (b) b.hidden = k !== "rtx";
    const before = document.body.dataset.skin;
    applySkin();
    const cat = $("#catalogStart");
    if (cat && before && before !== document.body.dataset.skin) {   // short sweep + glow on the pricelist when the banner changes
      cat.classList.remove("skin-flip"); void cat.offsetWidth; cat.classList.add("skin-flip");
      clearTimeout(spotShow.t); spotShow.t = setTimeout(() => cat.classList.remove("skin-flip"), 1000);
    }
  }
  // Page skin: home follows the chosen banner, the OmniBook Ultra tab is always RTX, every other page uses the pastel theme.
  function applySkin() {
    const r = currentRoute();
    const home = r.view === "all" && state.mode === "main" && !!(state.spotlight && state.spotlight.active);
    const ultra = r.view === "type" && state.spotlight && state.spotlight.secondary && r.type === state.spotlight.secondary.type;
    document.body.dataset.skin = home ? spotChoice() : ultra ? "rtx" : "kudle";
  }
  // Secondary spotlight (spotlight.json "secondary"): a dark NVIDIA-style band for one series, with its price ladder.
  function spot2HTML() {
    const S = state.spotlight && state.spotlight.secondary;
    if (!S || !S.active || !state.ds.main) return "";
    const fam = state.ds.main.products.filter((p) => p.type === S.type).sort((a, b) => (srpNow(a) || 0) - (srpNow(b) || 0));
    if (!fam.length) return "";
    const hero = fam.find((p) => p.id === S.image && p.images && p.images.length) || fam.find((p) => p.images && p.images.length);
    const im = hero && (hero.images.find((x) => /^front$/i.test(x.angle)) || hero.images[0]);
    const mem = (p) => ((p.ram || "").match(/\d+\s*GB/i) || [""])[0].replace(/\s+/, " ");
    const sto = (p) => ((p.storage || "").match(/\d+\s*(TB|GB)/i) || [""])[0].replace(/\s+/, " ");
    return `<section class="spot2" id="spotPanel-rtx" role="tabpanel" aria-labelledby="spotTab-rtx"><div class="container spot2-in">
      <div class="spot2-copy">
        <p class="spot2-ey">${esc(S.eyebrow || "")}</p>
        <h2 class="spot2-title">${esc(S.title || "")}</h2>
        ${S.lead ? `<p class="spot2-lead">${esc(S.lead)}</p>` : ""}
        ${S.badge ? `<p class="spot2-badge"><i></i>${esc(S.badge)}</p>` : ""}
        <ul class="spot2-pts">${(S.points || []).map((x) => `<li><b>${esc(x.b)}</b><span>${esc(x.s)}</span></li>`).join("")}</ul>
      </div>
      <div class="spot2-side">
        ${im ? `<img class="spot2-img" src="${esc(im.src)}" alt="${esc(heroName(hero))}" width="${im.width}" height="${im.height}" loading="lazy" decoding="async">` : ""}
        <div class="spot2-tiers">${fam.map((p) => { const a = availability(p); return `<a class="spot2-tier" href="#/product/${encodeURIComponent(p.id)}">
          <span class="t-cfg"><b>${esc(mem(p) || p.sku)}</b>${sto(p) ? ` · ${esc(sto(p))}` : ""}<small>${esc(p.sku)}</small></span>
          <span class="t-pr"><small>SRP</small><b>${fmtPrice(srpNow(p))}</b></span>
          <span class="t-pr"><small>DP</small><b>${fmtPrice(p.dp)}</b></span>
          ${a ? `<span class="t-st">${esc(a.label)}</span>` : ""}</a>`; }).join("")}</div>
        <a class="spot2-btn" href="#/type/${encodeURIComponent(S.type)}">${esc(S.cta || "See all")} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
      </div>
    </div></section>`;
  }
  function spotSelect(d, i) {
    const c = d.cols[i]; if (!c) return;
    $$("#spot .spot-pick").forEach((b, j) => { b.classList.toggle("on", j === i); b.setAttribute("aria-pressed", j === i); });
    const a = availability(c.p);
    const same = d.fam.filter((p) => (p.color || "").toLowerCase() === (c.p.color || "").toLowerCase()).length;
    $("#spotSel").innerHTML = `<b>${esc(c.name)}</b> · ${esc(c.p.sku)}${a ? ` · <span class="stock lvl-${esc(a.level)}"><i></i>${esc(a.label)}</span>` : ""}` +
      `${same > 1 ? ` · ${same} configurations in this colour` : ""} · <a href="#/product/${encodeURIComponent(c.p.id)}">View details</a>`;
  }

  function renderWelcome(show) {
    const w = $("#welcome");
    w.hidden = !show;
    $("#catalogView").classList.toggle("has-welcome", show);
    if (!show || w.dataset.ready) return;
    const main = state.ds.main.products;
    const sd = spotData();
    w.classList.toggle("has-spot", !!sd);
    $("#spot").hidden = !sd;
    if (sd) {
      $("#spot").innerHTML = spotTabsHTML() + spotHTML(sd) + spot2HTML();
      spotSelect(sd, 0);
      spotShow(spotChoice());
      $("#spot").addEventListener("keydown", (e) => {
        const t = e.target.closest(".spot-tab"); if (!t || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
        e.preventDefault(); const tabs = $$("#spot .spot-tab"); let i = tabs.indexOf(t);
        i = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        spotShow(tabs[i].dataset.skin, true);
      });
      $("#spot").addEventListener("click", (e) => {
        const tb = e.target.closest(".spot-tab"); if (tb) { spotShow(tb.dataset.skin); return; }
        const b = e.target.closest(".spot-pick"); if (b) { spotSelect(sd, +b.dataset.i); return; }
        if (e.target.closest("#spotBrowse")) { e.preventDefault(); scrollToCatalog(); return; }
        if (e.target.closest("#spotNew")) { $("#welcomeNew").click(); }
      });
    }
    let picks = WELCOME_PICKS.map((id) => main.find((p) => p.id === id)).filter((p) => p && p.images && p.images.length);
    if (picks.length < 3) {   // a featured model left the pricelist: fall back to other series
      const seen = new Set(picks.map((p) => p.type));
      main.slice().reverse().forEach((p) => { if (picks.length < 3 && p.images && p.images.length && !seen.has(p.type)) { picks.push(p); seen.add(p.type); } });
    }
    const [l, c, r] = picks;
    const hero = main.find((p) => p.id === WELCOME_HERO && p.images && p.images.length);
    $("#welcome").classList.toggle("has-hero", !!hero);
    if (hero) $("#welcomeStage").removeAttribute("aria-hidden");
    if (hero) $("#welcomeStage").innerHTML = heroHTML(hero);
    else $("#welcomeStage").innerHTML = (l ? welcomeImg(l, "w-left") : "") + (c ? welcomeImg(c, "w-center") : "") + (r ? welcomeImg(r, "w-right") : "");
    const asOf = asOfText(true);
    $("#welcomeStats").innerHTML = `<span><b>${main.length}</b> models</span><span><b>${state.ds.main.types.length}</b> series</span>` +
      (asOf ? `<span>Updated as of <b>${esc(asOf)}</b></span>` : "");
    if (sd) $("#spotStats").innerHTML = $("#welcomeStats").innerHTML;
    const nNew = main.filter((p) => chgKinds(p).length).length;
    $("#welcomeNew").hidden = nNew === 0;
    $("#welcomeNewCount").textContent = nNew;
    w.dataset.ready = "1";
  }
  // "Prices as of" stamp: data/products.json asOf (set with build_data.py --as-of, Manila time) or the build date
  function asOfText(long) {
    const m = state.meta || {};
    if (m.asOf) {
      const t = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(m.asOf);
      if (t) {
        const d = new Date(+t[1], +t[2] - 1, +t[3]);
        let s = d.toLocaleDateString("en-PH", { year: "numeric", month: long ? "long" : "short", day: "numeric" });
        if (t[4] != null) { const h = +t[4], mi = t[5]; s += `, ${(h % 12) || 12}:${mi} ${h < 12 ? "AM" : "PM"}`; }
        return s;
      }
    }
    const d = m.generatedAt ? new Date(m.generatedAt) : null;
    return d && !isNaN(d) ? d.toLocaleDateString("en-PH", { year: "numeric", month: long ? "long" : "short", day: "numeric" }) : "";
  }
  function scrollToCatalog() {
    const el = $("#catalogStart");
    const top = el.getBoundingClientRect().top + window.scrollY - ($(".site-header").offsetHeight || 0) - 8;
    window.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // ---------- Find a laptop (requirement matcher) ----------
  // Every rule below reads only what is in the pricelist / HP service guides — nothing is guessed.
  const USES = [
    { id: "everyday", label: "Everyday & school", hint: "browsing, schoolwork, streaming" },
    { id: "office", label: "Office & business", hint: "multitasking, video calls, security" },
    { id: "travel", label: "On the go", hint: "light, compact, works anywhere" },
    { id: "creative", label: "Creative & entertainment", hint: "photos, video, great screen" },
    { id: "ai", label: "AI & power users", hint: "Copilot+ features, heavy workloads" },
  ];
  const MUSTS = [
    { id: "touch", label: "Touchscreen", miss: "No touchscreen", test: (a) => a.touch },
    { id: "flip", label: "2-in-1 convertible", miss: "Not a 2-in-1", test: (a) => a.flip },
    { id: "oled", label: "OLED display", miss: "No OLED display", test: (a) => a.oled },
    { id: "ram16", label: "16GB RAM or more", miss: "Less than 16GB RAM", test: (a) => a.ram >= 16 },
    { id: "tb", label: "1TB storage", miss: "Less than 1TB storage", test: (a) => a.storage >= 1000 },
    { id: "upg", label: "Upgradeable RAM", miss: "RAM not upgradeable", test: (a) => a.upgradeable },
    { id: "copilot", label: "Copilot+ AI PC (40+ TOPS)", miss: "Not a Copilot+ AI PC", test: (a) => a.npu >= 40 },
    { id: "s14", label: "14″ or smaller", miss: "Bigger than 14″", group: "size", test: (a) => a.size && a.size < 14.5 },
    { id: "s16", label: "15″ – 16″", miss: "Smaller than 15″", group: "size", test: (a) => a.size >= 14.5 },
    { id: "intel", label: "Intel", miss: "Not Intel", group: "cpu", test: (a) => a.brand === "Intel" },
    { id: "amd", label: "AMD", miss: "Not AMD", group: "cpu", test: (a) => a.brand === "AMD" },
    { id: "now", label: "On hand now", miss: "Not on hand now", test: (a) => a.onhand },
  ];
  const QUICK = [60000, 80000, 100000, 150000];
  const finder = { basis: "srp", budget: null, use: "", must: new Set(), ltb: false, showAll: false };

  function attrs(p) {
    if (p._fa) return p._fa;
    const txt = [p.display, p.displayShort, p.specsRaw].filter(Boolean).join(" ");
    const num = (re, s) => { const m = re.exec(s || ""); return m ? parseFloat(m[1]) : 0; };
    let storage = num(/(\d+(?:\.\d+)?)\s*TB/i, p.storage) * 1000 || num(/(\d+)\s*GB/i, p.storage);
    const size = num(/(1[0-8](?:\.\d)?)\s*(?:"|″|''|inch|\s)/i, p.displayShort || p.display || "") || num(/\b(1[3-7]\.\d)\b/, p.specsRaw);
    const cpu = String(p.cpu || "");
    const tier = /Ultra\s*X?9|Ryzen AI 9|Ultra X7/i.test(cpu) ? 5 : /Ultra\s*7|Ryzen AI 7|Core\s*(i)?7|Ryzen 7/i.test(cpu) ? 4
      : /Ultra\s*5|Ryzen AI 5|Core\s*(i)?5|Ryzen 5/i.test(cpu) ? 3 : 2;
    const g = state.upgrades && state.upgrades.skus ? state.upgrades.groups[state.upgrades.skus[String(p.sku || "").toUpperCase()]] : null;
    const a = {
      ram: num(/(\d+)\s*GB/i, p.ram), storage, size, tier, brand: p.cpuBrand,
      touch: /touch/i.test(txt), oled: /OLED/i.test(txt),
      flip: /x360|flip|2-in-1|convertible/i.test([p.formFactor, p.series, p.model].join(" ")),
      npu: num(/(\d+)\s*NPU\s*TOPs?/i, cpu),
      sharp: /2K|2\.8K|3K|1920x1200|2880|WQXGA|WUXGA/i.test(txt),
      ir: /\bIR\b/i.test([p.camera, p.specsRaw].join(" ")),
      gan: /GaN|USB[- ]?C/i.test([p.adapter, p.specsRaw].join(" ")),
      upgradeable: !!(g && /^Upgradeable/i.test(g.ram || "")),
      onhand: (availability(p) || {}).level === "ok",
    };
    p._fa = a;
    return a;
  }
  // points + plain-language reasons per use case
  function useFit(a, p, use) {
    const R = [];
    let pts = 0, max = 1;
    const add = (ok, n, why, tag) => { if (ok) { pts += n; R.push({ why, tag }); } };
    if (use === "everyday") {
      max = 7;
      add(priceOf(p, "srp") <= 65000, 3, "Great value for everyday use", "price");
      add(a.size >= 15, 2, `Roomy ${a.size}″ screen`, "size");
      add(a.ram >= 8, 1, `${a.ram}GB RAM`, "ram");
      add(a.onhand, 1, "On hand", "now");
    } else if (use === "office") {
      max = 8;
      add(a.ram >= 16, 3, `${a.ram}GB RAM for multitasking`, "ram");
      add(a.tier >= 3, 2, "Strong processor for work apps", "cpu");
      add(a.ir, 1, "IR camera (Windows Hello face sign-in)", "ir");
      add(a.size && a.size < 14.5, 1, `Portable ${a.size}″ size`, "size");
      add(a.npu >= 40, 1, `AI-ready NPU (${a.npu} TOPS)`, "npu");
    } else if (use === "travel") {
      max = 7;
      add(a.size && a.size < 14.5, 3, `Compact ${a.size}″ size`, "size");
      add(a.flip, 2, "2-in-1: laptop, tent or tablet", "flip");
      add(a.gan, 1, "Compact USB-C charger", "gan");
      add(a.ram >= 16, 1, `${a.ram}GB RAM`, "ram");
    } else if (use === "creative") {
      max = 8;
      add(a.oled, 3, "OLED display — rich colours, deep blacks", "oled");
      add(a.ram >= 16, 2, `${a.ram}GB RAM for editing`, "ram");
      add(a.sharp, 1, "Sharp 2K-class screen", "sharp");
      add(a.touch, 1, "Touchscreen", "touch");
      add(a.tier >= 4, 1, "High-performance processor", "cpu");
    } else if (use === "ai") {
      max = 9;
      add(a.npu >= 40, 4, `Copilot+ AI PC (${a.npu} TOPS NPU)`, "npu");
      add(a.ram >= 16, 2, `${a.ram}GB RAM`, "ram");
      add(a.ram >= 32, 1, "32GB for heavy workloads", "ram32");
      add(a.tier >= 4, 2, "High-performance processor", "cpu");
    }
    return { pts, max, reasons: R };
  }
  function priceOf(p, basis) {
    if (basis === "dp") return p.sale != null ? p.sale : hasPromoDp(p) ? p.promoDp : p.dp;
    return p.sale != null ? p.srp : srpNow(p);
  }
  function evaluate(p) {
    const a = attrs(p);
    const fails = [], hits = [];
    const price = priceOf(p, finder.basis);
    if (finder.budget) {
      if (typeof price !== "number") fails.push({ why: "No price on the pricelist", over: Infinity });
      else if (price > finder.budget) fails.push({ why: `${fmtPrice(price - finder.budget)} over budget`, over: (price - finder.budget) / finder.budget });
      else hits.push(price >= finder.budget * 0.9 ? "Within budget" : `${fmtPrice(finder.budget - price)} under budget`);
    }
    // must-haves: options in the same group (size, cpu) mean "either of these"
    const groups = {};
    MUSTS.filter((m) => finder.must.has(m.id)).forEach((m) => { (groups[m.group || m.id] = groups[m.group || m.id] || []).push(m); });
    Object.values(groups).forEach((ms) => {
      const ok = ms.find((m) => m.test(a));
      if (ok) hits.push(ok.label);
      else fails.push({ why: ms.length > 1 ? "Not " + ms.map((m) => m.label).join(" / ") : ms[0].miss, over: 0 });
    });
    const fit = finder.use ? useFit(a, p, finder.use) : { pts: 0, max: 1, reasons: [] };
    // don't repeat a must-have the use-case already explains (e.g. "16GB RAM or more" + "16GB RAM for multitasking")
    const MT = { ram16: "ram", touch: "touch", oled: "oled", copilot: "npu", s14: "size", s16: "size", flip: "flip", now: "now" };
    const covered = new Set(Array.from(finder.must).map((m) => MT[m]).filter(Boolean));
    const why = fit.reasons.filter((x) => !covered.has(x.tag)).map((x) => x.why);
    return { p, a, price, hits, fails, fit, why, score: fit.pts / fit.max };
  }
  function fitLabel(r) {
    if (!finder.use) return "";
    return r.score >= 0.7 ? "Great fit" : r.score >= 0.4 ? "Good fit" : "Basic fit";
  }
  function finderPool() {
    const pool = state.ds.main.products.slice();
    if (finder.ltb && state.ds.ltb) pool.push(...state.ds.ltb.products);
    return pool;
  }
  function resultHTML(r, i, alt) {
    const p = r.p;
    const ltb = p.sale != null;
    const label = fitLabel(r);
    const reasons = [...r.hits.map((h) => `<li class="ok">${ICONS.check}${esc(h)}</li>`), ...r.why.map((h) => `<li class="ok">${ICONS.check}${esc(h)}</li>`)];
    const misses = r.fails.map((f) => `<li class="miss">${ICONS.x}${esc(f.why)}</li>`);
    const priceBlock = ltb
      ? `<div class="fr-price"><span><i>Sale</i>${fmtPrice(p.sale)}</span><span><i>SRP</i>${fmtPrice(p.srp)}</span></div>`
      : `<div class="fr-price"><span><i>${hasPromoSrp(p) ? "Promo SRP" : "SRP"}</i>${fmtPrice(srpNow(p))}</span><span><i>${hasPromoDp(p) ? "Promo DP" : "DP"}</i>${fmtPrice(hasPromoDp(p) ? p.promoDp : p.dp)}</span></div>`;
    return `<article class="fr${!alt && i === 0 ? " fr-top" : ""}${alt ? " fr-alt" : ""}">
      ${!alt && i === 0 ? `<span class="fr-ribbon">Top pick</span>` : ""}
      <button type="button" class="fr-media" data-fopen="${esc(p.id)}" aria-label="View details for ${esc(p.model)}">${heroImg(p, "", "160px")}${chgBadges(p)}</button>
      <div class="fr-main">
        <div class="fr-head">
          ${alt ? "" : `<span class="fr-rank">${i + 1}</span>`}
          <span class="type-tag">${esc(ltb ? "Last-time-buy" : typeLabel(p))}</span>
          ${label ? `<span class="fr-fit fit-${label.split(" ")[0].toLowerCase()}">${label}</span>` : ""}
          ${stockHTML(p)}
        </div>
        <h3 class="card-title">${skuTitle(p)}</h3>
        <p class="fr-specs">${keySpecs(p).map((s) => esc(s.v)).join(" · ")}</p>
        <ul class="fr-why">${misses.join("")}${reasons.join("")}</ul>
        ${noteHTML(p, "inline")}
      </div>
      <div class="fr-side">
        ${priceBlock}
        <div class="card-actions"><button type="button" class="btn btn-outline" data-fopen="${esc(p.id)}">View Details</button>${copyBtnHTML(p)}</div>
      </div>
    </article>`;
  }
  function summaryText() {
    const parts = [];
    if (finder.budget) parts.push(`budget up to ${fmtPrice(finder.budget)} ${finder.basis.toUpperCase()}`);
    if (finder.use) parts.push((USES.find((u) => u.id === finder.use) || {}).label);
    MUSTS.filter((m) => finder.must.has(m.id)).forEach((m) => parts.push(m.label));
    return parts.join(" · ");
  }
  let finderLast = { top: [] };
  function renderFinderResults() {
    const all = finderPool().map(evaluate);
    const matches = all.filter((r) => !r.fails.length)
      .sort((x, y) => (y.score - x.score) || ((x.price ?? Infinity) - (y.price ?? Infinity)));
    // close alternatives: miss only one thing, and never more than 15% over budget
    const alts = all.filter((r) => r.fails.length === 1 && r.fails[0].over <= 0.15)
      .sort((x, y) => (y.score - x.score) || ((x.price ?? Infinity) - (y.price ?? Infinity))).slice(0, 4);
    finderLast = { top: matches.slice(0, 3).map((r) => r.p) };
    const shown = finder.showAll ? matches : matches.slice(0, 8);
    const crit = summaryText();
    let html = `<div class="fr-bar">
        <p class="fr-count"><strong>${matches.length}</strong> of ${all.length} model${all.length === 1 ? "" : "s"} match${crit ? `<span class="fr-crit">${esc(crit)}</span>` : `<span class="fr-crit">Pick a budget, use or must-have to narrow it down</span>`}</p>
        ${matches.length ? `<button type="button" class="btn btn-outline" id="frCopyTop">${ICONS.copy}<span>Copy top ${Math.min(3, matches.length)}</span></button>` : ""}
      </div>`;
    if (matches.length) {
      html += `<div class="fr-list">${shown.map((r, i) => resultHTML(r, i, false)).join("")}</div>`;
      if (matches.length > shown.length) html += `<button type="button" class="btn btn-outline btn-block fr-more" id="frMore">Show all ${matches.length} matches</button>`;
    } else {
      html += `<div class="fr-empty"><h3>No exact match</h3><p>Nothing on the pricelist ticks every box. Try a higher budget or remove a must-have${alts.length ? " — or look at the close alternatives below" : ""}.</p></div>`;
    }
    if (alts.length) html += `<h3 class="fr-alt-title">Close alternatives <span>miss just one thing</span></h3><div class="fr-list">${alts.map((r, i) => resultHTML(r, i, true)).join("")}</div>`;
    html += `<p class="fr-note">Rankings use the specs on the pricelist and HP service guides. Availability is indicative — confirm stock with your account manager.</p>`;
    $("#finderResults").innerHTML = html;
  }
  function finderHash() {
    const q = [];
    if (finder.budget) q.push("b=" + finder.budget);
    if (finder.basis !== "srp") q.push("p=" + finder.basis);
    if (finder.use) q.push("u=" + finder.use);
    if (finder.must.size) q.push("m=" + Array.from(finder.must).join(","));
    if (finder.ltb) q.push("l=1");
    return "#/finder" + (q.length ? "/" + q.join("&") : "");
  }
  function readFinderParams(str) {
    const q = {};
    String(str || "").split("&").forEach((kv) => { const [k, v] = kv.split("="); if (k) q[k] = v || ""; });
    finder.budget = q.b && +q.b > 0 ? Math.round(+q.b) : null;
    finder.basis = q.p === "dp" ? "dp" : "srp";
    finder.use = USES.some((u) => u.id === q.u) ? q.u : "";
    finder.must = new Set((q.m || "").split(",").filter((m) => MUSTS.some((x) => x.id === m)));
    finder.ltb = q.l === "1" && !!state.ds.ltb;
  }
  function renderFinderForm() {
    $("#ffBudget").value = finder.budget ? fmtNum(finder.budget) : "";
    $$('input[name="basis"]').forEach((i) => { i.checked = i.value === finder.basis; });
    $("#ffQuick").innerHTML = QUICK.map((v) => `<button type="button" class="ff-chip${finder.budget === v ? " on" : ""}" data-budget="${v}">Up to ${fmtPrice(v).replace(",000", "k")}</button>`).join("") +
      `<button type="button" class="ff-chip${!finder.budget ? " on" : ""}" data-budget="0">No limit</button>`;
    $("#ffUse").innerHTML = USES.map((u) => `<button type="button" class="ff-chip ff-use${finder.use === u.id ? " on" : ""}" data-use="${u.id}" aria-pressed="${finder.use === u.id}"><b>${esc(u.label)}</b><small>${esc(u.hint)}</small></button>`).join("");
    $("#ffMust").innerHTML = MUSTS.map((m) => `<button type="button" class="ff-chip${finder.must.has(m.id) ? " on" : ""}" data-must="${m.id}" aria-pressed="${finder.must.has(m.id)}">${finder.must.has(m.id) ? ICONS.check : ""}${esc(m.label)}</button>`).join("");
    $("#ffLtb").checked = finder.ltb;
    $("#ffLtb").closest(".ff-switch").hidden = !state.ds.ltb;
  }
  function finderChanged() {
    finder.showAll = false;
    history.replaceState({}, "", finderHash());
    renderFinderForm();
    renderFinderResults();
  }
  function renderFinder(params) {
    readFinderParams(params);
    renderFinderForm();
    renderFinderResults();
  }
  function bindFinder() {
    const form = $("#finderForm");
    form.addEventListener("click", (e) => {
      const b = e.target.closest("[data-budget],[data-use],[data-must]");
      if (!b) return;
      if (b.dataset.budget != null) finder.budget = +b.dataset.budget || null;
      else if (b.dataset.use) finder.use = finder.use === b.dataset.use ? "" : b.dataset.use;
      else { const m = b.dataset.must; if (finder.must.has(m)) finder.must.delete(m); else finder.must.add(m); }
      finderChanged();
    });
    form.addEventListener("change", (e) => {
      if (e.target.name === "basis") { finder.basis = e.target.value; finderChanged(); }
      if (e.target.id === "ffLtb") { finder.ltb = e.target.checked; finderChanged(); }
    });
    let bt = null;
    $("#ffBudget").addEventListener("input", (e) => {
      const v = parseInt(String(e.target.value).replace(/[^\d]/g, ""), 10);
      clearTimeout(bt);
      bt = setTimeout(() => {
        finder.budget = v > 0 ? v : null;
        finder.showAll = false;
        history.replaceState({}, "", finderHash());
        $$("#ffQuick .ff-chip").forEach((c) => c.classList.toggle("on", (+c.dataset.budget || null) === finder.budget));
        renderFinderResults();
      }, 250);
    });
    $("#ffBudget").addEventListener("blur", (e) => { e.target.value = finder.budget ? fmtNum(finder.budget) : ""; });
    form.addEventListener("submit", (e) => e.preventDefault());
    $("#ffReset").addEventListener("click", () => { finder.budget = null; finder.basis = "srp"; finder.use = ""; finder.must.clear(); finder.ltb = false; finderChanged(); });
    $("#finderResults").addEventListener("click", (e) => {
      const o = e.target.closest("[data-fopen]");
      if (o) {
        const p = findProduct(o.dataset.fopen);
        if (p) { setMode(dsOf(p)); openDetail(p.id); }
        return;
      }
      if (e.target.closest("#frMore")) { finder.showAll = true; renderFinderResults(); return; }
      const c = e.target.closest("#frCopyTop");
      if (c) {
        const head = "Recommended HP laptops" + (summaryText() ? " (" + summaryText() + ")" : "");
        const text = head + "\n\n" + finderLast.top.map((p, i) => (i + 1) + ". " + shareText(p)).join("\n\n");
        copyToClipboard(text).then(() => toast("Top picks copied - paste them in a chat or email"), () => toast("Couldn't copy - please select the text manually"));
      }
    });
  }

  // ---------- Routing ----------
  // old links such as #/type/OBX keep working through the "aliases" in data/types.json
  function resolveType(code) {
    if (state.typeMap[code]) return code;
    const lc = String(code).toLowerCase();
    const t = Object.values(state.typeMap).find((x) => x.code.toLowerCase() === lc || (x.aliases || []).some((a) => a.toLowerCase() === lc));
    return t ? t.code : code;
  }

  function currentRoute() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    const parts = h.split("/").filter(Boolean);
    const r = { view: "all", type: null, product: null };
    if (parts[0] === "sites") r.view = "sites";
    else if (parts[0] === "promos") { r.view = "promos"; r.sub = parts[1] === "end-user" ? "end-user" : "dealer"; }
    else if (parts[0] === "allocation") { r.view = "allocation"; r.sub = parts[1] === "placements" ? "placements" : ""; }
    else if (parts[0] === "ltb") r.view = "ltb";
    else if (parts[0] === "finder") { r.view = "finder"; r.params = parts[1] && parts[1] !== "product" ? parts[1] : ""; }
    else if (parts[0] === "type" && parts[1]) { r.view = "type"; r.type = resolveType(parts[1]); }
    const pi = parts.indexOf("product");
    if (pi >= 0 && parts[pi + 1]) r.product = parts[pi + 1];
    return r;
  }

  let lastRouteKey = null;
  function applyRoute() {
    const r = currentRoute();
    const sites = r.view === "sites" || r.view === "promos" || r.view === "finder" || r.view === "allocation";
    $("#catalogView").hidden = sites;
    $("#sitesView").hidden = r.view !== "sites";
    $("#promosView").hidden = r.view !== "promos";
    $("#allocView").hidden = r.view !== "allocation";
    if (r.view === "allocation" && state.alloc && ($("#allocBody").dataset.sub || "") !== (r.sub || "")) renderAlloc();
    if (r.view === "promos" && state.promosReady && ($("#promosGrid").dataset.sub || "") !== r.sub) renderPromos();
    $("#finderView").hidden = r.view !== "finder";
    if (!sites) setMode(r.view === "ltb" ? "ltb" : "main");
    // the finder page: re-read its settings from the address, except when only a product popup opens/closes
    if (r.view === "finder") {
      if (!r.product) setMode("main");
      if (!(r.product && lastRouteKey === "finder:")) renderFinder(r.params);
    }
    renderWelcome(r.view === "all" && state.mode === "main");
    document.body.classList.toggle("mode-ltb", !sites && state.mode === "ltb");
    // lets the stylesheet give each model family its own look (e.g. premium OmniBook pages)
    if (r.view === "type" && r.type) document.body.dataset.type = r.type; else delete document.body.dataset.type;
    applySkin();
    const key = r.view + ":" + (r.type || "");
    if (!sites && key !== lastRouteKey && r.view !== "ltb") {
      // only reset the type selection when the page (All / a Type tab) actually changes,
      // so opening and closing product details never loses the user's filters
      state.fTypes.clear();
      if (r.view === "type" && state.typeMap[r.type]) state.fTypes.add(r.type);
    }
    if (sites && key !== lastRouteKey) window.scrollTo(0, 0);
    lastRouteKey = key;
    render();
    if (r.product) {
      if (!state.products.some((p) => p.id === r.product)) setMode(r.product.startsWith("ltb-") ? "ltb" : "main");
      openDetail(r.product, false);
    } else closeDetail(true);
    closeMenu();
  }

  function setTypesFromFilters() {
    // keep the URL in sync when a single type is chosen from the filter panel
    const r = currentRoute();
    if (r.view === "sites" || r.view === "promos" || r.view === "ltb" || r.view === "finder" || r.view === "allocation") return;
    const target = state.fTypes.size === 1 ? "#/type/" + encodeURIComponent(Array.from(state.fTypes)[0]) : "#/";
    if (location.hash !== target && !(target === "#/" && (location.hash === "" || location.hash === "#"))) {
      history.replaceState({}, "", target);
    }
    lastRouteKey = (state.fTypes.size === 1 ? "type:" + Array.from(state.fTypes)[0] : "all:");
  }

  // ---------- Menu & filter drawer (mobile) ----------
  function closeMenu() {
    $("#primaryNav").classList.remove("open");
    $("#menuToggle").setAttribute("aria-expanded", "false");
    $("#menuToggle").setAttribute("aria-label", "Open menu");
  }
  function openFilters() {
    $("#filters").classList.add("open");
    $("#filtersBackdrop").hidden = false;
    $("#filtersToggle").setAttribute("aria-expanded", "true");
    document.body.classList.add("no-scroll");
  }
  function closeFilters() {
    $("#filters").classList.remove("open");
    $("#filtersBackdrop").hidden = true;
    $("#filtersToggle").setAttribute("aria-expanded", "false");
    if ($("#detailModal").hidden) document.body.classList.remove("no-scroll");
  }

  function setView(v) {
    state.view = v;
    store.set("hpPricelist.view", v);
    $$(".vt-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
    renderProducts();
  }

  function clearAll() {
    state.query = "";
    $("#search").value = "";
    $("#searchClear").hidden = true;
    state.fTypes.clear(); state.fCpu.clear(); state.fPrice.clear(); state.fChg.clear(); state.fStock.clear();
    setTypesFromFilters();
    render();
  }

  // ---------- Events ----------
  function bind() {
    let t = null;
    $("#search").addEventListener("input", (e) => {
      const v = e.target.value;
      $("#searchClear").hidden = !v;
      clearTimeout(t);
      t = setTimeout(() => {
        state.query = v.trim();
        const v0 = currentRoute().view;
        if ((v0 === "sites" || v0 === "promos" || v0 === "finder" || v0 === "allocation") && state.query) { history.pushState({}, "", "#/"); applyRoute(); return; }
        render();
      }, 80);
    });
    $("#search").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.target.value = ""; e.target.dispatchEvent(new Event("input")); } });
    $("#searchClear").addEventListener("click", () => { const s = $("#search"); s.value = ""; s.dispatchEvent(new Event("input")); s.focus(); });

    $("#filters").addEventListener("change", (e) => {
      const i = e.target;
      if (!i.matches("input[type=checkbox]")) return;
      const set = { type: state.fTypes, cpu: state.fCpu, price: state.fPrice, chg: state.fChg, stock: state.fStock }[i.dataset.group];
      if (i.checked) set.add(i.value); else set.delete(i.value);
      if (i.dataset.group === "type") setTypesFromFilters();
      render();
    });
    $("#clearFilters").addEventListener("click", () => { state.fTypes.clear(); state.fCpu.clear(); state.fPrice.clear(); state.fChg.clear(); state.fStock.clear(); setTypesFromFilters(); render(); });
    $("#emptyReset").addEventListener("click", clearAll);
    $("#activeChips").addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      const g = c.dataset.g, v = c.dataset.v;
      if (g === "q") { $("#search").value = ""; $("#searchClear").hidden = true; state.query = ""; }
      else ({ type: state.fTypes, cpu: state.fCpu, price: state.fPrice, chg: state.fChg, stock: state.fStock })[g].delete(v);
      if (g === "type") setTypesFromFilters();
      render();
    });

    $("#onhandToggle").addEventListener("click", () => {
      const on = state.fStock.size === 1 && state.fStock.has(ONHAND);
      state.fStock.clear();
      if (!on) state.fStock.add(ONHAND);
      render();
    });
    $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderProducts(); });
    $$(".vt-btn").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));

    $("#products").addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (b) openDetail(b.dataset.open);
    });

    // modal
    $("#detailModal").addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) return closeDetail();
      const th = e.target.closest(".thumb");
      if (th) return setImage(Number(th.dataset.idx));
      const nav = e.target.closest(".g-nav");
      if (nav) return setImage(current.idx + Number(nav.dataset.step));
      if (e.target.closest("#gZoom")) return openLightbox();
      const kvb = e.target.closest("[data-kv]");
      if (kvb && current) { const k = kvFor(current.p)[Number(kvb.dataset.kv)]; if (k) return openPromoLightbox({ image: k.image, imageAlt: k.title, name: k.title }); }
      const cp = e.target.closest("#copyModel");
      if (cp) {
        const text = cp.dataset.copy;
        const done = () => { cp.querySelector("span").textContent = "Copied"; setTimeout(() => { cp.querySelector("span").textContent = "Copy model"; }, 1500); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => {});
      }
    });
    swipe($("#detailModal"), () => { if (current && e_inGallery) setImage(current.idx + 1); }, () => { if (current && e_inGallery) setImage(current.idx - 1); });

    // lightbox
    $("#lbClose").addEventListener("click", closeLightbox);
    $("#lbPrev").addEventListener("click", () => lbStep(-1));
    $("#lbNext").addEventListener("click", () => lbStep(1));
    $("#lightbox").addEventListener("click", (e) => { if (e.target.id === "lightbox" || e.target.classList.contains("lb-figure")) closeLightbox(); });
    swipe($("#lightbox"), () => lbStep(1), () => lbStep(-1));

    document.addEventListener("keydown", (e) => {
      if (!$("#lightbox").hidden) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") lbStep(-1);
        else if (e.key === "ArrowRight") lbStep(1);
        return;
      }
      if (!$("#detailModal").hidden) {
        if (e.key === "Escape") closeDetail();
        else if (e.key === "ArrowLeft") setImage(current.idx - 1);
        else if (e.key === "ArrowRight") setImage(current.idx + 1);
        else if (e.key === "Tab") trapFocus(e, $("#detailModal .modal-panel"));
        return;
      }
      if ($("#filters").classList.contains("open") && e.key === "Escape") closeFilters();
      if (e.key === "/" && document.activeElement !== $("#search") && !/input|select|textarea/i.test(document.activeElement.tagName)) {
        e.preventDefault(); $("#search").focus();
      }
    });

    // light / dark theme
    const themeBtn = $("#themeToggle");
    const applyTheme = (t, save) => {
      document.documentElement.setAttribute("data-theme", t);
      const next = t === "dark" ? "light" : "dark";
      themeBtn.setAttribute("aria-label", `Switch to ${next} mode`);
      themeBtn.title = `Switch to ${next} mode`;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", t === "dark" ? "#111418" : "#ffffff");
      if (save) { try { localStorage.setItem("hppl-theme", t); } catch (e) { /* private mode: not remembered */ } }
    };
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light", false);
    themeBtn.addEventListener("click", () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark", true));
    if (window.matchMedia) {
      const mq = matchMedia("(prefers-color-scheme: dark)");
      const follow = (e) => { let saved = null; try { saved = localStorage.getItem("hppl-theme"); } catch (x) {} if (!saved) applyTheme(e.matches ? "dark" : "light", false); };
      mq.addEventListener ? mq.addEventListener("change", follow) : mq.addListener && mq.addListener(follow);
    }

    // menu & drawer
    $("#menuToggle").addEventListener("click", () => {
      const open = !$("#primaryNav").classList.contains("open");
      $("#primaryNav").classList.toggle("open", open);
      $("#menuToggle").setAttribute("aria-expanded", String(open));
      $("#menuToggle").setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    $("#filtersToggle").addEventListener("click", openFilters);
    $("#filtersClose").addEventListener("click", closeFilters);
    $("#filtersApply").addEventListener("click", closeFilters);
    $("#filtersBackdrop").addEventListener("click", closeFilters);

    $("#promosGrid").addEventListener("input", (e) => {
      if (e.target.id !== "tierFind") return;
      const nm = (x) => String(x).toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
      const q = nm(e.target.value), out = $("#tierFindRes");
      if (q.length < 2) { out.innerHTML = ""; return; }
      const hits = [];
      (state.groups || []).forEach((g) => g.dealers.forEach((d) => { if (nm(d).includes(q)) hits.push({ d, g }); }));
      const dflt = (state.groups || []).find((g) => g.everyoneElse);
      out.innerHTML = hits.length ? hits.slice(0, 6).map((h) => `<span class="hit tg-${esc(h.g.code)}"><b>${esc(h.d)}</b> → ${esc(h.g.label)}</span>`).join("")
        : `<span class="hit">Not on the named lists${dflt ? ` → <b>${esc(dflt.label)}</b> (all other dealers)` : ""}</span>`;
    });
    $("#promosGrid").addEventListener("click", (e) => {
      const flyer = e.target.closest("[data-flyer]");
      if (flyer) { const pr = state.promos.find((x) => x.id === flyer.dataset.flyer); if (pr) openPromoLightbox(flyer.dataset.page === "mechanics" && pr.mechanics ? Object.assign({}, pr, { image: pr.mechanics, imageAlt: pr.name + " promo mechanics", name: pr.name + " — mechanics" }) : pr); return; }
      if (e.target.closest("a, button")) return;
      const card = e.target.closest(".promo-card[data-href]");
      if (card) window.open(card.dataset.href, "_blank", "noopener");
    });

    $("#welcomeBrowse").addEventListener("click", (e) => { e.preventDefault(); scrollToCatalog(); });
    $("#welcomeNew").addEventListener("click", () => {
      state.fTypes.clear();
      state.fChg = new Set(Object.keys(CHG_LABEL).filter((k) => state.products.some((p) => chgKinds(p).includes(k))));
      render();
      scrollToCatalog();
    });
    bindFinder();

    window.addEventListener("hashchange", applyRoute);
    window.addEventListener("popstate", applyRoute);
  }

  // only swipe the gallery when the touch started on the gallery image
  let e_inGallery = false;
  document.addEventListener("touchstart", (e) => { e_inGallery = !!e.target.closest(".gallery-main"); }, { passive: true, capture: true });

  function trapFocus(e, root) {
    const f = $$('button, [href], input, select, summary, [tabindex]:not([tabindex="-1"])', root).filter((el) => !el.disabled && el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function showSkeleton() {
    $("#products").innerHTML = Array.from({ length: 8 }, () => '<div class="skeleton"><div class="sk-img"></div><div class="sk-line"></div><div class="sk-line short"></div></div>').join("");
  }

  function loadChanges(c) {
    const win = (c && c.windowDays) || 14;
    const t = new Date(); t.setDate(t.getDate() - win);
    const cutoff = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    state.changes.windowDays = win;
    ["main", "ltb"].forEach((m) => {
      const byKey = {};
      ((c && c[m] && c[m].events) || []).forEach((e) => {
        if (e.kind === "removed" || e.date < cutoff) return;
        (byKey[e.key] = byKey[e.key] || []).push(e);
      });
      state.changes[m] = { byKey };
    });
  }

  // ---------- Boot ----------
  async function loadJSON(url) {
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error(url + " → HTTP " + res.status);
    return res.json();
  }

  async function init() {
    showSkeleton();
    $$(".vt-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === state.view)));
    bind();
    bindAlloc();
    try {
      const [data, types, sites, ltb, promos, upgrades, changes] = await Promise.all([
        loadJSON("data/products.json"),
        loadJSON("data/types.json").catch(() => []),
        loadJSON("data/sites.json").catch(() => []),
        loadJSON("data/ltb.json").catch(() => null),
        loadJSON("data/promos.json").catch(() => null),
        loadJSON("data/upgrades.json").catch(() => null),
        loadJSON("data/changes.json").catch(() => null),
      ]);
      state.alloc = await loadJSON("data/allocation.json").catch(() => null);
      state.spotlight = await loadJSON("data/spotlight.json").catch(() => null);
      if (!state.alloc || !(state.alloc.rows || []).length) { state.alloc = null; $$('[data-nav="allocation"]').forEach((a) => { a.parentElement && a.parentElement.tagName === "LI" ? a.parentElement.remove() : a.remove(); }); }
      state.upgrades = upgrades;
      // promos.json "hidePromoPrices": true hides every promo price (Promo SRP, Promo DP, dealer-group tiers) site-wide;
      // regular SRP/DP are shown everywhere instead. Set it back to false to show them again.
      state.hidePromo = !!(promos && promos.hidePromoPrices);
      const PROMO_FIELDS = ["promoSrp", "promoDp", "promoTiers", "upcomingSrp", "upcomingDp", "upcomingTiers", "endedSrp", "endedDp", "promoState"];
      if (state.hidePromo && changes) ["main", "ltb"].forEach((m) => { if (changes[m] && changes[m].events) changes[m].events = changes[m].events.filter((e) => !/^(promo|upcoming|ended)/i.test(e.field || "")); });
      loadChanges(changes);
      state.meta = data;
      state.groups = data.dealerGroups || [];
      state.products = data.products || [];
      state.allocGroups = data.dealerGroups || [];
      if (state.hidePromo) {
        state.products.forEach((p) => { PROMO_FIELDS.forEach((k) => delete p[k]); if (p.note && /promo|until|units? (left|only)/i.test(p.note)) delete p.note; });
        data.dealerGroups = []; state.groups = [];
      }
      // types: order from types.json (entry level -> premium), then any code missing from it in Excel order
      const known = {};
      types.forEach((t) => { known[t.code] = t; });
      const present = new Set(state.products.map((p) => p.type));
      const codes = types.map((t) => t.code).filter((c) => present.has(c));
      state.products.forEach((p) => { if (!codes.includes(p.type)) codes.push(p.type); });
      state.types = codes.map((c) => known[c] || { code: c, label: c, description: `HP ${c} models currently on the pricelist.` });
      state.types.forEach((t) => { state.typeMap[t.code] = t; });
      state.sites = sites;
      state.products.forEach(indexProduct);
      state.ds.main = { products: state.products, types: state.types, typeMap: state.typeMap };

      // Last-time-buy dataset (own Excel)
      if (ltb && ltb.products && ltb.products.length) {
        const lt = { products: ltb.products, types: [], typeMap: {} };
        ltb.products.forEach((p) => { if (!lt.typeMap[p.type]) { const t = { code: p.type, label: p.type, description: "" }; lt.typeMap[p.type] = t; lt.types.push(t); } });
        state.ds.ltb = lt;
        const keep = { products: state.products, typeMap: state.typeMap };
        state.typeMap = lt.typeMap; lt.products.forEach(indexProduct); state.typeMap = keep.typeMap;
      } else {
        $$('[data-nav="ltb"]').forEach((a) => { a.parentElement && a.parentElement.tagName === "LI" ? a.parentElement.remove() : a.remove(); });
      }

      // Promotions (hidden automatically after their end date) + standard freebie
      const today = todayISO();
      state.freebie = promos && promos.freebie ? promos.freebie : null;
      state.noFreebie = {};
      if (state.freebie) (state.freebie.excluded || []).forEach((x) => { if (x.sku) state.noFreebie[skuKey(x.sku)] = true; if (x.productNumber) state.noFreebie[skuKey(x.productNumber)] = true; });
      state.promos = ((promos && promos.promos) || []).filter((pr) => !pr.end || pr.end >= today);
      state.kvs = (promos && promos.modelKVs) || [];
      state.addons = ((promos && promos.addons) || []).filter((a) => (!a.end || a.end >= today) && (!a.start || a.start <= today));
      state.promos.forEach((pr) => (pr.eligible || []).forEach((el) => {
        if (!el.sku || typeof el.reward !== "number") return;
        const k = skuKey(el.sku), cur = state.rewards[k];
        if (!cur || el.reward > cur.amount) state.rewards[k] = { amount: el.reward, label: pr.rewardLabel || pr.name, title: pr.title || pr.name, period: fmtRange(pr.start, pr.end), promoId: pr.id };
      }));
      renderPromos();
      renderAlloc();

      renderNav();
      renderSites();
      const asOf = asOfText(true);
      $("#footerMeta").textContent = `Data source: ${data.sourceFile || "pricelist"} · ${state.products.length} products` +
        (ltb ? ` · ${ltb.sourceFile} · ${ltb.count} last-time-buy models` : "") +
        (asOf ? ` · updated as of ${asOf}` : "");
      const ab = $("#asOfBadge"); if (ab && asOf) { ab.textContent = `Prices as of ${asOf}`; ab.hidden = false; }
      applyRoute();
    } catch (err) {
      console.error(err);
      $("#products").innerHTML = "";
      $("#resultCount").textContent = "";
      const empty = $("#emptyState");
      empty.hidden = false;
      $("h3", empty).textContent = "Could not load the product data";
      $("p", empty).innerHTML = location.protocol === "file:"
        ? "Browsers block data files when a page is opened directly from disk. Open it through GitHub Pages or a local web server (see README)."
        : "Please refresh the page. If it keeps happening, check that <code>data/products.json</code> was uploaded.";
      $("#emptyReset").hidden = true;
    }
  }

  // Read-only view of what is on screen, used by js/export.js (downloads)
  window.HPPL = {
    context() {
      const r = currentRoute();
      const one = state.fTypes.size === 1 ? state.typeMap[Array.from(state.fTypes)[0]] : null;
      const filtered = !!(state.query || state.fTypes.size || state.fCpu.size || state.fPrice.size || state.fChg.size || state.fStock.size);
      return {
        mode: state.mode,
        onScreen: (state.lastList || []).slice(),
        all: sorted(state.products.slice()),
        scopeLabel: state.mode === "ltb" ? "Last-time-buy models" : one ? one.label : state.fTypes.size > 1 ? Array.from(state.fTypes).map((c) => (state.typeMap[c] || {}).label || c).join(" + ") : "All products",
        filtered, query: state.query, onCatalog: r.view !== "sites" && r.view !== "promos" && r.view !== "allocation",
        freebie: state.freebie,
      };
    },
    asOfText, tiersOf, groupOf, typeLabel, availability, hasFreebie, hasPromoDp, hasPromoSrp, fmtPrice,
    reward: (p) => state.rewards[skuKey(p.sku)] || null,
    addon: (p) => (p.sale == null ? addonFor(p) : null),
    // for the requirement matcher (js/match.js)
    dataset: (m) => (state.ds[m] ? state.ds[m].products : []),
    upgrade: (p) => upgradeInfo(p),
    priceOf, productLink, srpNow,
    openProduct: (p, m) => { location.hash = productLink(p, m); },
    placeholder: PLACEHOLDER,
    toast: (m) => toast(m),
  };

  document.addEventListener("DOMContentLoaded", init);
})();
