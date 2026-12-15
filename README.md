# HP Product Pricelist (Iontech)

A static, responsive product catalog and pricelist for HP notebooks, built for Iontech sales teams and dealers.
It is plain HTML, CSS and JavaScript with no backend, database or build server, so it runs directly on **GitHub Pages**.

- **Source of truth:** `source/Current Pricelist - HPNB.xlsx` and `source/Last-time-buy models.xlsx`
- **Generated data:** `data/products.json` (models, specs, SRP, DP, images) and `data/types.json` (type labels and descriptions)
- **Product photos:** `assets/images/products/` (WebP, generated from the *Image assets* folder)

---

## 1. Deploy to GitHub Pages

### Option A: GitHub website (no software needed)

1. Sign in at <https://github.com> and click **New repository**.
2. Name it, for example `hp-pricelist`. Choose **Private** or **Public** (see the note on privacy below), then click **Create repository**.
3. On the new repository page, click **uploading an existing file**.
4. Open this project folder on your computer, select **everything inside it** (`index.html`, `assets`, `css`, `data`, `js`, `source`, `tools`, `README.md`, `.nojekyll`) and drag it into the browser window.
   - GitHub's web uploader takes up to **100 files at a time**. This project has more than that because of the product photos. If GitHub complains, upload the `assets` folder in a second round with **Add file → Upload files**.
   - `.nojekyll` is a hidden file. If you can't see it, turn on *View → Show → Hidden items* in Windows Explorer. It is optional, but it makes Pages publish the files exactly as they are.
5. Click **Commit changes**.
6. Go to **Settings → Pages**.
7. Under **Build and deployment → Source**, choose **Deploy from a branch**. Set **Branch** to `main` and folder to `/ (root)`, then click **Save**.
8. Wait about 1–2 minutes and refresh the page. Your site address appears at the top, for example:
   `https://<your-username>.github.io/hp-pricelist/`

### Option B: GitHub Desktop or Git (recommended for regular updates)

```bash
git init
git add .
git commit -m "HP product pricelist site"
git branch -M main
git remote add origin https://github.com/<your-username>/hp-pricelist.git
git push -u origin main
```

Then turn on Pages as described in steps 6–8 above.

> **Privacy:** A GitHub Pages site can be opened by **anyone who has the link**, even if the repository is private (only GitHub Enterprise Cloud can restrict Pages to signed-in members). This site shows **dealer prices (DP)**, so only share the link with people who should see them. The page includes `noindex` so search engines are asked not to list it.

---

## 2. Update prices or products

The site never hard-codes products. Everything comes from the Excel file through one script.

1. Replace `source/Current Pricelist - HPNB.xlsx` with the new pricelist. Keep the same column headers: **Part Number, Material Number, Platform, Type, Model, Specs, SRP, DP, Promo DP** (Qty is ignored). **Status** (e.g. Onhand, Limited, Very limited, Incoming, Out of stock) is shown as a colored availability label on each product. Leave **Promo DP** empty for models without a dealer promo; when it is lower than DP, the site shows it as the deal (DP struck through, savings, a Promo DP badge, and a list on the Promos page). Prices with centavos are shown rounded to the whole peso. The table can start anywhere in the first 20 rows. Part and material numbers are shown under each model name, in the product details, and can be searched.
2. Put the product photos in a folder, named **`<exact Model from Excel> - <Angle>.png`**, for example:
   `HP OmniBook 5 AI PC 14-kf0002TU - Front.png`
   Supported angles are shown in this order: Front, Front Right, Front Left, Rear Left, Rear Right, Left Profile, Right Profile, Open. Any other angle name also works.
3. Run the script (requires Python 3):

   ```bash
   pip install openpyxl pillow
   python tools/build_data.py --excel "source/Current Pricelist - HPNB.xlsx" --images "C:/path/to/Image assets"
   ```

   - If only prices or specs changed, you can leave out `--images`. The existing photos are kept.
   - `--images` can also point to a folder with only the **new** models' photos: any model without a match keeps its existing photos.
   - The script prints any product without photos, and any photo it could not match to a model. Photos are only attached when the file name starts with the model's exact name, so a photo can never land on the wrong SKU.
