"""End-to-end checks for the pricelist site (run: python tools/test_site.py http://localhost:8765/).
Requires: pip install playwright openpyxl && playwright install chromium"""
import json, os, re, sys
import openpyxl
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "tools", "screenshots")
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, ok, info=""):
    results.append((name, bool(ok), info))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info else ""))

# ---------- data vs Excel ----------
wb = openpyxl.load_workbook(os.path.join(ROOT, "source", "Current Pricelist - HPNB.xlsx"), data_only=True)
ws = wb.worksheets[0]
rows = list(ws.iter_rows(values_only=True))
hi = next(i for i, r in enumerate(rows) if r and "Model" in r)
hdr = rows[hi]
xl = [dict(zip(hdr, r)) for r in rows[hi + 1:] if r and r[hdr.index("Model")]]
data = json.load(open(os.path.join(ROOT, "data", "products.json"), encoding="utf-8"))["products"]
by_model = {p["model"]: p for p in data}
check("every Excel model present", all(r["Model"].strip() in by_model for r in xl), f"{len(xl)} rows / {len(data)} products")
check("no duplicate models", len(by_model) == len(data))
check("SRP matches Excel", all(by_model[r["Model"].strip()]["srp"] == r["SRP"] for r in xl))
check("DP matches Excel", all(by_model[r["Model"].strip()]["dp"] == r["DP"] for r in xl))
check("Part number matches Excel", all(by_model[r["Model"].strip()].get("partNo") == str(r["Part Number"]).strip() for r in xl))
check("Material number matches Excel", all(by_model[r["Model"].strip()].get("matNo") == str(r["Material Number"]).strip() for r in xl))
_pdp = lambda p: p.get("promoDp") if not p.get("promoState") else (p.get("upcomingDp") if p["promoState"] == "upcoming" else p.get("endedDp"))
_grp = lambda r, g: next((v for k, v in r.items() if k and re.fullmatch(rf"group\s*{g}", str(k).strip(), re.I)), None)
def _tiers_ok(r):
    p = by_model[r["Model"].strip()]
    want = [{"group": g, "dp": _grp(r, g)} for g in "ABC" if isinstance(_grp(r, g), (int, float))] if isinstance(r.get("Promo SRP"), (int, float)) else []
    got = p.get("promoTiers") or p.get("upcomingTiers") or []
    same = len(got) == len(want) and all(a["group"] == b["group"] and abs(a["dp"] - b["dp"]) < 0.06 for a, b in zip(got, want))
    return same or (p.get("promoState") == "soldout" and not got)
check("Promo DP matches Excel", all(_pdp(by_model[r["Model"].strip()]) == r.get("Promo DP") for r in xl if "Promo DP" in r))
check("tiered promo DP (Group A/B/C) matches Excel", all(_tiers_ok(r) for r in xl), str(sum(1 for p in data if p.get("promoTiers"))))
_al = json.load(open(os.path.join(ROOT, "data", "allocation.json"), encoding="utf-8")) if os.path.exists(os.path.join(ROOT, "data", "allocation.json")) else None
if _al:
    _gr = [v for r in _al["rows"] for v in r["groups"]]
    check("allocation: every model/group has program qty and either area limits or open", all(v["qty"] > 0 and (v["open"] or len(v["areas"]) == len(_al["areas"])) for v in _gr), str(_al["count"]))
    check("allocation: areas never exceed what is left, left = qty - placed", all(v["left"] == max(0, v["qty"] - v["placed"]) and (v["open"] or sum(v["areas"]) <= v["left"] + 0) for v in _gr))
    check("allocation: no % or budget or stock published", set(_al) <= {"version", "program", "asOf", "validFrom", "validUntil", "reallocation", "reallocFrom", "areas", "groups", "count", "rows", "placements"} and "onhand" not in json.dumps(_al))
_up = [p for p in data if p.get("promoState") == "upcoming"]
check("'Don't offer yet' promos are not used as the selling price", all(p.get("promoSrp") is None and p.get("promoDp") is None and p.get("upcomingSrp") for p in _up), str(len(_up)))
check("Type matches Excel", all(by_model[r["Model"].strip()]["type"] == r["Type"].strip() for r in xl))
img_ok = all(all(im["sourceFile"].startswith(p["model"] + " - ") or (p.get("partNo") and im["sourceFile"].upper().startswith(p["partNo"].upper() + " - ")) for im in p["images"]) for p in data)
check("images only assigned by exact model name (or its part number)", img_ok)
check("every image file exists", all(os.path.exists(os.path.join(ROOT, im[k])) for p in data for im in p["images"] for k in ("src", "thumb")))
check("all asset paths relative", all(not re.match(r"^(/|https?:)", im["src"]) for p in data for im in p["images"]))
# promos.json "hidePromoPrices": the site shows regular prices only, so the page checks below use data without promo fields
HIDE_PROMO = bool(json.load(open(os.path.join(ROOT, "data", "promos.json"), encoding="utf-8")).get("hidePromoPrices"))
if HIDE_PROMO:
    for _p in data:
        for _k in ("promoSrp", "promoDp", "promoTiers", "upcomingSrp", "upcomingDp", "upcomingTiers", "endedSrp", "endedDp", "promoState"):
            _p.pop(_k, None)

