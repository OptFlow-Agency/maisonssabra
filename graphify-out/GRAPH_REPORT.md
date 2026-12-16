# Graph Report - maisonsabra  (2026-11-30)

## Corpus Check
- 116 files · ~626,940 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 580 nodes · 1322 edges · 28 communities (25 shown, 3 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 69 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `43d3e9e9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_app.js|app.js]]
- [[_COMMUNITY_cart.ts|cart.ts]]
- [[_COMMUNITY_cms.ts|cms.ts]]
- [[_COMMUNITY_copy.js|copy.js]]
- [[_COMMUNITY_Layout.astro|Layout.astro]]
- [[_COMMUNITY_dependencies|dependencies]]
- [[_COMMUNITY_home.ts|home.ts]]
- [[_COMMUNITY_index.astro|index.astro]]
- [[_COMMUNITY_crm.js|crm.js]]
- [[_COMMUNITY_logic.js|logic.js]]
- [[_COMMUNITY_events.js|events.js]]
- [[_COMMUNITY_Maison Sabra design reference|Maison Sabra design reference]]
- [[_COMMUNITY_.Base.astro|./Base.astro]]
- [[_COMMUNITY_Astro Starter Kit Minimal|Astro Starter Kit: Minimal]]
- [[_COMMUNITY_tsconfig.json|tsconfig.json]]
- [[_COMMUNITY_AGENTS|AGENTS.md]]
- [[_COMMUNITY_films.ts|films.ts]]

## God Nodes (most connected - your core abstractions)
1. `$()` - 36 edges
2. `../../components/ProductView.astro` - 33 edges
3. `../../layouts/Page.astro` - 20 edges
4. `refreshOffer()` - 19 edges
5. `init()` - 19 edges
6. `./Hero.astro` - 18 edges
7. `init()` - 17 edges
8. `render()` - 15 edges
9. `esc()` - 15 edges
10. `./Base.astro` - 14 edges

## Surprising Connections (you probably didn't know these)
- `init()` --calls--> `openCart()`  [INFERRED]
  src/zman-lp/scripts/app.js → src/scripts/cart.ts
- `initMoments()` --calls--> `fallback`  [INFERRED]
  src/zman-lp/scripts/app.js → src/data/products.ts
- `init()` --indirect_call--> `variant()`  [INFERRED]
  src/scripts/pdp.ts → src/data/products.ts
- `loadHome()` --indirect_call--> `fromCms()`  [INFERRED]
  src/lib/home.ts → src/lib/catalog.ts
- `loadBags()` --indirect_call--> `fromCms()`  [INFERRED]
  src/lib/offer.ts → src/lib/catalog.ts

## Import Cycles
- 1-file cycle: `src/scripts/cart.ts -> src/scripts/cart.ts`

## Communities (28 total, 3 thin omitted)

### Community 0 - "app.js"
Cohesion: 0.07
Nodes (88): $(), esc(), noDot(), analytics, videosHtml(), acceptUpsell(), alertBox(), applyStatic() (+80 more)

### Community 1 - "cart.ts"
Cohesion: 0.06
Nodes (62): tone(), CartItem, checkPromo(), CmsOffer, CmsPromo, CmsReviews, fetchOffers(), fetchProducts() (+54 more)

### Community 2 - "cms.ts"
Cohesion: 0.06
Nodes (54): ../components/Testimonials.astro, CollectionCard, collections, BASE, cached(), CmsCollection, CmsError, CmsFaq (+46 more)

### Community 3 - "copy.js"
Cohesion: 0.08
Nodes (40): @fontsource-variable/montserrat/index.css, @fontsource/cormorant-garamond/latin-500.css, @fontsource/cormorant-garamond/latin-500-italic.css, @fontsource/cormorant-garamond/latin-600.css, benefitIcon(), icons, ./OrderForm.astro, ./SiteFooter.astro (+32 more)

### Community 4 - "Layout.astro"
Cohesion: 0.07
Nodes (43): size(), checkAdmin(), guard(), pathOf(), removeImage(), SIZES, squareVariants(), uploadImage() (+35 more)

### Community 5 - "dependencies"
Cohesion: 0.08
Nodes (23): dependencies, astro, @astrojs/vercel, @fontsource/cormorant-garamond, @fontsource-variable/inter, @fontsource-variable/jost, @fontsource-variable/montserrat, @fontsource-variable/playfair-display (+15 more)

### Community 7 - "index.astro"
Cohesion: 0.06
Nodes (53): ../components/BrandFilms.astro, ./Breadcrumbs.astro, ../components/CollectionsShowcase.astro, atar, bladi, tiles, zman, ../components/CollectionView.astro (+45 more)

### Community 9 - "crm.js"
Cohesion: 0.32
Nodes (10): BASE, crmErrorCode(), crmPost(), crmUrl(), TENANT, attribution(), checkPromo(), placeOrder() (+2 more)

### Community 10 - "logic.js"
Cohesion: 0.20
Nodes (9): clampQty(), computeOrder(), computeTotal(), formatPhoneDisplay(), isValidMoroccanPhone(), MSG, normalizePhone(), toE164() (+1 more)

### Community 11 - "events.js"
Cohesion: 0.16
Nodes (18): ../components/HeroReassurance.astro, items, ./Details.astro, specs, ./Hero.astro, descHtml(), esc(), specRows() (+10 more)

### Community 12 - "Maison Sabra design reference"
Cohesion: 0.05
Nodes (36): Brand, Header, Homepage hero, Homepage sections (below the hero), Interaction, Maison Sabra design reference, Palette and typography, Conventions (+28 more)

### Community 15 - "./Base.astro"
Cohesion: 0.07
Nodes (35): @fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2?url, @fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2?url, ../../components/AdminShell.astro, ../components/AnnouncementBar.astro, ../../components/CartDrawer.astro, ../components/ContactCta.astro, ../../components/FloatingCart.astro, ../components/Footer.astro (+27 more)

### Community 16 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 17 - "tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

## Knowledge Gaps
- **146 isolated node(s):** `name`, `type`, `version`, `node`, `dev` (+141 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `./Hero.astro` connect `events.js` to `app.js`, `cms.ts`, `copy.js`, `./Base.astro`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **Why does `init()` connect `app.js` to `cart.ts`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Why does `buildRecs()` connect `cart.ts` to `Layout.astro`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Are the 34 inferred relationships involving `$()` (e.g. with `init()` and `acceptUpsell()`) actually correct?**
  _`$()` has 34 INFERRED edges - model-reasoned connections that need verification._
- **Are the 13 inferred relationships involving `init()` (e.g. with `$()` and `addToCart()`) actually correct?**
  _`init()` has 13 INFERRED edges - model-reasoned connections that need verification._
- **What connects `name`, `type`, `version` to the rest of the system?**
  _146 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07415730337078652 - nodes in this community are weakly interconnected._