4. Upload or commit the changed files (`data/`, `assets/images/products/`, `source/`). GitHub Pages republishes automatically within a minute or two.

### Type names and descriptions

Navigation tabs are created automatically from the Excel **Type** column. A new Type code gets a neutral description the first time the script runs. To change the display name or description, edit `data/types.json`:

```json
{ "code": "OB3", "label": "OmniBook 3", "description": "Designed for everyday productivity…" }
```

`code` must match the Type value in Excel exactly. Your edits are kept the next time the script runs. `aliases` (optional) keeps old links working, for example `#/type/OBX` still opens *Omnibook X Flip*.

### After changing CSS or JavaScript

Browsers keep `css/styles.css` and `js/app.js` for a few minutes. When you change either file, bump the `?v=` number on both lines in `index.html` (for example `?v=20260924-3` → `?v=20261001-1`) so everyone gets the new version straight away. Data files (`data/*.json`) are always re-checked, so price updates need nothing extra.

### Browser tab icon

The tab icon combines the HP and Iontech logos: `favicon.ico` plus `assets/logos/favicon-32.png`, `favicon-192.png` and `apple-touch-icon.png` (phone home screen). Browsers cache icons, so a hard refresh (Ctrl+F5) may be needed to see a change.

### Home spotlight banner (data/spotlight.json)

The home page can feature one model family on a bright banner ("Pick your colour"). Edit `data/spotlight.json`:
- `active`: `true` shows the spotlight instead of the regular welcome banner; `false` brings the old banner back.
- `type`: the series it links to (e.g. `Omnibook 5`); "From" price = lowest SRP of that series, from the Excel.
- `colors`: one entry per colour with `name`, `swatch` (hex) and `id` (product id, e.g. `14-mh0245tu`) — photo, SKU and stock come from products.json.
- `eyebrow`, `title`, `lead`, `cta`, `facts`: the words on the banner.
- `secondary`: an optional second band under it (currently the NVIDIA RTX Spark / OmniBook Ultra 16 band): `type`, `eyebrow`, `title`, `lead`, `badge`, `image` (product id for the photo), `points` [{b, s}], `cta`. Its price rows (SRP, DP, stock) come from every model of that `type` in the Excel. `"active": false` hides it.
- With a `secondary` banner, the home page shows one banner at a time with a switch on top (`tabLabel` / `tabSub` set the tab text; the choice is remembered per browser).
- Page background ("skin", `body[data-skin]`): home follows the chosen banner (`kudle` = pastel, `rtx` = NVIDIA black/green); the secondary banner's series tab (OmniBook Ultra) always uses `rtx`; every other page uses the pastel (`--k-page-bg`; deeper version in dark mode).
Status values like "Incoming 5 Units" are published as "Incoming" (build_data.py strips unit counts).

### Promos

Edit `data/promos.json`. Each promo has an `id`, `title`, `start` and `end` (`YYYY-MM-DD`), `caption`, `highlights`, `image` (put the file in `assets/images/promos/`) and `url`.

- The Promos page has two tabs: **Dealer Promos** (`#/promos`: promo DP by dealer group, Promo SRP/DP panels, upgrade offers) and **End User Promos** (`#/promos/end-user`: consumer programs such as GCash/Pluxee, HyperX, Home Credit, plus the freebie banner). A promo goes on the End User tab unless it has `"audience": "dealer"`.
- `eligible` entries can carry `"double": true` to show a gold "2X" chip (HP Double Rewards).
- Set `url` to `null` when there is no official page (like Home Credit). The card then only opens the flyer.
- A promo hides itself automatically after its `end` date. To run a new promo, add a new entry.
- `eligible` (GCash) is the official list of qualifying models and rewards. Models on our pricelist that match a SKU get a small reward badge.
- `freebie` is the standard freebie shown beside each laptop (currently the HP Everyday 16-inch Laptop Briefcase, A08JTAA). Remove the `freebie` block to hide it everywhere.
- `freebie.excluded` lists the models that do **not** get the freebie (`productNumber`, `sku`, `name`). Matching uses `sku` (for example `14-kb0105TU`), so add the SKU when you add a product number. Right now the OmniBook X Flip 14-kb0/14-kc0 models and both OmniBook 7 models are excluded. The new OmniBook X Flip 14-fm0206TU and 14-fm0208TU are **not** on the list yet, so they show the freebie.