# price bands use the price customers pay now: Promo SRP when it is below SRP
eff = lambda p: p["promoSrp"] if isinstance(p.get("promoSrp"), (int, float)) and p["promoSrp"] < p["srp"] else p["srp"]

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    pg = ctx.new_page()
    bad = []
    pg.on("response", lambda r: bad.append(r.url) if r.status >= 400 else None)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector(".card")
    count = lambda: pg.locator("#products > article").count()
    check("renders all products", count() == len(data), str(count()))
    pg.screenshot(path=f"{SHOTS}/desktop-grid.png", full_page=False)

    def search(q):
        pg.fill("#search", q); pg.wait_for_timeout(250)
        return [pg.locator("#products > article").nth(i).get_attribute("data-id") for i in range(count())]
    r = search("14-kb0105TU"); check("search exact SKU", r == ["14-kb0105tu"], str(r))
    r = search("kb0105"); check("search partial SKU", r == ["14-kb0105tu"], str(r))
    r = search("Ultra 7"); exp = sorted(p["id"] for p in data if "Ultra 7" in (p.get("cpu") or ""))
    check("search 'Ultra 7'", sorted(r) == exp and len(exp) > 0, f"{len(r)} results")
    r = search("ryzen"); check("search 'ryzen'", len(r) == sum(1 for p in data if p.get("cpuBrand") == "AMD"), str(len(r)))
    r = search("OmniBook 5 Flip"); check("search product name", len(r) == 1, str(r))
    r = search("zzzz-nothing"); check("empty state shown", pg.is_visible("#emptyState") and r == [])
    search("")

    # filters
    def tick(group, val, on=True):
        box = pg.locator(f'#filters input[data-group="{group}"][value="{val}"]')
        if box.is_checked() != on:
            box.locator("xpath=..").click()
        pg.wait_for_timeout(120)
    tick("cpu", "Intel")
    exp = [p for p in data if p.get("cpuBrand") == "Intel"]
    check("CPU Intel filter", count() == len(exp), f"{count()} vs {len(exp)}")
    tick("cpu", "Intel", False); tick("cpu", "AMD")
    exp = [p for p in data if p.get("cpuBrand") == "AMD"]
    check("CPU AMD filter", count() == len(exp), f"{count()} vs {len(exp)}")
    tick("cpu", "AMD", False)
    tick("price", "60000")
    exp = [p for p in data if 60000 <= eff(p) <= 69999]
    check("price band 60k-69,999", count() == len(exp), f"{count()} vs {len(exp)}")
    tick("price", "60000", False); tick("price", "100000plus")
    exp = [p for p in data if p["srp"] >= 100000]
    check("price band 100k+", count() == len(exp), f"{count()} vs {len(exp)}")
    tick("price", "100000plus", False)
    tick("type", "Omnibook 3"); tick("cpu", "Intel"); tick("price", "60000")
    exp = [p for p in data if p["type"] == "Omnibook 3" and p.get("cpuBrand") == "Intel" and 60000 <= eff(p) <= 69999]
    check("combined Type+CPU+Price", count() == len(exp) and len(exp) > 0, f"{count()} vs {len(exp)}")
    check("result count text", str(len(exp)) in pg.inner_text("#resultCount"))
    pg.click("#clearFilters"); pg.wait_for_timeout(150)
    check("clear filters", count() == len(data))

    # type tabs
    types = json.load(open(os.path.join(ROOT, "data", "types.json"), encoding="utf-8"))
    for t in types:
        pg.click(f'.nav-link[data-nav="{t["code"]}"]'); pg.wait_for_timeout(150)
        n = sum(1 for p in data if p["type"] == t["code"])
        ok = count() == n and pg.inner_text("#catTitle") == t["label"]
        check(f"type tab {t['code']}", ok, f"{count()} vs {n}")
    pg.click('.nav-link[data-nav="all"]'); pg.wait_for_timeout(150)

    # view switch keeps filters, remembered in session
    pg.fill("#search", "OmniBook X"); pg.wait_for_timeout(200)
    n_before = count()
    pg.click('.vt-btn[data-view="list"]'); pg.wait_for_timeout(150)
    check("list view keeps search", pg.locator("#products.list .row").count() == n_before)
    pg.screenshot(path=f"{SHOTS}/desktop-list.png")
    pg.reload(); pg.wait_for_selector("#products > article")
    check("view remembered in session", "list" in pg.get_attribute("#products", "class"))
    pg.click('.vt-btn[data-view="grid"]'); pg.fill("#search", ""); pg.wait_for_timeout(150)

    # details + gallery
    pg.locator('.card [data-open="14-kb0100tu"].btn').click()
    pg.wait_for_selector("#detailModal:not([hidden])")
    check("detail modal title", pg.inner_text("#dmTitle") == by_model["HP OmniBook X Flip NG AI PC 14-kb0100TU"]["model"])
    txt = pg.inner_text("#detailBody")
    _p = by_model["HP OmniBook X Flip NG AI PC 14-kb0100TU"]
    check("detail shows SRP/DP", f"₱{int(_p['srp'] + 0.5):,}" in txt and f"₱{int(_p['dp'] + 0.5):,}" in txt)
    src0 = pg.get_attribute("#gMain img", "src")
    pg.locator(".thumb").nth(2).click(); pg.wait_for_timeout(100)
    src2 = pg.get_attribute("#gMain img", "src")
    check("thumbnail switches main image", src0 != src2 and "rear-left" in src2, src2)
    pg.screenshot(path=f"{SHOTS}/desktop-detail.png")
    pg.click("#gZoom"); pg.wait_for_selector("#lightbox:not([hidden])")
    check("lightbox opens", pg.is_visible("#lbImg"))
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(80)
    check("lightbox next", "left-profile" in pg.get_attribute("#lbImg", "src"))
    pg.keyboard.press("Escape"); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    check("modal closes", pg.is_hidden("#detailModal"))
    pg.goto(BASE + "#/type/OBX/product/14-kc0081au"); pg.wait_for_selector("#detailModal:not([hidden])")
    dtxt = pg.inner_text("#detailBody")
    check("detail shows part + material number", "DU5T6PA" in dtxt and "432115036919" in dtxt)
    check("old #/type/OBX link still opens the OmniBook X Flip tab", pg.locator('.nav-link.active[data-nav="Omnibook X Flip"], .nav-link[aria-current="page"][data-nav="Omnibook X Flip"]').count() == 1)
    check("deep link to product", "14-kc0081AU" in pg.inner_text("#dmTitle"))
    pg.keyboard.press("Escape")

    # sites
    pg.click('.nav-link[data-nav="sites"]'); pg.wait_for_selector("#sitesView:not([hidden])")
    links = pg.eval_on_selector_all(".site-card a", "els => els.map(e => [e.href, e.target, e.rel])")
    exp_urls = ["https://pcb.inc.hp.com/webapp/#/ap-en?hierarchy=F&status=L&status=O",
                "https://support.hp.com/ph-en/help/service-center",
                "https://cpc2.ext.hp.com/?countries=PH"]
    check("related site URLs", [l[0] for l in links] == exp_urls, str(links))
    check("links open new tab", all(l[1] == "_blank" and "noopener" in l[2] for l in links))
    pg.screenshot(path=f"{SHOTS}/desktop-sites.png")


    # ---------- "Prices as of" stamp ----------
    _meta = json.load(open(os.path.join(ROOT, "data", "products.json"), encoding="utf-8"))
    if _meta.get("asOf"):
        pg.goto(BASE + "#/"); pg.wait_for_selector(".card"); pg.wait_for_timeout(300)
        _ab = pg.inner_text("#asOfBadge") if pg.is_visible("#asOfBadge") else ""
        check("as-of stamp in toolbar, banner and footer", "Prices as of" in _ab and _ab.split("as of ")[1] in pg.inner_text("#welcomeStats") and _ab.split("as of ")[1] in pg.inner_text("#footerMeta"), _ab)

    # ---------- Promos ----------
    promos = json.load(open(os.path.join(ROOT, "data", "promos.json"), encoding="utf-8"))
    from datetime import date as _date
    _today = _date.today().isoformat()
    active = [x for x in promos["promos"] if (not x.get("end") or x["end"] >= _today) and (not x.get("start") or x["start"] <= _today)]
    pg.goto(BASE + "#/promos"); pg.wait_for_selector("#promosGrid .promo-sub"); pg.wait_for_timeout(300)
    check("promos: Dealer Promos tab is the default", pg.inner_text("#promosTitle") == "Dealer Promos" and pg.locator(".promo-sub a.on").inner_text().startswith("Dealer Promos"))
    check("promos: dealer tab has no consumer promo cards or freebie", pg.locator(".promo-card").count() == len([x for x in active if x.get("audience") == "dealer"]) and pg.locator(".freebie-banner").count() == 0)
    dtxt = pg.inner_text("#promosGrid")
    pg.click('.promo-sub a[href="#/promos/end-user"]'); pg.wait_for_timeout(300)
    check("promos: End User Promos tab opens", "end-user" in pg.url and pg.inner_text("#promosTitle") == "End User Promos" and pg.locator(".tier-panel").count() == 0)
    txt = pg.inner_text("#promosGrid")
    active = [x for x in active if x.get("audience", "end-user") != "dealer"]
    if active:
        check("promos tab shows every active promo", pg.locator(".promo-card").count() == len(active), str(len(active)))
        for x in active:
            card = f"#promo-{x['id']}"
            ct = pg.inner_text(card)
            check(f"{x['id']}: title + period shown", x["title"] in ct and pg.locator(f"{card} .promo-period .val").inner_text().strip() != "", ct[:80])
            if x.get("url"):
                check(f"{x['id']}: official link opens in new tab", pg.get_attribute(f"{card} .promo-actions a", "href") == x["url"] and pg.get_attribute(f"{card} .promo-actions a", "target") == "_blank")
            pg.click(f"{card} .promo-zoom"); pg.wait_for_selector("#lightbox:not([hidden])")
            check(f"{x['id']}: flyer opens enlarged", x["image"].split("/")[-1] in pg.get_attribute("#lbImg", "src"))
            pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
            if x.get("mechanics"):
                pg.click(f'{card} [data-page="mechanics"]'); pg.wait_for_selector("#lightbox:not([hidden])")
                check(f"{x['id']}: mechanics page opens", x["mechanics"].split("/")[-1] in pg.get_attribute("#lbImg", "src"))
                pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
            if x.get("eligible"):
                check(f"{x['id']}: full participating list ({len(x['eligible'])})", pg.locator(f"{card} details.eligible-all li").count() == len(x["eligible"]))
            check(f"{x['id']}: flyer image file exists", all(os.path.exists(os.path.join(ROOT, x[k])) for k in ("image", "mechanics") if x.get(k)))
        check("no DTI permit line in our promo text", "Fair Trade Permit" not in pg.inner_text("#promosGrid"))
    else:
        check("ended promos are hidden automatically", pg.locator(".promo-card").count() == len(active), str(len(active)))
    check("freebie banner shown", "A08JTAA" in txt)
    pg.goto(BASE + "#/promos"); pg.wait_for_selector("#promosGrid .promo-sub"); pg.wait_for_timeout(300)
    pdps = [p for p in data if p.get("promoDp") is not None and p["promoDp"] < p["dp"] and not p.get("promoTiers") and p.get("promoSrp") is None]
    check("promos page lists Promo DP models", pg.locator(".pdp-panel:not(.addon-panel):not(.tier-panel) li").count() == len(pdps), str(len(pdps)))
    tiered = [p for p in data if p.get("promoTiers")]
    check("promos page: tiered promo DP table lists every tiered model", pg.locator(".tier-all tbody tr").count() == len(tiered), str(len(tiered)))
    if tiered:
        pg.fill("#tierFind", "villman"); pg.wait_for_timeout(150)
        check("promos page: dealer search finds the group", "Group" in pg.inner_text("#tierFindRes"), pg.inner_text("#tierFindRes"))
        pg.fill("#tierFind", "zzzz unknown dealer"); pg.wait_for_timeout(150)
        check("promos page: unknown dealer falls back to all-other-dealers group", "all other dealers" in pg.inner_text("#tierFindRes"))
    ico = pg.evaluate("[...document.querySelectorAll('link[rel~=icon]')].map(l => l.href)")
    check("favicon files exist", len(ico) >= 2 and all(os.path.exists(os.path.join(ROOT, u.split(BASE, 1)[-1])) for u in ico), str(ico))
    elig = {}
    for x in active:
        for e in x.get("eligible", []):
            if e.get("sku") and isinstance(e.get("reward"), (int, float)): elig[e["sku"]] = max(elig.get(e["sku"], 0), e["reward"])
    pg.goto(BASE + "#/"); pg.wait_for_selector(".card")
    bad_badge = []
    for p in data:
        want = elig.get(p["sku"].upper())
        loc = pg.locator(f'.card[data-id="{p["id"]}"] .promo-badge')
        got = loc.inner_text().strip() if loc.count() else None
        if (want is None) != (got is None) or (want and f"₱{want:,}" not in got):
            bad_badge.append((p["sku"], want, got))
    check("GCash badges match official eligible list", not bad_badge, str(bad_badge[:4]))
    nofree = {x["sku"].upper() for x in promos["freebie"].get("excluded", [])}
    bad_free = []
    for p in data:
        has = pg.locator(f'.card[data-id="{p["id"]}"] .freebie-line').count() == 1
        if has == (p["sku"].upper() in nofree): bad_free.append(p["sku"])
    check("freebie shown on all cards except excluded models", not bad_free, str(bad_free))
    rnd = lambda v: f"₱{int(v + 0.5):,}"
    bad_pdp = []
    for p in data:
        card = pg.locator(f'.card[data-id="{p["id"]}"]')
        has = card.locator(".price.promo-dp").count() == 1
        want = p.get("promoDp") is not None and p["promoDp"] < p["dp"] and not p.get("promoTiers")
        if p.get("promoTiers") and card.locator(".tier-strip li").count() != len(p["promoTiers"]): bad_pdp.append(p["sku"] + " tiers")
        if has != want or (want and rnd(p["promoDp"]) not in card.locator(".price.promo-dp").inner_text()):
            bad_pdp.append(p["sku"])
        if not want and rnd(p["dp"]) not in card.locator(".price.dp").inner_text():
            bad_pdp.append(p["sku"] + " dp")
    check("cards show Promo DP only where set, DP rounded to peso", not bad_pdp, str(bad_pdp))
    check("status chip on every card that has a Status", pg.locator(".card .stock").count() == sum(1 for p in data if p.get("status")))
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    pg.locator('.card[data-id="14-kf0002tu"] [data-copyspec]').click(); pg.wait_for_timeout(300)
    clip = pg.evaluate("navigator.clipboard.readText()")
    kp = next(p for p in data if p["id"] == "14-kf0002tu")
    want = [kp["model"], f"SRP: ₱{int(kp['srp'] + 0.5):,}", f"DP: ₱{int(kp['dp'] + 0.5):,}", *([f"Promo DP: ₱{int(kp['promoDp'] + 0.5):,}"] if kp.get("promoDp") and not kp.get("promoTiers") else []), *(["Promo DP by dealer group: Group A"] if kp.get("promoTiers") else []), "Availability: On hand", kp["partNo"], "Freebie"]
    check("copy button copies model, specs, SRP, DP, promo DP, availability", all(w in clip for w in want), clip)
    check("copy shows confirmation", pg.locator("#toast.show").count() == 1)
    excl = {e["sku"].upper() for e in json.load(open(os.path.join(ROOT, "data", "promos.json"), encoding="utf-8"))["freebie"]["excluded"]}
    check("models on the freebie exclusion list have no freebie",
          all(pg.locator(f'.card[data-id="{p["id"]}"] .freebie-line').count() == 0 for p in data if p["sku"].upper() in excl))
    xp = next(p for p in data if p["sku"].upper() in nofree)
    pg.click(f'.card[data-id="{xp["id"]}"] .card-media'); pg.wait_for_selector("#detailModal:not([hidden])")
    check("excluded model detail has no freebie", "A08JTAA" not in pg.inner_text("#detailBody"))
    pg.keyboard.press("Escape")
    fp = next(p for p in data if p["sku"].upper() not in nofree)
    pg.goto(BASE + "#/product/" + fp["id"]); pg.wait_for_selector("#detailModal:not([hidden])")
    check("other model detail still has freebie", "A08JTAA" in pg.inner_text("#detailBody"))
    pg.keyboard.press("Escape")
    pg.goto(BASE + "#/promos/end-user"); pg.wait_for_selector(".freebie-banner")
    check("promos banner lists excluded models", "Not included with 22 models" in pg.inner_text(".freebie-banner"))

    # ---------- On hand filter ----------
    pg.goto(BASE + "#/"); pg.wait_for_selector(".card"); pg.wait_for_timeout(300)
    _oh = [p for p in data if str(p.get("status") or "").lower().replace(" ", "") in ("onhand", "instock", "available")]
    if _oh and len(_oh) < len(data):
        check("on hand: toolbar button shown with count", pg.is_visible("#onhandToggle") and pg.inner_text("#onhandN").strip() == str(len(_oh)), pg.inner_text("#onhandN"))
        pg.click("#onhandToggle"); pg.wait_for_timeout(250)
        check("on hand: only on-hand models listed", pg.locator("#products .card").count() == len(_oh) and pg.get_attribute("#onhandToggle", "aria-pressed") == "true", str(pg.locator("#products .card").count()))
        check("on hand: chip + sidebar box checked", "On hand only" in pg.inner_text("#activeChips") and pg.is_checked('#fStock input[value="On hand"]'))
        pg.click("#onhandToggle"); pg.wait_for_timeout(250)
        check("on hand: toggling off shows all again", pg.locator("#products .card").count() == len(data))
    # ---------- Alignment + downloads ----------
    pg.goto(BASE + "#/"); pg.wait_for_selector(".card"); pg.wait_for_timeout(300)
    rows_y = pg.evaluate("""() => { const g = {}; document.querySelectorAll('#products .card').forEach(c => {
        const t = Math.round(c.getBoundingClientRect().top); const p = c.querySelector('.prices').getBoundingClientRect(); const b = c.querySelector('.card-actions').getBoundingClientRect();
        (g[t] = g[t] || []).push([Math.round(p.top), Math.round(b.top)]); }); return Object.values(g); }""")
    misaligned = [r for r in rows_y if len(set(x[0] for x in r)) > 1 or len(set(x[1] for x in r)) > 1]
    check("grid: prices and buttons line up across each row", not misaligned, str(misaligned[:2]))
    pg.goto(BASE + "#/type/Omnibook%203"); pg.wait_for_selector(".card"); pg.wait_for_timeout(200)
    rows_y = pg.evaluate("""() => { const g = {}; document.querySelectorAll('#products .card').forEach(c => {
        const t = Math.round(c.getBoundingClientRect().top); const p = c.querySelector('.prices').getBoundingClientRect();
        (g[t] = g[t] || []).push([Math.round(p.top), Math.round(p.height)]); }); return Object.values(g); }""")
    check("grid: promo DP price block same height as regular", all(len(set(tuple(x) for x in r)) == 1 for r in rows_y), str(rows_y))
    db = pg.locator("#downloadOpen").bounding_box()
    check("download button visible in toolbar", db and db["width"] > 80 and db["y"] < 900, str(db))
    import zipfile, io
    got = {}
    for fmt in ("pdf-list", "pdf-catalog", "xlsx", "xlsx-photos"):
        pg.click("#downloadOpen"); pg.wait_for_selector("#dlModal:not([hidden])")
        with pg.expect_download(timeout=60000) as dl:
            pg.click(f'.dl-format[data-format="{fmt}"]')
        path = dl.value.path(); data_ = open(path, "rb").read(); got[fmt] = (dl.value.suggested_filename, data_)
        pg.keyboard.press("Escape")
    check("downloads: all four files created", all(len(v[1]) > 3000 for v in got.values()), str({k: len(v[1]) for k, v in got.items()}))
    check("downloads: PDFs are PDFs", got["pdf-list"][1][:4] == b"%PDF" and got["pdf-catalog"][1][:4] == b"%PDF")
    check("downloads: file names say scope + copy", got["xlsx"][0].startswith("HP Pricelist - OmniBook 3 - Dealer"), got["xlsx"][0])
    wbx = openpyxl.load_workbook(io.BytesIO(got["xlsx"][1]))
    wsx = wbx.worksheets[0]
    hdrs = [c.value for c in wsx[5]]
    om3 = [p for p in data if p["type"] == "Omnibook 3"]
    rowsx = [dict(zip(hdrs, [c.value for c in r])) for r in wsx.iter_rows(min_row=6) if r[0].value]
    check("excel: rows = models on screen", len(rowsx) == len(om3), f"{len(rowsx)} vs {len(om3)}")
    _tc = lambda p: next((t["dp"] for t in p["promoTiers"] if t["group"] == "C" and t["dp"] < p["dp"] - 0.5), None)
    check("excel: SRP/DP/Promo DP rounded and correct (default Group C file)", all(
        rx["SRP"] == round(p["srp"]) and rx["DP"] == round(p["dp"] + 0.0001) and (rx.get("Promo DP") == (round(_tc(p)) if _tc(p) is not None else None) if p.get("promoTiers") else rx.get("Promo DP") == (round(p["promoDp"]) if p.get("promoDp") else None)) and "Promo DP Group A" not in rx
        for rx, p in zip(rowsx, om3)), str(rowsx[:1]))
    check("excel with photos: images embedded", sum(1 for n in zipfile.ZipFile(io.BytesIO(got["xlsx-photos"][1])).namelist() if n.startswith("xl/media/")) >= len(om3))
    pg.click("#downloadOpen"); pg.check('input[name="dlPrices"][value="customer"]')
    with pg.expect_download(timeout=60000) as dl:
        pg.click('.dl-format[data-format="xlsx"]')
    wsc = openpyxl.load_workbook(io.BytesIO(open(dl.value.path(), "rb").read())).worksheets[0]
    hc = [c.value for c in wsc[5]]
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    check("group C file: no other groups' prices or dealer list", "Dealer groups" not in wbx.sheetnames and not any("Group" in str(h) for h in hdrs), str(hdrs))
    def _dl_group(g):
        pg.click("#downloadOpen"); pg.wait_for_selector("#dlModal:not([hidden])")
        pg.check('input[name="dlPrices"][value="dealer"]'); pg.wait_for_timeout(100)
        pg.check(f'input[name="dlTier"][value="{g}"]')
        with pg.expect_download(timeout=60000) as d:
            pg.click('.dl-format[data-format="xlsx"]')
        n = d.value.suggested_filename; w = openpyxl.load_workbook(io.BytesIO(open(d.value.path(), "rb").read())); pg.keyboard.press("Escape"); return n, w
    if not HIDE_PROMO:
        pg.click("#downloadOpen"); pg.wait_for_selector("#dlModal:not([hidden])"); pg.check('input[name="dlPrices"][value="customer"]'); _hid = pg.is_hidden("#dlTier"); pg.check('input[name="dlPrices"][value="dealer"]')
        check("download dialog: dealer group picker on dealer copy only", pg.is_visible("#dlTier") and _hid); pg.keyboard.press("Escape")
        nB, wB = _dl_group("B")
        hB = [c.value for c in wB.worksheets[0][5]]; rB = [dict(zip(hB, [c.value for c in r])) for r in wB.worksheets[0].iter_rows(min_row=6) if r[0].value]
        _tb = lambda p: next((t["dp"] for t in p["promoTiers"] if t["group"] == "B"), None)
        check("group B file: Promo DP = Group B price, name says Group B", "Group B" in nB and all((rx.get("Promo DP") == round(_tb(p)) if p.get("promoTiers") and _tb(p) < p["dp"] - 0.5 else True) for rx, p in zip(rB, om3)) and "Dealer groups" not in wB.sheetnames, nB)
        nAll, wAll = _dl_group("all")
        check("all-groups file: A/B/C columns + Dealer groups sheet, marked internal", "INTERNAL" in nAll and "Dealer groups" in wAll.sheetnames and any("Group A" in str(c.value) for c in wAll.worksheets[0][5]), nAll)
        pg.click("#downloadOpen"); pg.wait_for_selector("#dlModal:not([hidden])"); pg.check('input[name="dlTier"][value="C"]'); pg.keyboard.press("Escape")
    else:
        pg.click("#downloadOpen"); pg.wait_for_selector("#dlModal:not([hidden])")
        check("promo prices hidden: no dealer-group picker in downloads", pg.is_hidden("#dlTier")); pg.keyboard.press("Escape")
    check("customer copy: no DP / Promo DP / material no.", "SRP" in hc and not any(h in hc for h in ("DP", "Promo DP", "Material No.")), str(hc))
    pg.keyboard.press("Escape")

    # ---------- RAM / M.2 upgradeability (data/upgrades.json) ----------
    upg = json.load(open(os.path.join(ROOT, "data", "upgrades.json"), encoding="utf-8"))
    ltb_all = json.load(open(os.path.join(ROOT, "data", "ltb.json"), encoding="utf-8"))["products"]
    every = [p["sku"].upper() for p in data] + [p["sku"].upper() for p in ltb_all]
    check("upgrades: every pricelist + LTB model has RAM and M.2 info", all(s in upg["skus"] and upg["groups"][upg["skus"][s]].get("ram") and upg["groups"][upg["skus"][s]].get("ssd") for s in every),
          str([s for s in every if s not in upg["skus"]]))
    check("upgrades: every group cites an HP service guide", all((g["url"].startswith("https://kaas.hpcloud.hp.com/") and g["docPN"]) or (not g.get("docPN") and g["url"].startswith("https://www.hp.com/")) for g in upg["groups"].values()))
    pg.goto(BASE + "#/product/14-kb0105tu"); pg.wait_for_selector("#detailModal:not([hidden])")
    dtu = pg.inner_text("#detailBody")
    check("upgrades: shown under Specifications", "RAM upgradeability" in dtu and "M.2 SSD slots" in dtu and "Soldered / Not upgradeable" in dtu)
    pg.keyboard.press("Escape")

    # ---------- new models, Order basis, OmniBook 7 tab ----------
    check("every product has 4 photos", all(len(p.get("images", [])) == 4 for p in data), [p["sku"] for p in data if len(p.get("images", [])) != 4])
    _rank = ["HP 15", "Omnibook 3", "Omnibook 5", "Omnibook 5 Flip", "Omnibook 7", "Omnibook X", "Omnibook X Flip", "Omnibook Ultra", "Probook"]
    _want = "|".join(["all"] + [t for t in _rank if any(p["type"] == t for p in data)])
    check("model tabs follow the series order (only series on the pricelist)", pg.evaluate("[...document.querySelectorAll('#navList a')].map(a=>a.dataset.nav).join('|')") == _want, _want)
    ups = json.load(open(os.path.join(ROOT, "data", "upgrades.json"), encoding="utf-8"))
    check("RAM/M.2 info for every pricelist model", all(p["sku"].upper() in ups["skus"] for p in data))
    pg.goto(BASE + "#/type/Omnibook%207"); pg.wait_for_timeout(600)
    check("Order basis status shown", pg.locator(".card .stock.lvl-order").count() == sum(1 for p in data if (p.get("status") or "").lower().replace(" ", "") == "orderbasis"))
    # ---------- light / dark mode ----------
    start = pg.evaluate("document.documentElement.dataset.theme")
    check("theme set before paint", start in ("light", "dark"))
    pg.locator("#themeToggle").click(); pg.wait_for_timeout(200)
    flipped = pg.evaluate("document.documentElement.dataset.theme")
    check("theme toggle switches mode", flipped != start and flipped in ("light", "dark"))
    pg.reload(); pg.wait_for_timeout(800)
    check("theme choice remembered", pg.evaluate("document.documentElement.dataset.theme") == flipped)
    if flipped != "dark":
        pg.locator("#themeToggle").click(); pg.wait_for_timeout(200)
    bg = pg.evaluate("getComputedStyle(document.querySelector('.card')).backgroundColor")
    check("dark mode: cards are dark", bg not in ("rgb(255, 255, 255)",), bg)
    check("dark mode: Iontech logo uses light wordmark", pg.locator(".site-header .logo-iontech-dark").is_visible() and not pg.locator(".site-header .logo-iontech-light").is_visible())
    pg.locator("#themeToggle").click(); pg.wait_for_timeout(200)
    pg.evaluate("localStorage.removeItem('hppl-theme')")
    pg.goto(BASE + "#/"); pg.wait_for_timeout(600)

    # ---------- Promo SRP + promo note (Excel "Promo SRP" / "Comments") ----------
    ps = [p for p in data if eff(p) != p["srp"]]
    pg.goto(BASE + "#/"); pg.wait_for_timeout(500)
    check("promo SRP: shown on every promo model", pg.locator("#products .card .price.promo-srp").count() == len(ps), str(len(ps)))
    check("promo SRP: values match Excel", all(f"{p['promoSrp']:,}" in pg.inner_text(f'.card[data-id="{p["id"]}"] .price.promo-srp') for p in ps))
    check("promo note shown", all((not p.get("note")) or p["note"] in pg.inner_text(f'.card[data-id="{p["id"]}"]') for p in ps))
    pg.goto(BASE + "#/promos"); pg.wait_for_timeout(500)
    check("promo SRP: listed on Promos page", (pg.locator(".tier-all .psrp").count() == len([p for p in ps if p.get("promoTiers")]) and pg.locator(".psrp-panel li").count() == 0) if any(p.get("promoTiers") for p in data) else pg.locator(".psrp-panel li").count() == len(ps))
    pg.goto(BASE + "#/"); pg.wait_for_timeout(300)

    # ---------- Match specs (requirement matcher) ----------
    pg.goto(BASE + "#/"); pg.wait_for_selector(".card"); pg.wait_for_timeout(300)
    check("match: button in toolbar", pg.is_visible("#matchOpen"))
    pg.click("#matchOpen"); pg.wait_for_selector("#mtModal:not([hidden])")
    pg.click("#mtSample"); pg.wait_for_selector(".mt-card")
    req = pg.evaluate("() => { const n = HPMatch.get().nb; return { cpu: n.cpu && n.cpu.info.cls, ram: n.ram && n.ram.gb, sto: n.storage && n.storage.gb, size: n.size, os: n.os, w: n.warranty && n.warranty.years, qty: HPMatch.get().qty, bud: HPMatch.get().budget }; }")
    check("match: example requirement read", req == {"cpu": "Core Ultra 5", "ram": 16, "sto": 512, "size": 14, "os": "Windows 11 Pro", "w": 3, "qty": 20, "bud": {"amount": 1500000, "per": "total"}}, str(req))
    check("match: top cards with match % shown", pg.locator(".mt-card").count() >= 3 and pg.locator(".mt-card .mt-score").count() >= 3)
    ltb_data = json.load(open(os.path.join(ROOT, "data", "ltb.json"), encoding="utf-8"))["products"]
    n_all = len(data) + len(ltb_data)
    check("match: every laptop ranked (pricelist + LTB)", pg.evaluate("HPMatch.results().length") == n_all, str(pg.evaluate("HPMatch.results().length")))
    cases = {
        "Laptop, Intel Core i5 or Ryzen 5, 8GB RAM, 512GB SSD, 15.6 inch FHD, Windows 11 Home, MS Office, 2 years onsite warranty, 30 units, ABC Php 1,800,000":
            lambda r: r[0]["sku"].startswith("15-") and r[0]["pct"] == 100,
        "Copilot+ PC, Core Ultra 7, 32GB RAM, 1TB SSD, 14\" OLED touch, 2-in-1 convertible, IR camera":
            lambda r: r[0]["pct"] == 100 and r[0]["flip"],
        "Intel Core Ultra 5, 16GB, 256GB SSD, 14 inch WUXGA, Windows 11 Pro, RJ-45, fingerprint reader, backlit keyboard":
            lambda r: r[0]["sku"] == "BQ5B1PT" and "Memory:fix" in r[0]["rows"],
    }
    for txt, ok in cases.items():
        r = pg.evaluate("t => HPMatch.runText(t).then(() => HPMatch.results().slice(0, 3).map(x => ({ sku: x.p.sku, pct: Math.round(x.score * 100), flip: x.a.flip, rows: x.rows.map(r => r.label + ':' + r.st).join('|') })))", txt)
        check(f"match: {txt[:48]}…", ok(r), str(r[:2])[:300])
    pg.evaluate("t => HPMatch.runText(t)", "14 inch laptop, 16GB RAM, weight 1.5 kg max")
    unk = pg.evaluate("() => HPMatch.results().find(x => x.p.sku === '14-hm0072AU').rows.filter(r => r.k === 'kg').map(r => r.st)")
    check("match: unknown specs shown as Not listed (never guessed)", unk == ["unknown"], str(unk))
    for fmt in ("xlsx", "pdf"):
        with pg.expect_download() as d:
            pg.click(f'[data-compx="{fmt}"]')
        check(f"match: compliance sheet {fmt}", d.value.suggested_filename.startswith("Iontech Compliance Sheet") and d.value.suggested_filename.endswith(fmt))
    # reading a PDF file (pdf.js, bundled)
    try:
        from reportlab.pdfgen import canvas as _cv
        fx = os.path.join(SHOTS, "rfq-test.pdf"); c = _cv.Canvas(fx); yy = 800
        for line in ["Request for Quotation - Laptops (qty 40)", "Processor: AMD Ryzen 5 or Intel Core i5 equivalent", "RAM: 8GB", "SSD: 512GB", 'Screen: 15.6" Full HD', "OS: Windows 11 Home", "Budget per unit: Php 58,000"]:
            c.drawString(60, yy, line); yy -= 22
        c.save()
        pg.set_input_files("#mtFile", fx)
        pg.wait_for_function("() => /RAM: 8GB/.test(document.querySelector('#mtText').value) && !document.querySelector('#mtDrop').classList.contains('busy')", timeout=60000)
        pg.wait_for_timeout(500)
        q = pg.evaluate("() => { const R = HPMatch.get(); return [R.qty, R.budget && R.budget.amount, R.nb.ram && R.nb.ram.gb, R.nb.size]; }")
        check("match: reads a PDF requirement", q == [40, 58000, 8, 15.6], str(q))
    except ImportError:
        pass
    pg.click('.mt-card [data-mtview]'); pg.wait_for_timeout(500)
    check("match: View details opens the product", pg.is_visible("#detailModal") and "/product/" in pg.evaluate("location.hash"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.goto(BASE + "#/finder"); pg.wait_for_timeout(300)
    check("match: link on Find a laptop page", pg.is_visible(".finder-match [data-matchopen]"))
    check("match: no JS errors", not errs, str(errs[:3]))

    # ---------- welcome banner ----------
    pg.goto(BASE + "#/"); pg.wait_for_timeout(700)
    _spot = json.load(open(os.path.join(ROOT, "data", "spotlight.json"), encoding="utf-8")) if os.path.exists(os.path.join(ROOT, "data", "spotlight.json")) else None
    _spot_on = bool(_spot and _spot.get("active"))
    hero = [p for p in data if p.get("partNo") == "BQ5B1PT"]
    if _spot_on:
        _ids = [c["id"] for c in _spot["colors"] if any(p["id"] == c["id"] and p.get("images") for p in data)]
        check("spotlight: shown on home page instead of the regular banner", pg.is_visible("#spot") and not pg.is_visible(".welcome-grid"))
        check("spotlight: one photo per colour", pg.locator("#spot .spot-pick img").count() == len(_ids) >= 2, str(len(_ids)))
        _fam = [p for p in data if p["type"] == _spot["type"]]
        _min = min((p.get("promoSrp") if p.get("promoSrp") is not None and p["promoSrp"] < p["srp"] else p["srp"]) for p in _fam)
        check("spotlight: 'From' price is the lowest SRP in the series", f"{_min:,.0f}" in pg.inner_text(".spot-price"), pg.inner_text(".spot-price"))
        pg.click('.spot-pick[data-i="1"]'); pg.wait_for_timeout(200)
        _c1 = _spot["colors"][1]; _p1 = next(p for p in data if p["id"] == _c1["id"])
        check("spotlight: picking a colour shows its SKU and stock", _c1["name"] in pg.inner_text("#spotSel") and _p1["sku"] in pg.inner_text("#spotSel") and pg.get_attribute('.spot-pick[data-i="1"]', "aria-pressed") == "true")
        check("spotlight: CTA opens the series tab", pg.get_attribute(".spot-btn.dark", "href") == "#/type/" + _spot["type"].replace(" ", "%20"))
        if (_spot.get("secondary") or {}).get("active"):
            check("banner switch: one banner at a time (OmniBook 5 first)", pg.is_visible("#spotPanel-kudle") and not pg.is_visible("#spotPanel-rtx") and pg.evaluate("document.body.dataset.skin") == "kudle")
            pg.click("#spotTab-rtx"); pg.wait_for_timeout(250)
            _st = [p for p in data if p["type"] == _spot["secondary"]["type"]]
            check("banner switch: RTX banner + background, one price row per model", pg.is_visible("#spotPanel-rtx") and not pg.is_visible("#spotPanel-kudle") and pg.evaluate("document.body.dataset.skin") == "rtx" and pg.locator(".spot2-tier").count() == len(_st), str(len(_st)))
            check("banner switch: limited-units badge, no unit counts", "Limited" in pg.inner_text(".spot2-badge") and not re.search(r"\d+\s*units", pg.inner_text("#spotPanel-rtx"), re.I))
            pg.goto(BASE + "#/type/Omnibook%205"); pg.wait_for_timeout(300)
            check("skin: other series pages use the pastel background", pg.evaluate("document.body.dataset.skin") == "kudle")
            pg.goto(BASE + "#/type/" + _spot["secondary"]["type"].replace(" ", "%20")); pg.wait_for_timeout(300)
            check("skin: OmniBook Ultra page uses the RTX background", pg.evaluate("document.body.dataset.skin") == "rtx")
            pg.goto(BASE + "#/"); pg.wait_for_timeout(300)
            pg.click("#spotTab-kudle"); pg.wait_for_timeout(250)
            check("banner switch: back to OmniBook 5 restores pastel", pg.evaluate("document.body.dataset.skin") == "kudle" and pg.is_visible("#spotPanel-kudle"))
        check("spotlight: no unit counts in public data", not any(re.search(r"\d+\s*units?", str(p.get("status") or ""), re.I) for p in data))
    else:
        check("welcome: banner shown on home page", pg.is_visible("#welcome") and pg.locator("#welcomeStage img").count() >= 1)
    if hero:
        if _spot_on:
            pg.goto(BASE + "#/product/bq5b1pt"); pg.wait_for_selector("#detailModal:not([hidden])")
            ht = pg.inner_text("#detailBody")
        else:
            ht = pg.inner_text("#welcomeStage")
        if not _spot_on: check("hero: ProBook 4 G1i featured", pg.get_attribute(".hero-spot", "href") == "#/product/bq5b1pt" and "ProBook 4 G1i" in ht, ht[:80])
        _hp = hero[0].get("promoSrp") if hero[0].get("promoSrp") is not None and hero[0]["promoSrp"] < hero[0]["srp"] else hero[0]["srp"]
        _promos = json.load(open(os.path.join(ROOT, "data", "promos.json"), encoding="utf-8"))
        _addon = next((a for a in _promos.get("addons", []) if a.get("partNo") == "BQ5B1PT"), None)
        check("hero: current SRP (+ upgrade offer only when one is set)", f"{_hp:,.0f}" in ht and (_spot_on or ("upgrade" in ht) == bool(_addon)), ht[:200])
        check("hero: Wolf Security Sure features", all(x in ht for x in ("Sure Start", "Sure Sense", "Sure Click", "Sure Run", "Sure Recover", "Sure Admin")))
        if not _spot_on: pg.click(".hero-spot"); pg.wait_for_selector("#detailModal:not([hidden])")
        dt = pg.inner_text("#detailBody")
        check("hero opens ProBook detail", "BQ5B1PT" in dt)
        check("detail: Wolf Security section lists 6 Sure features", pg.locator(".wolf-list li").count() == 6)
        check("detail: upgrade box only when an offer is set", (pg.locator(".addon-box").count() == 1) == bool(_addon))
        _kv = [k for k in _promos.get("modelKVs", []) if k.get("partNo") == "BQ5B1PT"]
        if _kv:
            check("detail: ProBook KV shown for sales reference", pg.locator(".kv-ref .kv-thumb img").count() == len(_kv) and os.path.exists(os.path.join(ROOT, _kv[0]["image"])))
            pg.click(".kv-thumb"); pg.wait_for_selector("#lightbox:not([hidden])")
            check("detail: KV opens full size", _kv[0]["image"] in pg.get_attribute("#lbImg", "src"))
            pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
            check("detail: closing KV keeps the details open", pg.is_visible("#detailModal"))
        check("detail: HP spec sheet table", "HP spec sheet" in dt and "Intel® Wi-Fi 6E AX211" in dt and "MIL-STD 810H" in dt)
        check("detail: RAM upgradeability from service guide", "P23957-001" in dt)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        pg.goto(BASE + "#/promos/"); pg.wait_for_timeout(400)
        check("promos: upgrade offer panel matches promos.json", pg.locator(".addon-panel li").count() == (1 if _addon else 0))
        pg.goto(BASE + "#/"); pg.wait_for_timeout(500)
    check("welcome: shows model count", f"{len(data)} models" in pg.inner_text("#welcomeStats"))
    check("welcome: images loaded", pg.eval_on_selector_all("#spot img" if _spot_on else "#welcomeStage img", "els => els.every(e => e.complete && e.naturalWidth > 0)"))
    pg.goto(BASE + "#/type/Omnibook%203"); pg.wait_for_timeout(500)
    check("welcome: hidden on model tabs", not pg.is_visible("#welcome") and pg.is_visible("#catTitle"))
    pg.goto(BASE + "#/"); pg.wait_for_timeout(500)

    # ---------- what changed (data/changes.json) ----------
    chg = json.load(open(os.path.join(ROOT, "data", "changes.json"), encoding="utf-8"))
    keys = {(p.get("partNo") or p["model"]).upper() for p in data}
    ev = [e for e in chg["main"]["events"] if not (HIDE_PROMO and re.match(r"(promo|upcoming|ended)", e.get("field") or "", re.I))]
    check("changes: every event points at a real model", all(e["key"] in keys for e in ev if e["kind"] != "removed" and e["key"] not in {x["key"] for x in ev if x["kind"] == "removed"}))
    import datetime as _dt
    cutoff = (_dt.date.today() - _dt.timedelta(days=chg.get("windowDays", 14))).isoformat()
    n_new = len({e["key"] for e in ev if e["kind"] == "new" and e["date"] >= cutoff})
    n_any = len({e["key"] for e in ev if e["kind"] != "removed" and e["date"] >= cutoff})
    check("changes: New badge on each new model", pg.locator("#products .card .chg-new").count() == n_new, str(n_new))
    if n_any:
        pg.click("#spotNew" if _spot_on else "#welcomeNew"); pg.wait_for_timeout(500)
        check("changes: What's new button filters to changed models", count() == n_any, f"{count()} vs {n_any}")
        check("changes: filter chip shown", pg.locator("#activeChips .chip[data-g=chg]").count() >= 1)
        pg.click("#clearFilters"); pg.wait_for_timeout(300)
        k = next(e for e in ev if e["kind"] != "removed" and e["date"] >= cutoff)
        pid = next(p["id"] for p in data if (p.get("partNo") or p["model"]).upper() == k["key"])
        pg.goto(BASE + "#/product/" + pid); pg.wait_for_selector("#detailModal:not([hidden])")
        check("changes: product details list recent changes", "Recent changes" in pg.inner_text("#detailBody"))
        pg.keyboard.press("Escape")
    check("changes: build script keeps history", os.path.exists(os.path.join(ROOT, "tools", "changes.py")))

    # ---------- Find a laptop ----------
    pg.goto(BASE + "#/finder/b=100000&u=office&m=ram16,touch"); pg.wait_for_selector("#finderResults .fr, #finderResults .fr-empty")
    check("finder: page opens from the header button", pg.is_visible(".header-finder") and pg.is_visible("#finderView"))
    res = pg.eval_on_selector_all("#finderResults .fr:not(.fr-alt)", "els => els.map(e => e.querySelector('[data-fopen]').dataset.fopen)")
    byid = {p["id"]: p for p in data}
    ok = res and all(byid[i]["srp"] <= 100000 and "touch" in (byid[i].get("display", "") + byid[i].get("displayShort", "")).lower() and int(re.search(r"(\d+)\s*GB", byid[i]["ram"]).group(1)) >= 16 for i in res)
    check("finder: every match meets budget and must-haves", bool(ok), str(res))
    exp = [p["id"] for p in data if p["srp"] <= 100000 and "touch" in (p.get("display", "") + p.get("displayShort", "")).lower() and int(re.search(r"(\d+)\s*GB", p["ram"]).group(1)) >= 16]
    check("finder: no qualifying model is left out", sorted(res) == sorted(exp) or pg.locator("#frMore").count() == 1, f"{len(res)} vs {len(exp)}")
    check("finder: top pick highlighted with reasons", pg.locator(".fr-top .fr-ribbon").count() == 1 and pg.locator(".fr-top .fr-why li.ok").count() >= 3)
    pg.locator(".fr-top [data-fopen]").last.click(); pg.wait_for_selector("#detailModal:not([hidden])")
    check("finder: View Details opens the product", pg.is_visible("#detailModal") and "/finder/" in pg.evaluate("location.hash"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    check("finder: closing details keeps the search", pg.evaluate("location.hash").startswith("#/finder/b=100000") and pg.locator("#finderResults .fr").count() > 0)
    pg.goto(BASE + "#/finder/b=50000&m=oled"); pg.wait_for_timeout(500)
    alts = pg.eval_on_selector_all(".fr-alt", "els => els.map(e => e.querySelectorAll('.fr-why li.miss').length)")
    check("finder: impossible request shows close alternatives (one miss each)", pg.locator(".fr-empty").count() == 1 and all(n == 1 for n in alts))
    pg.goto(BASE + "#/finder"); pg.wait_for_timeout(300)
    pg.click('[data-use="ai"]'); pg.click('[data-must="copilot"]'); pg.wait_for_timeout(300)
    check("finder: choices update the address (shareable)", "u=ai" in pg.evaluate("location.hash") and "copilot" in pg.evaluate("location.hash"))
    tops = pg.eval_on_selector_all("#finderResults .fr:not(.fr-alt) [data-fopen].fr-media", "els => els.map(e => e.dataset.fopen)")
    check("finder: Copilot+ filter only keeps 40+ TOPS NPUs", tops and all(int((re.search(r"(\d+)\s*NPU", byid[i]["cpu"]) or [0, 0])[1]) >= 40 for i in tops), str(tops[:5]))
    pg.click(".ff-switch"); pg.wait_for_timeout(300)
    check("finder: last-time-buy deals can be included", "l=1" in pg.evaluate("location.hash"))
    pg.click("#ffReset"); pg.wait_for_timeout(300)
    check("finder: start over clears everything", pg.evaluate("location.hash") == "#/finder" and pg.locator("#finderResults .fr:not(.fr-alt)").count() >= 8)
    check("finder: no JS errors", not errs, str(errs[:3]))
    pg.goto(BASE + "#/"); pg.wait_for_timeout(500)

    # ---------- Last-time-buy ----------
    wb2 = openpyxl.load_workbook(os.path.join(ROOT, "source", "Last-time-buy models.xlsx"), data_only=True)
    r2 = list(wb2.worksheets[0].iter_rows(values_only=True)); h2 = r2[0]
    xl2 = [dict(zip(h2, r)) for r in r2[1:] if r and r[h2.index("Model")]]
    ltb = json.load(open(os.path.join(ROOT, "data", "ltb.json"), encoding="utf-8"))["products"]
    num = lambda v: float(re.sub(r"[^0-9.]", "", str(v)))
    by2 = {p["model"]: p for p in ltb}
    check("LTB: every Excel model present, no duplicates", len(by2) == len(ltb) == len(xl2) and all(r["Model"] in by2 for r in xl2))
    lvl = lambda q: None if not isinstance(q, (int, float)) else "Sold out" if q <= 0 else "Very limited" if q <= 10 else "Limited" if q <= 30 else "On hand"
    check("LTB: sale/DP/SRP match Excel, availability label from Qty", all(num(r["Special Price"]) == by2[r["Model"]]["sale"] and num(r["DP"]) == by2[r["Model"]]["dp"]
          and num(r["SRP"]) == by2[r["Model"]]["srp"] and (lvl(r["Qty"]) if "Qty" in r else r.get("Availability")) == by2[r["Model"]].get("availability") for r in xl2))
    check("LTB: public source Excel has no quantity column or extra sheets", "Qty" not in h2 and len(wb2.worksheets) == 1)
    check("LTB: actual quantities are not published", all("qty" not in p for p in ltb) and '"qty"' not in open(os.path.join(ROOT, "data", "ltb.json"), encoding="utf-8").read())
    check("LTB: specs text preserved", all(by2[r["Model"]]["specsRaw"] == r["Specs"] for r in xl2))
    check("LTB: images only by exact model name", all(im["sourceFile"].startswith(p["model"] + " - ") for p in ltb for im in p.get("images", [])))
    pg.goto(BASE + "#/ltb"); pg.wait_for_selector(".ltb-card")
    check("LTB tab renders all models", pg.locator(".ltb-card").count() == len(ltb))
    ltxt = pg.inner_text("#main")
    check("LTB: availability disclaimer shown", "check with their account manager for actual availability" in ltxt)
    check("LTB: no unit counts on page", not re.search(r"\d+ units?\b", ltxt) and "units available" not in ltxt)
    check("LTB: badge + sale price on every card", pg.locator(".ltb-card .ltb-badge").count() == len(ltb) and pg.locator(".ltb-card .sale-box").count() == len(ltb))
    first = pg.locator(".ltb-card").first
    check("LTB: first sale price visible without scrolling (desktop)", first.locator(".sale-box").bounding_box()["y"] < 900)
    fs = pg.eval_on_selector(".ltb-card .sale-box .val", "e => parseFloat(getComputedStyle(e).fontSize)")
    fdp = pg.eval_on_selector(".ltb-card .was", "e => parseFloat(getComputedStyle(e).fontSize)")
    check("LTB: sale price is the most prominent price", fs > fdp * 1.6, f"{fs} vs {fdp}")
    tick("cpu", "AMD")
    check("LTB: CPU filter", count() == sum(1 for p in ltb if p.get("cpuBrand") == "AMD"))
    tick("cpu", "AMD", False); tick("type", "Pav")
    check("LTB: type filter", count() == sum(1 for p in ltb if p["type"] == "Pav"))
    tick("type", "Pav", False); tick("price", "50000")
    check("LTB: price band uses sale price", count() == sum(1 for p in ltb if 50000 <= p["sale"] < 60000))
    pg.click("#clearFilters"); pg.wait_for_timeout(100)
    r = search("fp0061"); check("LTB: search", r == ["ltb-14-fp0061tu"], str(r)); search("")
    pg.click('.vt-btn[data-view="list"]'); pg.wait_for_timeout(100)
    check("LTB: list view", pg.locator("#products.list .ltb-row").count() == len(ltb))
    pg.click('.vt-btn[data-view="grid"]')
    pg.locator('.ltb-card[data-id="ltb-14-fe0028qu"] .btn[data-open]').click(); pg.wait_for_selector("#detailModal:not([hidden])")
    dt = pg.inner_text("#detailBody")
    check("LTB detail: sale, DP, SRP, stock, material no.", all(x in dt for x in ["₱84,021", "₱86,620", "₱108,990", by2["HP-NB B14ZBPA OMNIBOOK X 14-FE0028QU"]["availability"], "432115035942", "account manager"]))
    check("LTB detail: silhouette when no photo", "laptop-placeholder" in pg.get_attribute("#gallery img", "src"))
    pg.keyboard.press("Escape")
    _lp = max((p for p in by2.values() if len(p.get("images", [])) > 1), key=lambda p: len(p["images"]), default=None)
    if _lp:
        pg.goto(BASE + "#/ltb/product/" + _lp["id"]); pg.wait_for_selector("#detailModal:not([hidden])")
        check("LTB: deep link + gallery", pg.locator(".thumb").count() == len(_lp["images"]), _lp["id"])
    pg.keyboard.press("Escape")
    pg.click('.nav-link[data-nav="all"]'); pg.wait_for_timeout(200)
    check("back to main list after LTB", count() == len(data) and pg.locator(".ltb-card").count() == 0)
    bad2 = pg.eval_on_selector_all("img", "els => els.filter(e => e.getAttribute('src') && e.complete && e.naturalWidth === 0).map(e => e.src)")
    check("no broken images (after new tabs)", not bad2, str(bad2[:3]))

    # broken images on all product images
    pg.goto(BASE + "#/"); pg.wait_for_selector(".card")
    pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(800)
    broken = pg.eval_on_selector_all("img", "els => els.filter(e => e.getAttribute('src') && e.complete && e.naturalWidth === 0).map(e => e.src)")
    check("no broken images", not broken, str(broken[:3]))
    check("no HTTP errors", not bad, str(bad[:3]))
    check("no JS errors", not errs, str(errs[:3]))
    abs_refs = pg.evaluate("""() => [...document.querySelectorAll('link[href],script[src],img[src]')]
        .map(e => e.getAttribute('href') || e.getAttribute('src')).filter(u => /^\\//.test(u))""")
    check("no root-absolute asset paths", not abs_refs, str(abs_refs))

    # mobile
    m = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    mp = m.new_page(); merr = []
    mp.on("pageerror", lambda e: merr.append(str(e)))
    mp.goto(BASE); mp.wait_for_selector(".card")
    ow = mp.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("mobile: no horizontal scroll", not ow)
    check("mobile: nav collapsed", not mp.is_visible("#primaryNav"))
    check("mobile: search full width", mp.evaluate("document.querySelector('.search').getBoundingClientRect().width") > 340)
    mp.screenshot(path=f"{SHOTS}/mobile-grid.png")
    mp.click("#menuToggle"); mp.wait_for_timeout(150)
    check("mobile: hamburger opens nav", mp.is_visible('.nav-link[data-nav="Omnibook 5"]'))
    mp.screenshot(path=f"{SHOTS}/mobile-menu.png")
    mp.click('.nav-link[data-nav="Omnibook 5"]'); mp.wait_for_timeout(200)
    check("mobile: nav closes after pick", not mp.is_visible("#primaryNav") and mp.locator("#products > article").count() == sum(1 for p in data if p["type"] == "Omnibook 5"))
    mp.click("#filtersToggle"); mp.wait_for_timeout(350)
    check("mobile: filter drawer opens", mp.is_visible("#filtersApply"))
    mp.screenshot(path=f"{SHOTS}/mobile-filters.png")
    mp.click("#filtersApply"); mp.wait_for_timeout(300)
    mp.click('.nav-link[data-nav="all"]', force=True) if mp.is_visible('.nav-link[data-nav="all"]') else mp.goto(BASE + "#/")
    mp.wait_for_timeout(200)
    mp.click('.vt-btn[data-view="list"]'); mp.wait_for_timeout(150)
    mp.screenshot(path=f"{SHOTS}/mobile-list.png")
    check("mobile list: no horizontal scroll", not mp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    mp.locator("#products .row .btn").first.click(); mp.wait_for_selector("#detailModal:not([hidden])")
    pw_ = mp.evaluate("document.querySelector('.modal-panel').scrollWidth <= document.querySelector('.modal-panel').clientWidth")
    check("mobile: detail fits width", pw_)
    s0 = mp.get_attribute("#gMain img", "src")
    box = mp.locator("#gMain").bounding_box()
    y = box["y"] + box["height"] / 2
    mp.evaluate(f"""() => {{
        const el = document.querySelector('#gMain');
        const mk = (x) => new Touch({{identifier: 1, target: el, clientX: x, clientY: {y}}});
        el.dispatchEvent(new TouchEvent('touchstart', {{touches: [mk(300)], changedTouches: [mk(300)], bubbles: true}}));
        el.dispatchEvent(new TouchEvent('touchend', {{touches: [], changedTouches: [mk(120)], bubbles: true}}));
    }}""")
    mp.wait_for_timeout(100)
    check("mobile: swipe changes image", mp.get_attribute("#gMain img", "src") != s0)
    mp.screenshot(path=f"{SHOTS}/mobile-detail.png")
    mp.locator("#detailModal .modal-panel").evaluate("e => e.scrollTop = 600"); mp.wait_for_timeout(100)
    mp.screenshot(path=f"{SHOTS}/mobile-detail-specs.png")

    mp.goto(BASE + "#/ltb"); mp.wait_for_selector(".ltb-row, .ltb-card"); mp.keyboard.press("Escape")
    mp.click('.vt-btn[data-view="grid"]'); mp.wait_for_selector(".ltb-card"); mp.evaluate("window.scrollTo(0,0)"); mp.wait_for_timeout(300)
    sb = mp.locator(".ltb-card .sale-box").first.bounding_box()
    check("mobile LTB: sale price visible on first screen", sb["y"] + sb["height"] < 844, str(sb))
    check("mobile LTB: no horizontal scroll", not mp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    mp.screenshot(path=f"{SHOTS}/mobile-ltb.png")
    mp.goto(BASE + "#/promos/end-user"); mp.wait_for_selector("#promosGrid .promo-card"); mp.wait_for_timeout(300)
    check("mobile promos: no horizontal scroll", not mp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    if active:
        cta = mp.locator(f"#promo-{active[0]['id']} .promo-actions .btn").first.bounding_box()
        check("mobile promos: CTA easy to tap", cta["height"] >= 44 and cta["width"] > 300, str(cta))
    mp.screenshot(path=f"{SHOTS}/mobile-promos.png", full_page=True)
    mp.click("#menuToggle"); mp.wait_for_timeout(150)
    check("mobile: menu has Promos + Last-time-buy", mp.is_visible('.nav-link[data-nav="promos"]') and mp.is_visible('.nav-link[data-nav="ltb"]'))
    mp.click('.nav-link[data-nav="ltb"]'); mp.wait_for_timeout(200)
    check("mobile: nav to LTB works", mp.locator(".ltb-card").count() > 0)
    small = mp.eval_on_selector_all(".btn, .vt-btn, .menu-toggle, .thumb", "els => els.filter(e => e.offsetParent && e.getBoundingClientRect().height < 36).map(e => e.className)")
    check("mobile: touch targets >= 36px", not small, str(small[:4]))
    mp.goto(BASE + "#/"); mp.wait_for_selector(".card"); mp.wait_for_timeout(200)
    mdb = mp.locator("#downloadOpen").bounding_box()
    check("mobile: download button visible", mdb and mdb["height"] >= 40 and mdb["y"] < 844, str(mdb))
    mp.click("#downloadOpen"); mp.wait_for_selector("#dlModal:not([hidden])")
    check("mobile: download sheet fits screen", not mp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    mp.keyboard.press("Escape")
    mp.goto(BASE + "#/"); mp.wait_for_timeout(500)
    check("mobile: welcome banner fits", mp.is_visible("#welcome") and not mp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    mp.screenshot(path=f"{SHOTS}/mobile-welcome.png")
    mp.goto(BASE + "#/finder/b=80000&u=travel"); mp.wait_for_timeout(600)
    check("mobile finder: no horizontal scroll", not mp.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    mp.screenshot(path=f"{SHOTS}/mobile-finder.png", full_page=True)
    mp.click("#menuToggle"); mp.wait_for_timeout(150)
    check("mobile: menu has Find a laptop", mp.is_visible('.nav-link[data-nav="finder"]'))
    mp.click("#menuToggle"); mp.wait_for_timeout(150)
    check("mobile: no JS errors", not merr, str(merr[:3]))
    # ---------- Allocation tab ----------
    if _al:
        pg.goto(BASE + "#/allocation"); pg.wait_for_selector(".alloc-table"); pg.wait_for_timeout(200)
        pg.evaluate("try{localStorage.removeItem('hppl-alloc-group');localStorage.removeItem('hppl-alloc-area')}catch(e){}"); pg.reload(); pg.wait_for_selector(".alloc-table"); pg.wait_for_timeout(200)
        check("allocation: one table row per model and group", pg.locator(".alloc-table tbody tr").count() == len(_gr), str(len(_gr)))
        check("allocation: only the validity notice, no program dates", "Valid" in pg.inner_text(".alloc-valid") and "December 31" not in pg.inner_text("#allocBody") and pg.locator("#allocBody .alloc-foot").count() == 0)
        r0 = next(r for r in _al["rows"] if not r["groups"][0]["open"]); v0 = r0["groups"][0]
        cells = pg.locator(".alloc-table tbody tr").first.locator("td").all_inner_texts()
        check("allocation: first row matches the data (promo SRP/DP shown)", "₱" in cells[1] and "₱" in cells[2] and [c.split("\n")[0].replace(",", "").strip() for c in cells[3:]] == [str(v0["qty"]), str(v0["placed"]) if v0["placed"] else "—", str(v0["left"])] + [str(x) for x in v0["areas"]], str(cells))
        pg.click('.ag-btn[data-g="C"]'); pg.wait_for_timeout(150)
        check("allocation: group filter shows only that group", pg.locator(".alloc-table tbody tr").count() == sum(1 for v in _gr if v["g"] == "C"))
        pg.click('.ag-btn[data-g=""]'); pg.wait_for_timeout(150)
        check("allocation: no % on the page", "%" not in pg.inner_text("#allocBody"))
        pg.click(f'.aa-btn[data-area="{_al["areas"][1]}"]'); pg.wait_for_timeout(150)
        check("allocation: My area highlights one column", pg.locator(".alloc-table thead th.mine").inner_text().strip().upper() == _al["areas"][1].upper())
        with pg.expect_download(timeout=60000) as dl:
            pg.click("#allocDl")
        wa = openpyxl.load_workbook(io.BytesIO(open(dl.value.path(), "rb").read()))
        check("allocation excel: All areas + one sheet per area (+ Placements)", wa.sheetnames == ["All areas"] + _al["areas"] + (["Placements"] if (_al.get("placements") or {}).get("entries") else []), str(wa.sheetnames))
        check("allocation excel: rows match", wa["All areas"].cell(6, 7).value == v0["qty"] and wa["All areas"].cell(6, 9).value == v0["left"] and wa[_al["areas"][1]].cell(6, 7).value == v0["areas"][1] and isinstance(wa["All areas"].cell(6, 6).value, (int, float)))
        pg.click('.aa-btn[data-area=""]')
        _P = (_al.get("placements") or {}).get("entries") or []
        if _P:
            pg.goto(BASE + "#/allocation/placements"); pg.wait_for_selector(".pl-areas"); pg.wait_for_timeout(200)
            check("placements page: one row per placement line", pg.locator(".pl-table").nth(1).locator("tbody tr").count() == len(_P), str(len(_P)))
            check("placements: each deducted line belongs to a group that has program qty for the model", all(any(v["g"] == e["group"] for r in _al["rows"] if r["pn"] == e["pn"] for v in r["groups"]) for e in _P))
            check("placements page: shows sales rep + area", all(e["rep"] in pg.inner_text("#allocBody") and e["area"] in pg.inner_text("#allocBody") for e in _P))
            check("placements: earlier orders (source doc 8…) listed but not deducted", all(e["src"].lstrip("0").startswith("8") for e in (_al["placements"].get("earlier") or [])) and not any(str(e.get("src", "")).lstrip("0").startswith("8") for e in _P))
            check("placements page: area totals add up", sum(int(x.replace(",", "")) for x in pg.locator(".pl-areas b").all_inner_texts()) == _al["placements"]["units"])
    t = b.new_context(viewport={"width": 820, "height": 1180}).new_page()
    t.goto(BASE); t.wait_for_selector(".card"); t.screenshot(path=f"{SHOTS}/tablet-grid.png")
    check("tablet: no horizontal scroll", not t.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    b.close()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
