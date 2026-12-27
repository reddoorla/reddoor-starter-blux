# Reddoor Starter — Blux migration track

> This is the **Blux track** of [reddoor-starter](https://github.com/reddoorla/reddoor-starter):
> a full-history snapshot of the native template taken 2026-08-31 (`82d93b0`)
> that keeps the Blux render layer (`src/lib/blux*`, the `Blux*` slices, the
> frozen-page route, the-pointe fidelity gates). It is the render target of
> `reddoor-maintenance/src/blux` and the template for Blux-migrated sites
> (`/new-site <slug> --track blux`).
>
> **Do NOT plain-merge the native repo.** Verified 2026-09-01: the native
> template deleted the whole Blux layer in reddoor-starter#106, so
> `git merge starter/main` applies those 178 deletions as clean, CONFLICT-FREE
> removals — it silently strips `src/lib/blux*`, every `Blux*` slice and the
> fidelity gates from this repo. Only `README.md` conflicts, so nothing warns
> you.
>
> To adopt a shared improvement (a11y, media, forms, CI, deps), cherry-pick it:
>
> ```bash
> git fetch starter && git cherry-pick <sha>   # remote `starter` = the native repo
> ```
>
> If you ever want plain merges to work from some point forward, record the
> split as already-merged ONCE with `git merge -s ours starter/main` — that
> permanently excludes everything in the native repo up to that commit, shared
> improvements included, so it is an architecture decision rather than a
> routine step.
>
> Merging is one-way in the other direction too: never merge this repo back
> into `reddoor-starter`; re-apply a generic fix there as its own PR.

## Purpose

The forkable starting point for SvelteKit, Tailwind + Prismic sites that are
migrated from the Blux platform.

## Stack

- **[SvelteKit](https://kit.svelte.dev/)** — Frontend framework with excellent DX and component-driven design
- **[Tailwind CSS v4](https://tailwindcss.com/)** — Utility-first CSS
- **[Prismic CMS](https://prismic.io/)** — Headless CMS; models live in the repo and are edited in the Type Builder or with the `prismic` CLI
- **[Netlify](https://www.netlify.com/)** — Deployment and hosting
- **[Vitest](https://vitest.dev/)** — Unit testing

## Components

A library of responsive, reusable components designed to be used within Prismic Slices or standalone:

- **Animation** — `AnimateInTriggered`, `AnimateOutTriggered`, `Slider`, `TriggerTransitionOnMount`
- **Layout** — `ContentWidth`, `PreNavTransition` (opt-in fade-to-black _before_ navigation; alternative to `TransitionOverlay`), `ScreenWidthMedia`, `TransitionOverlay`
- **Layout** — `ContentWidth`, `ScreenWidthMedia`, `TransitionOverlay`
- **UI** — `Accordion`, `BrandIcon`, `DefaultButton`, `DelayedLink`, `Nav`, `Footer`, `ScaleTextToContainer`
- **Forms** — `TurnstileWidget` (optional Cloudflare Turnstile challenge; dark until `PUBLIC_TURNSTILE_SITE_KEY` is set), plus `Field`/`Form` primitives used by the contact form

`LandscapeModal` ships as a primitive but is deliberately **not mounted**. An opaque, undismissable overlay on a phone held sideways fails WCAG 2.1 SC 1.3.4 (Orientation), and every clone inherited it until reddoor-starter#121; `tests/smoke/landscape.spec.ts` fails if a layout mounts it again. A site whose content genuinely cannot render in landscape can still mount it on purpose — paired with a way out. Its own accessibility tests keep running, but no axe or smoke gate covers it in a page, because no page renders it.

`BrandIcon` renders CC0 [simple-icons](https://simpleicons.org/) social glyphs (`facebook`, `x`/`twitter`, `reddit`, `instagram`, `linkedin`) in `currentColor`; it is decorative, so put the accessible name on the wrapping link.

- **Layout** — `ContentWidth`, `ScreenWidthMedia` (poster-first background video: idle-deferred iframe, quality-ramp reveal, reduced-motion poster only), `TransitionOverlay`
- **Media** — `HeroBackgroundImage` (LCP-preloaded, imgix-srcset hero image), `Img` (progressive blur-up wrapper for `?as=run` imports), `VimeoBanner` (interaction-gated background video with playback heartbeat)
- **UI** — `Accordion`, `DefaultButton`, `DelayedLink`, `Nav`, `Footer`, `ScaleTextToContainer`
- **Utils** — `$lib/utils/image` (`imgix()` / `srcset()` responsive Prismic image helpers), `$lib/utils/vimeo` (`checkVimeoVideo()` server-side oEmbed existence check)
- **Utils (from `@reddoorla/maintenance/client`)** — `whenPageReady()` (readiness floor/ceiling around eager-image settlement) and `prefersReducedMotion()` for load-aware splash/intro gating; the starter ships no splash, but the MSOT, espada, and reddoor-website layouts show the pattern
- **Content** — `RichTextBody` (drop-in `PrismicRichText` replacement that rank-compresses editor-authored heading levels into a gap-free `aria-level` outline without changing visuals)

This library grows as new interactive functions or layouts are needed, allowing work from different projects to carry over rather than rebuilding from scratch.

### Animation action — `use:animateIn`

A Svelte action that attaches fade-up reveal behavior to any element. Defaults to viewport-triggered (via `IntersectionObserver` — reveals on first scroll into view); pass a boolean or `{ trigger }` option to drive it from state instead. Applies inline styles only, so it composes with whatever `class` / `style` the host already has. Respects `prefers-reduced-motion`.

```svelte
<script>
  import { animateIn } from "$lib/actions/animateIn";
  let isOpen = $state(false);
</script>

<!-- Viewport-triggered -->
<div use:animateIn>…</div>

<!-- State-triggered -->
<div use:animateIn={isOpen}>…</div>

<!-- With overrides -->
<div use:animateIn={{ duration: 1200, delayMax: 0 }}>…</div>
```

**Options:** `trigger?: boolean` · `duration?: number` (ms, default `2400`) · `delayMax?: number` (ms, default `400`; viewport mode only — position-based stagger) · `translateY?: string` (default `"50%"`) · `stagger?: number` / `index?: number` (viewport mode only — fixed per-step delay for grids and columns) · `failSafe?: number` (ms; viewport mode only — reveal anyway if the reveal has not run by then).

#### Revealing without the flash — `data-reveal`

The action can only hide its target once JS runs, which is well after the browser has painted it: content arrives in final position, sits there, then drops half its height and vanishes before floating back. For an **above-the-fold** element that is worth fixing, and the fix is to ship the hidden state in the server markup:

```svelte
<div data-reveal use:animateIn={{ failSafe: 2500 }}>…</div>
```

`app.css` hides `[data-reveal]` (under `prefers-reduced-motion: no-preference`) with the same opacity and the same travel the action writes inline, so the element is already hidden at first paint and hydration is a byte-identical no-op rather than a visible state change. The two halves are asserted against each other in `src/reveal-hidden-state.test.ts`, so they cannot drift.

Three rules come with it, and none is optional:

- **Pair it with `failSafe`.** Once the page has hydrated only the action can show an element the server hid, so a broken observer would leave it invisible rather than merely unanimated.
- **Keep the default `translateY`.** The CSS hides it at that distance; a call site passing its own travel must not ship the attribute, or CSS would hide it somewhere the action does not reveal it from.
- **Above the fold only.** Below it the flash is nearly unobservable, so the trade — a certain flash for a possible invisible element — does not pay.

Scripting-off browsers are covered by a `<noscript>` style in `app.html` that forces the two properties back, so a reader with JS disabled is never shown less than a crawler reading the SSR HTML gets. When scripting is on but the bundle never arrives, `app.css` shows everything after 5 seconds. `tests/interaction/reveal-no-js.spec.ts` measures all of it; `/dev/animate-in` carries the template's only server-hidden target.

## Recipes

Opt-in patterns that need an extra dependency live in [`docs/recipes/`](docs/recipes/) — currently the [flatpickr datepicker action](docs/recipes/datepicker.md) (`pnpm add flatpickr` to activate).

## SEO routes

`robots.txt` and `sitemap.xml` are server routes rendered **per request** (not static files, and not prerendered) so both emit absolute URLs on the host that actually asked.

**The `*.netlify.app` mirror is never indexable.** Every Netlify site answers on the client's domain _and_ on `<site>.netlify.app` from the same build. On any `*.netlify.app` host, `netlify/edge-functions/mirror-noindex.ts` adds `X-Robots-Tag: noindex, nofollow` to every response — prerendered and frozen pages and static assets included — `robots.txt` drops its `Sitemap:` line, and `sitemap.xml` lists nothing. The client's domain is untouched. The test is "is this a netlify.app host" (`src/lib/indexability.ts`), never "is this not the client's domain", so nothing needs changing at DNS cutover. Check it on the **production** netlify.app host, not a deploy preview: Netlify adds its own `noindex` to previews, so a preview shows the header whether or not this code set it. Keep test files out of `netlify/edge-functions/` — Netlify bundles every file there as a function, and a test file fails the deploy.

### Focus trap action — `use:trapFocus`

Apply to an overlay gated by an `{#if}` block: moves focus in on open (or to `[data-autofocus]`), cycles Tab/Shift+Tab within the overlay, and restores focus on close. **Options:** `onEscape?: () => void` · `enabled?: boolean` · `restoreFocus?: () => HTMLElement | null | undefined` (for triggers that unmount while the overlay is open). Not for `<dialog>` + `showModal()`, which traps natively.

### Motion-aware transitions — `$lib/transitions`

Import `fade`/`fly`/`slide` from `$lib/transitions` instead of `svelte/transition` — identical API, but durations collapse to 0 under `prefers-reduced-motion` (the CSS reset in `app.css` can't reach Svelte's JS-driven transitions).

### Micro-interaction utilities

`bump` / `negative-bump` (press feedback), `bob-on-hover` / `bob-always` (vertical wiggle), `pulse-always` (scale breathing), `boop` (one-shot rotate wiggle) — Tailwind `@utility` entries in `app.css`, all inert under `prefers-reduced-motion`.

## Getting Started

1. Fork/clone this repo and init a new project
2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Create a new Prismic repository
4. Update `prismic.config.json` with your new Prismic repo name
5. Start the dev server:

   ```bash
   pnpm dev
   ```

6. Deliver custom types and slices to Prismic through CI: run `reddoor-maint prismic-ci <repo>` once, then every merged model change is pushed by the `prismic-models` workflow. Never `prismic push`. Set the repository's simulator URL to `https://<site>/slice-simulator` once deployed, or Type Builder previews stay blank.
7. Build your site using slices for complex CMS needs, or custom types for simpler setups

## Scripts

| Command            | Description                      |
| ------------------ | -------------------------------- |
| `pnpm dev`         | Start dev server                 |
| `pnpm build`       | Production build                 |
| `pnpm preview`     | Preview production build         |
| `pnpm check`       | Svelte type checking             |
| `pnpm lint`        | Lint with ESLint + Prettier      |
| `pnpm format`      | Auto-format with Prettier        |
| `pnpm test:unit`   | Run unit tests with Vitest       |
| `pnpm test:smoke`  | Run Playwright + axe a11y checks |
| `pnpm prismic:gen` | Regenerate types and slice index |

## Project Structure

```text
src/
├── lib/
│   ├── assets/          # Icons, images, placeholders
│   ├── components/      # Reusable Svelte components
│   ├── utils/           # Utility functions
│   └── prismicio.js     # Prismic client config
├── routes/              # SvelteKit routes + Prismic preview
├── params/              # Route param matchers
└── app.css              # Global styles (Tailwind)
customtypes/             # Prismic custom type definitions
docs/recipes/            # Opt-in patterns needing extra dependencies
static/                  # Static assets (favicon; robots.txt is a server route)
```
