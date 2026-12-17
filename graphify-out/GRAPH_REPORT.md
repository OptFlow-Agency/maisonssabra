# Graph Report - maisonsabra  (2026-12-16)

## Corpus Check
- 128 files · ~632,861 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 642 nodes · 1455 edges · 32 communities (28 shown, 4 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 72 edges (avg confidence: 0.7)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `76b0d6c5`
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
- [[_COMMUNITY_..componentsCollectionsShowcase.astro|../components/CollectionsShowcase.astro]]
- [[_COMMUNITY_crm.js|crm.js]]
- [[_COMMUNITY_logic.js|logic.js]]
- [[_COMMUNITY_events.js|events.js]]
- [[_COMMUNITY_Maison Sabra design reference|Maison Sabra design reference]]
- [[_COMMUNITY_perf.mjs|perf.mjs]]
- [[_COMMUNITY_perf-api.mjs|perf-api.mjs]]
- [[_COMMUNITY_.Base.astro|./Base.astro]]
- [[_COMMUNITY_Astro Starter Kit Minimal|Astro Starter Kit: Minimal]]
- [[_COMMUNITY_tsconfig.json|tsconfig.json]]
- [[_COMMUNITY_AGENTS|AGENTS.md]]
- [[_COMMUNITY_films.ts|films.ts]]
- [[_COMMUNITY_astro.config.mjs|astro.config.mjs]]
- [[_COMMUNITY_review-audio.ts|review-audio.ts]]

## God Nodes (most connected - your core abstractions)
1. `$()` - 37 edges
2. `../../components/ProductView.astro` - 35 edges
3. `init()` - 21 edges
4. `../../layouts/Page.astro` - 20 edges
5. `./Hero.astro` - 20 edges
6. `refreshOffer()` - 19 edges
7. `init()` - 19 edges
8. `./Base.astro` - 16 edges
9. `loadStoreConfig()` - 15 edges
10. `render()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `init()` --calls--> `openCart()`  [INFERRED]
  src/zman-lp/scripts/app.js → src/scripts/cart.ts
- `squareVariants()` --indirect_call--> `size()`  [INFERRED]
  src/scripts/admin/images.ts → src/data/icons.ts
- `initMoments()` --calls--> `fallback`  [INFERRED]
  src/zman-lp/scripts/app.js → src/data/products.ts
- `init()` --indirect_call--> `variant()`  [INFERRED]
  src/scripts/pdp.ts → src/data/products.ts
- `showcaseItemsHtml()` --indirect_call--> `url()`  [INFERRED]
  src/lib/product-showcase.ts → src/lib/store.ts

## Import Cycles
- 1-file cycle: `src/scripts/cart.ts -> src/scripts/cart.ts`

## Communities (32 total, 4 thin omitted)

### Community 0 - "app.js"
Cohesion: 0.07
Nodes (92): $(), esc(), noDot(), analytics, videosHtml(), acceptUpsell(), alertBox(), applyStatic() (+84 more)

### Community 1 - "cart.ts"
Cohesion: 0.07
Nodes (53): fallback, CartItem, CmsCraftsmanship, CmsOffer, CmsPromo, CmsReview, CmsReviews, fetchPromos() (+45 more)

### Community 2 - "cms.ts"
Cohesion: 0.06
Nodes (57): ../components/Testimonials.astro, CollectionCard, collections, BASE, cached(), checkPromo(), CmsCollection, CmsError (+49 more)

### Community 3 - "copy.js"
Cohesion: 0.07
Nodes (38): @fontsource-variable/montserrat/index.css, @fontsource/cormorant-garamond/latin-500.css, @fontsource/cormorant-garamond/latin-500-italic.css, @fontsource/cormorant-garamond/latin-600.css, ./OrderForm.astro, ./SiteFooter.astro, ./StickyCta.astro, ./ThanksView.astro (+30 more)

### Community 4 - "Layout.astro"
Cohesion: 0.07
Nodes (42): checkAdmin(), guard(), pathOf(), removeImage(), SIZES, squareVariants(), uploadImage(), boxes() (+34 more)

### Community 5 - "dependencies"
Cohesion: 0.07
Nodes (26): dependencies, astro, @astrojs/vercel, @fontsource/cormorant-garamond, @fontsource-variable/inter, @fontsource-variable/jost, @fontsource-variable/montserrat, @fontsource-variable/playfair-display (+18 more)

### Community 7 - "index.astro"
Cohesion: 0.06
Nodes (57): ../components/BrandFilms.astro, ./Breadcrumbs.astro, ../components/CollectionView.astro, ../components/CuratedProducts.astro, ../components/Founder.astro, ../components/Instagram.astro, ./ProductCard.astro, ../../components/ProductView.astro (+49 more)

### Community 8 - "../components/CollectionsShowcase.astro"
Cohesion: 0.17
Nodes (7): ../components/CollectionsShowcase.astro, atar, bladi, tiles, zman, ../components/Heritage.astro, ../lib/home

### Community 9 - "crm.js"
Cohesion: 0.13
Nodes (25): benefitIcon(), icons, size(), BASE, crmErrorCode(), crmPost(), crmUrl(), TENANT (+17 more)

### Community 10 - "logic.js"
Cohesion: 0.29
Nodes (9): ../../components/ProductShowcase.astro, CmsShowcase, controllers, esc(), initShowcase(), renderShowcase(), showcaseItemsHtml(), ../lib/product-showcase (+1 more)

### Community 11 - "events.js"
Cohesion: 0.12
Nodes (24): lucide-static, ../components/HeroReassurance.astro, items, ../../components/ReviewTabs.astro, tabs, groupReviews(), selectReviewTab(), showAvailableReviewTab() (+16 more)

### Community 12 - "Maison Sabra design reference"
Cohesion: 0.05
Nodes (36): Brand, Header, Homepage hero, Homepage sections (below the hero), Interaction, Maison Sabra design reference, Palette and typography, Conventions (+28 more)

### Community 13 - "perf.mjs"
Cohesion: 0.40
Nodes (4): audit, reports, started, summary

### Community 14 - "perf-api.mjs"
Cohesion: 0.40
Nodes (4): origin, paths, rows, tenant

### Community 15 - "./Base.astro"
Cohesion: 0.06
Nodes (39): @fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2?url, @fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2?url, ../../components/AdminShell.astro, ../components/AnnouncementBar.astro, ../../components/CartDrawer.astro, ../components/ContactCta.astro, ../../components/FloatingCart.astro, ../components/Footer.astro (+31 more)

### Community 16 - "Astro Starter Kit: Minimal"
Cohesion: 0.20
Nodes (8): GitHub Actions, Store API timing, Storefront performance, What fails the check, Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 17 - "tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

### Community 28 - "review-audio.ts"
Cohesion: 0.70
Nodes (4): enhance(), icon(), scan(), time()

## Knowledge Gaps
- **167 isolated node(s):** `env`, `mediaDomains`, `name`, `type`, `version` (+162 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-static` connect `events.js` to `dependencies`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Why does `dependencies` connect `dependencies` to `events.js`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Why does `buildRecs()` connect `index.astro` to `cart.ts`, `Layout.astro`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Are the 35 inferred relationships involving `$()` (e.g. with `init()` and `acceptUpsell()`) actually correct?**
  _`$()` has 35 INFERRED edges - model-reasoned connections that need verification._
- **Are the 3 inferred relationships involving `init()` (e.g. with `variant()` and `$()`) actually correct?**
  _`init()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `env`, `mediaDomains`, `name` to the rest of the system?**
  _167 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06808510638297872 - nodes in this community are weakly interconnected._