### Tiered promo DP (Group A / B / C)

- **Hide all promo prices:** set `"hidePromoPrices": true` at the top of `data/promos.json` (currently off). The site then shows only regular SRP/DP: no Promo SRP, Promo DP, Group A/B/C, Promos-page tier table, dealer-group picker in downloads, or promo-price "What's new" badges. HP programs (GCash, HyperX monitor) and the freebie still show. Set it to `false` to bring promo prices back. The promo values are still in `data/products.json` and `source/`, so this hides them from the pages, not from the repo.

- In the pricelist Excel, put the promo dealer prices in columns **Group A**, **Group B**, **Group C** (filled only on rows with a **Promo SRP**).
- On **sheet 2**, list the dealers under a row with the headers **Group A | Group B | Group C**. Write **Everyone else** under the group that covers all other dealers.
- The site shows the three prices on each card, a "who can avail" table with the dealer names in the product details, and a table of all tiered models with a dealer-name search on the Promos page. The download dialog asks **which dealer the file is for** (Group C, B, A, or All groups for internal use). A single-group file shows only that group's price as **Promo DP**, so other groups' prices never reach that dealer. Only the All groups file has Promo DP Group A/B/C columns and a **Dealer groups** sheet, and its file name says INTERNAL.
- A Promo SRP equal to the SRP is not shown as a promo SRP, and a Group C price equal to the regular DP is not shown as a promo DP.
- The site is public, so the dealer names and their group prices can be seen by anyone with the link.
- Fixed in the repo copy on every update: the ProBook part number cell in the master Excel says `s`. `source/` gets a copy with that one cell set to `BQ5B1PT` (edited in the sheet XML so Excel's cached formula values are kept).

### Program allocation by dealer group (current, from Nov 19, 2026)

The Allocation tab now follows the HP CPS program workbook, where each model has a max qty per dealer group (A, B, C):

```bash
python tools/build_program_allocation.py \
  --program "E:/Test Pilot - HP Pricelist/Programs/Copy of Iontech CPS  Q127 M1 + M2 Program - Nov 11 to Dec 30.xlsx" \
  --sellout "E:/Test Pilot - HP Pricelist/Sell out data - Cutoff" --since 2026-11-05 --label "Nov 5–16" --as-of 2026-11-19
```

- Program qty per model and group from the "IONTECH Group A / B / C" sheets (HP-NB pricelist models only).
- Each group is split GMA 1 26% · GMA 2 46% · PROV 1 10% · PROV 2 12% · PROV 3 6%. OmniBook 5, 5 Flip and X Flip (and a few 3–7 unit groups) are **open to all areas**, still limited by the group's qty.
- Placements: every file in the sell-out folder, HP-NB invoices from `--since`. Returns and source documents starting with 8 are not deducted. The dealer's group comes from the dealer lists (Ultrium = A; unlisted dealers = C); the area from the Department. If the dealer's group has no qty for a model that is in only one group's program, it comes out of that group (e.g. Silicon Valley / EDS on 15-fc0932AU → Group C). If the model is in several groups, the line is ignored and listed.
- An area that places more than its share keeps what it placed; the rest of the group is re-split across the other areas. A group that sells more than its program qty shows 0 left and "N over".
- Sales from a dealer that are already reported elsewhere: `--exclude-customer "LAPTOP FACTORY|\bSLEF\b" --exclude-why "Laptop Factory group · reported separately"` (regex on the customer name; listed under "Not deducted" with that reason). Used from Dec 15, 2026 for the Laptop Factory group (SLEF, Laptop Factory Davao, VIB Laptop Factory).
- Reallocation (from Dec 1, 2026): add `--realloc-from 2026-12-01`. Placements billed before that date come off each group's qty; what is left is split again by the area %, and only placements from that date count against the areas. Example: `--since 2026-11-05 --as-of 2026-12-02 --valid-from 2026-12-01 --valid-until 2026-12-30 --realloc-from 2026-12-01`.
- Add `--valid-from 2026-11-19 --valid-until 2026-11-30 --reallocation 2026-12-01`: the tab shows only "Valid November 19 to November 30, 2026 only. Reallocation on December 1." (no other notes, no program dates) and switches to "Allocation ended …" after the last day. Promo SRP and each group's promo DP are shown next to the qty (from the pricelist). Commit `data/allocation.json` only.
- `--fresh-from 2026-11-19` starts fresh logging: placements before that date are taken off quietly (the Allocation column starts from what was left) and only placements from that date are shown. Keep passing the same `--fresh-from` on later runs so earlier placements stay hidden.
- The old per-area tool (`tools/build_allocation.py`, below) is kept for reference.

### Allocation per area (daily, until Nov 2026)

1. Save the allocation workbook with the date in its name, e.g. `Allocation of onhand with Program - as of Nov 6.xlsx`, **outside** the site folder. It has the % split, budgets and on-hand stock, which must not be published.
2. Run:

   ```bash
   python tools/build_allocation.py --excel "E:/Test Pilot - HP Pricelist/Allocation of onhand with Program - as of Nov 6.xlsx" --valid-until 2026-11-10
   ```

   - Reads only the **Allocation** sheet: the header row with **Part Number** and **Qty**; every column to the right of Qty is an area (GMA 1, GMA 2, PROV 1, PROV 2, PROV 3).
   - Area cells that say **OPEN** (merged cells included) are shown as "Open to all areas".
   - The "as of" date comes from the file name (or `--as-of 2026-11-06`).
   - If rounding makes the areas add up to more than the Qty, the excess is taken off the biggest area (printed by the script). Models whose areas add up to less than the Qty are listed but not changed.
   - To deduct placements, add the SAP billing export: `--placements "E:/Test Pilot - HP Pricelist/1101 TO 1109 PLACEMENTS.XLSX" --placements-label "Nov 1–9" --as-of 2026-11-09`. Only **HP-NB** lines count. Each line is matched by material/part number and taken off the area in its **Department** (SDC_PROV3 → PROV 3, SDB_GMA2 → GMA 2…) and off the program qty. Bundle items (e.g. the briefcase) are skipped. Lines whose **Source Document starts with 8** (ignoring leading zeros, e.g. 0080041803) are orders placed earlier and only billed now: they are listed on the Placements page under "Earlier orders billed now · not deducted" and are **never** deducted from the allocation. The tab shows "N placed" on those models and "Net of N HP-NB units already placed" in the notice. The **Placements** page (Allocation → Placements, `#/allocation/placements`) lists who placed each line (Sales Group), their area (from Department), the customer, model, qty, billing date and billing document, with totals per area and per sales rep. The allocation Excel download gets a **Placements** sheet. `--placements` can also be a folder: every .xlsx in it is read (e.g. `"E:/Test Pilot - HP Pricelist/Sell out data - Cutoff"`), and a billing line that appears in two files is counted once. When an area places more than its allocation, the area shows 0 with "N over", and the Placements page lists it under "Placed more than the area allocation".
3. Commit `data/allocation.json` only. Never copy the workbook or the placements export into the repo.

The **Allocation** tab shows the program qty and the max qty per area, a "My area" highlight (remembered per device), and a **Download Excel** button (an All areas sheet plus one sheet per area). It says "Valid until <date> only" and, the day after `--valid-until`, switches by itself to a notice that qty per area is subject to limits.

### Last-time-buy

1. Build from your working Excel **outside** the site folder (it has the real quantities and a full stock sheet):

   ```bash
   python tools/build_data.py --only-ltb --ltb-excel "E:/Test Pilot - HP Pricelist/Last-time-buy models.xlsx" --ltb-images "C:/path/to/LTB photos"
   ```

   Photos use the same naming as above: `<exact Model from Excel> - <Angle>.png`. Leave out `--ltb-images` to keep the existing photos.
2. `source/Last-time-buy models.xlsx` in this repo is a **public-safe copy**: first sheet only, with the **Qty** column replaced by an **Availability** label. Never copy the working file into `source/`, because GitHub Pages makes everything in this folder downloadable. The build accepts either a `Qty` column (turned into a label) or an `Availability` column (used as is).
3. Commit `data/ltb.json`, `assets/images/ltb/` and `source/`.

SALE PRICE is shown as the main price, with the regular DP struck through. The **Qty** column is never published: the script turns it into a label only (more than 30 = On hand, 11–30 = Limited, 1–10 = Very limited, 0 = Sold out), and the page tells dealers to confirm actual availability with their account manager. Models without a photo show a grey laptop silhouette. At the moment that applies to 16-H1015TX, 14-FP0061TU, 14-FP0060TU and 14-FE0028QU.

### RAM & M.2 upgradeability

`data/upgrades.json` holds the RAM and M.2 SSD upgrade information shown under **Specifications**, researched in HP's Maintenance and Service Guides (support.hp.com → product number → Setup & User Guides). Each group lists the guide URL, document number and edition; `docs/upgradeability-audit.md` shows which part numbers use which guide. When you add a **new model**, add its SKU under `skus` (pointing to an existing group if it shares that guide, or add a new group). Models without an entry simply don't show these rows. Every model currently on the pricelist and the Last-time-buy list has an entry (checked 2026-10-07).

### HP Related Sites

Edit `data/sites.json` to add or change links. The available `icon` values are `catalog`, `service`, `warranty` and `link`.

---

## 3. Preview on your own computer

Browsers block the data files when `index.html` is opened by double-clicking. To preview locally, start a small web server in the project folder:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>.

---

## 4. Features

- **On hand filter**: green "On hand only" button in the toolbar (shows the count; click again to show all) and an **Availability** group in Filters (On hand / Order basis / Limited …, from the Status column). Works on the Last-time-buy tab too.
- **Search** as you type: model, SKU (e.g. `14-kb0105TU` or `kb0105`), processor (`Ultra 7`, `Ryzen 5`), type, color, display and more
- **Filters** that combine: Type, Processor (Intel/AMD, detected from the CPU text) and SRP price bands (below ₱40,000, then ₱10,000 steps up to ₱100,000+). Each filter shows how many products match, and there's a **Clear all** button.
- **Grid view and List view**: your choice is remembered for the browser session, and switching keeps your search and filters
- **Sorting**: pricelist order, SRP low→high or high→low, or model name
- **Product details**: every spec from the Excel, SRP and DP shown prominently, and a gallery with thumbnails, swipe on touch screens, an enlarge (lightbox) view, and keyboard ← → / Esc
- **Shareable links**: for example `#/type/OBX` for a category or `#/type/OBX/product/14-kb0105tu` for one product
- **Promos tab**: active promos with validity dates, flyer view, a link to the official mechanics (when there is one), and the list of eligible models
- **Last-time-buy tab**: its own filters (Type, Processor, Sale price), with the sale price shown most prominently, the original price struck through, and stock from the Excel
- **Standard freebie**: shown on every laptop card and in the product details
- **Download button** (blue, next to Sort): saves what's on screen (current tab, filters and search) or the whole list as a **Price list PDF** (A4 landscape table with photos), **Product catalog PDF** (6 photo cards per A4 page), **Excel – data** or **Excel – with photos**. Choose a **Dealer copy** (SRP, DP, Promo DP / sale price) or a **Customer copy** (SRP only, no material numbers). Files are made in the browser; nothing is uploaded. The libraries (jsPDF, ExcelJS, MIT licence) and the Inter font are in `assets/vendor/` and only load when someone downloads.
- **Light and dark mode**: the sun/moon button in the header switches the theme. The first visit follows the device setting; after that the choice is remembered in that browser. Downloads (PDF/Excel) always use the light, print-friendly look.
- **Programs / promos** (`promos` in `data/promos.json`): each has `image` (flyer page 1) and optional `mechanics` (page 2), shown with *View promo flyer* and *Mechanics & claim steps*; `eligible` is HP's participating list (`reward` in pesos, or `rewardText` such as "HX MONITOR 24E"). Cards list the models on our pricelist plus the full HP list; GCash amounts appear as badges on matching cards. Promos hide themselves after `end`. Flyer PDFs are in the parent folder's *Programs* folder; convert each page to WebP into `assets/images/promos/`.
- **"Prices as of" stamp**: run the build with `--as-of 2026-11-03T09:00` (Manila time) to show "Prices as of November 3, 2026, 9:00 AM" next to the product count, in the welcome banner, in the footer and on PDF/Excel downloads. Without it the build date is shown.
- **Promo comments that change the price**: if the Comments cell says "Don't offer yet" / "for reference only", the promo is shown greyed as an *Upcoming promo — don't offer yet* and the regular SRP/DP stays the selling price (sorting, Find a laptop, Match specs, downloads). If it says "No available promo priced units…", the regular price is shown with *Promo-priced units sold out*. Change or clear the comment and rebuild to make the promo live again.
- **Promo SRP** (Excel column "Promo SRP"): when it is below the SRP the card shows a red **Promo price** badge and **Promo SRP** with the regular SRP struck through; price bands, sorting and Find a laptop use the promo price. The **Comments** column (e.g. "Maximum 50 units only until Oct 31, 2026") is shown as a red note on the card, in the details, in the Copy text and in downloads. Both appear in a **Promo SRP** panel on the Promos page. Clear the cells when the promo ends.
- **Availability labels** from the Status column: On hand, Incoming, Order basis (purple), Limited, Very limited, Sold out
- **Copy button** on every product (card, list and details): copies model, part number, key specs, SRP, DP / Promo DP, availability, freebie and promo in a short text ready to paste into a chat or email
- **Match specs — requirement matcher** (`js/match.js`, same tool as on the BPC site): the **Match specs** button next to Download (also on the Find a laptop page) opens a window where you drop a client's requirement — a photo, a screenshot (Ctrl+V), a PDF or pasted text. Dropping a file anywhere on the page opens it too.
  - **Reading**: everything runs in the browser and is free; nothing is uploaded. Pictures and scanned PDF pages are read with Tesseract.js (~3 s per page; the first use loads ~7 MB); PDFs with real text are read directly with pdf.js. Both are bundled in `assets/vendor/ocr/` and `assets/vendor/pdfjs/`. The text read appears in the box so it can be corrected.
  - **What we read** (editable): processor (class and generation, e.g. "Core Ultra 5"), cores, NPU TOPS / Copilot+, memory, storage, screen size, resolution, touch, 2-in-1, OLED/IPS, OS, graphics, Wi-Fi, weight, warranty, camera / IR, fingerprint, backlit keyboard, USB-C / HDMI / RJ-45, Bluetooth, MS Office, plus quantity and budget (per unit or total ABC, compared with DP or SRP).
  - **Closest laptops**: every model on the pricelist (and, optionally, the last-time-buy list) is scored. The top cards show a requirement-vs-model table (▲ exceeds, ✓ meets, + meets with upgrade, ≈ different, ? not listed, ✕ below) and badges for *Best match*, *Lowest price that meets all* and *On-hand alternative*. Memory that is short but upgradeable (upgrades.json) or covered by an upgrade offer (promos.json `addons`, e.g. 16GB for ₱6,750) counts as "meets with upgrade", with the offer price added to the budget check.
  - Specs come only from the pricelist (and the HP spec sheet where a model has one). Anything the pricelist doesn't state is shown as **Not listed**, never guessed.
  - **Copy compliance** copies a requirement / offered / compliance table; the **Tender compliance sheet** bar downloads it as Excel or PDF (statement of compliance + an annex with the model's full specs).
- **Hero model**: the welcome banner features one model (`WELCOME_HERO` in `js/app.js`, now the HP ProBook 4 G1i BQ5B1PT) with its photo, key specs, price, any upgrade offer and its HP Wolf Security "Sure" features. If that model leaves the pricelist the banner falls back to the three-laptop line-up below.
- **HP spec sheets** (`source/specsheets/<PartNo>_*.xlsx`, exported from HP): the build matches a sheet to the pricelist row by **Part Number** and adds an "HP spec sheet" table, the HP Wolf Security "Sure" features (with short explanations and HP's footnote requirements) and the other security features to the product details. Photos may also be named by part number, e.g. `BQ5B1PT - Center.png` (angles Center → Front, Sides → Side Profiles).
- **Sales reference KVs** (`modelKVs` in `data/promos.json`): a key visual shown in a model's details under *Sales reference* (matched by part number), with *View full size* and *Save image*. Images live in `assets/images/kv/`. Currently: the ProBook 4 G1i upgrade-options KV for BQ5B1PT.
- **Upgrade offers** (`addons` in `data/promos.json`): a paid upgrade such as "16GB for ₱6,750" shown on the matching model's card, details, the hero, downloads and the Promos page. Remove the entry (or add an `"end"` date) when the offer stops.
- **Welcome banner** on the home page (All Products only): a short welcome, three featured laptops, the number of models and series, the last update date, and buttons to browse, open **Find a laptop**, or see **What's new**. The featured models are listed in `WELCOME_PICKS` at the top of the banner code in `js/app.js`; if one leaves the pricelist, another series is picked automatically.
- **What's new badges**: every time `tools/build_data.py` rebuilds the data it compares the new Excel with the previous version and records new models, SRP/DP/Promo DP/sale price changes and status/availability changes in `data/changes.json`. For 14 days the site shows **New**, **Price drop ↓ ₱x**, **Price up ↑ ₱x** or **Now on hand / incoming…** badges, a **What's new** filter group, and a **Recent changes** row in the product details. The Copy text also mentions the change. Nothing to maintain by hand — just rebuild after each Excel update. (Change `WINDOW_DAYS` in `tools/changes.py` to keep badges longer.)
- **Find a laptop** (header button, `#/finder`): pick a budget (SRP or DP), what the customer will use it for, and any must-haves (touchscreen, 2-in-1, OLED, 16GB+, 1TB, upgradeable RAM, Copilot+ AI PC, screen size, Intel/AMD, on hand now). Every model is checked using only the pricelist specs and the HP service-guide data; matches are ranked with the reasons they fit, models that miss just one thing are listed as **Close alternatives**, last-time-buy deals can be included, and **Copy top 3** copies a ready-to-send shortlist. The choices are kept in the address, so a search can be shared as a link.
- **Mobile layout**: hamburger menu, full-width search, filters in a bottom drawer, two-column cards, and large touch targets

## 5. Project structure

```text
/
├── index.html
├── .nojekyll
├── assets/
│   ├── images/products/   # optimized WebP photos + thumbnails (generated)
│   ├── images/ltb/        # Last-time-buy photos (generated)
│   ├── images/promos/     # promo flyers
│   ├── logos/             # HP and Iontech logos (supplied)
│   └── fonts/             # Inter variable font (SIL Open Font License)
├── css/styles.css
├── js/app.js
├── js/export.js           # Download button: PDF + Excel files
├── data/
│   ├── products.json      # generated from the Excel file
│   ├── allocation.json    # Allocation tab, generated daily by tools/build_allocation.py
│   ├── types.json         # Type labels + descriptions
│   ├── ltb.json           # generated from Last-time-buy models.xlsx
│   ├── changes.json       # history of new models / price + status changes (generated)
│   ├── promos.json        # promos + standard freebie (edit by hand)
│   └── sites.json         # HP Related Sites
├── source/                # the Excel pricelist (source of truth)
└── tools/
    ├── build_data.py      # Excel + photos → products.json + WebP images
    ├── build_allocation.py # allocation workbook → allocation.json (no %, budgets or stock sheet)
    ├── changes.py         # used by build_data.py to log what changed
    └── test_site.py       # automated checks (optional)
```

## 6. Notes

- **Font:** Forma DJR is a commercial typeface, and no web licence was available for this project. The site uses **Inter** (free, SIL Open Font License), which is included in the project so it loads fast and needs no third-party requests. If you buy a Forma DJR web licence, add the `.woff2` files to `assets/fonts/` and an `@font-face` rule named `"Forma DJR"` at the top of `css/styles.css`. The site will use it automatically.
- **Prices:** SRP and DP are shown exactly as they appear in the Excel file, formatted in Philippine pesos (₱).
- **Stand-in photos:** a few photos were the closest match available on the HP DAM (see `tools/build_data.py` output and the product's `sourceFile` in `products.json`):
  - The *OmniBook 5 Flip 14-fp0162TU* photos show the OLED/AI version of the same Powder Pink chassis.
  - The *OmniBook X Flip 14-kc0079AU / kc0039AU / kc0078AU* use Intel-version photos for the Front and Front Right angles.
- **Optional automated tests:** `pip install playwright openpyxl && playwright install chromium`, start the local server, then run `python tools/test_site.py http://localhost:8000/`.

<!-- last published: 2026-11-03 -->
