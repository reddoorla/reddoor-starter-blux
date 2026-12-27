# Reddoor Starter (Blux track) — Work Journal

Running log of build work: what was done, why, and where it landed.
Chronological — newest entry at the bottom. [README.md](../README.md) says what
the stack ships and how this track relates to the native starter; this is the
history of getting it there.

The convention is in [CLAUDE.md](../CLAUDE.md) under "The work journal". In
short: every working session appends a dated entry, prose over bullets, why
over what, and history is never edited to be right — a later entry corrects an
earlier one and says so.

---

## 2026-09-05 — Journal opened, and 276 commits summarised rather than reconstructed (`chore/work-journal`)

The journal starts today, so this first entry is a **backfill**: a deliberately
coarse summary written from the commit log, not from memory. Detail below this
line is trustworthy; detail above it is not, and nothing here should be cited
as though someone recorded it at the time. The commit log remains the record
for anything before 2026-09-05.

**What this repo is.** The Blux track of
[reddoor-starter](https://github.com/reddoorla/reddoor-starter) — a
full-history snapshot of the native SvelteKit 2 / Svelte 5 / Tailwind v4 /
Prismic template taken on 2026-08-31 at `82d93b0`, kept alive because it
carries the Blux render layer the native template then deleted. 139 tracked
files match `blux`: `src/lib/blux`, `blux-catalog`, `blux-frozen`, eleven
`Blux*` slices, the `/products/[slug]` and frozen-page routes, and the
the-pointe fidelity gates under `src/routes/dev/`. It is the render target of
`reddoor-maintenance/src/blux` and what `/new-site <slug> --track blux` clones.

**The eras, coarsely.** 276 commits, `initial` on 2024-02-22 to here: 72 in
2024, 68 in 2025, 136 in 2026. 2024 is essentially one month — 42 of its 72
commits land in March 2024, hand-building sliders, mastheads and placeholder
sections with one-line lowercase messages. 2024-07 through 2025-12 is slow
drift with long gaps: the Svelte 5 conversion (2025-04-15), Tailwind config
moved into CSS (2025-04-16), Vite 7 (2025-08-08), the transition overlay and
delayed link (2025-08). 2026 is where it becomes fleet infrastructure — pnpm
and TypeScript standards in April, the `animateIn` action built spec-first with
a written plan, a11y tests, then Node 24 + pnpm 11, the org's reusable CI
workflow, Renovate as a GitHub App, and the contact form. **July 2026 alone is
61 commits**, nearly all Blux: the catalog render pipeline (#78), the faithful
grid rhythm (#52–#66), the frozen-page render proven on `the-pointe-burbank`
and upstreamed (#82–#88).

**The trap that justifies this repo existing.** Verified 2026-09-01 and written
into the README banner by #2: `git merge starter/main` applies the native
template's 178 Blux deletions as clean, conflict-free removals. Only
`README.md` conflicts, so nothing warns you — the entire render layer is
silently stripped. Shared improvements are cherry-picked from the `starter`
remote, never merged.

**State as of this entry.** `main` at `182c663`, tree clean. Only four commits
are this fork's own: the bootstrap (`12e48d1`), the merge warning (#2), the
reusable-workflow bump to v1.4.1 (#4), and capped Prismic srcset widths with a
real `sizes` on every image (#5). In flight: a second worktree at
`.worktrees/reply-copy` holds `feat/cms-reply-copy` at `3500a65`, untouched by
this session.

**What changed today.** `CLAUDE.md` has never been tracked in this repo's
history — it was absent at the snapshot point and never added after — so it now
exists, carrying the work-journal convention plus the merge trap above. Every site cloned from this track now
starts with the convention rather than acquiring it later.

## 2026-10-04 — The simulator leaves the public pages' bundle; an encoded path gets the simulator's framing (#39, cherry-pick of reddoor-starter#168)

Cherry-picked from the native starter, not merged, per this repo's CLAUDE.md. The full reasoning, including the four fixes that were measured and failed, is in reddoor-starter's journal entry of the same title. In short: the `@prismicio/svelte` barrel statically re-exports `SliceSimulator`, so Rolldown put `@prismicio/simulator/kit` in the barrel's shared chunk. The fix is a Vite plugin (`scripts/prismic-barrel.ts`) that declares that one re-export-only module side-effect-free. The framing hook now asks `event.route.id`, not the raw pathname.

Blux carried more weight than the native starter, so it shed more. Each node's static-import closure, gzipped, before → after: home 57,927 → 53,705, `[uid]` 72,170 → 67,947, `/dev/blux-page` 56,304 → 52,124, `/dev/blux-pointe` 62,951 → 58,716, `/dev/a11y-fixtures` 59,999 → 55,505. Before, all five reached the simulator chunk. After, only `/slice-simulator` does. From `vite preview`, `/slice%2Dsimulator` went from `SAMEORIGIN` / `frame-ancestors 'self'` to the widened policy with no X-Frame-Options, and `/contact` stays `SAMEORIGIN`.

Two conflicts were resolved by hand. `vite.config.ts` kept blux's plugin list, which has no `privacyServices`, and added `prismicBarrel()`. This journal kept blux's history. Mutations re-run here all went red: the plugin removed, the hook back on the pathname, and the simulator markers missed.

The review follow-ups from reddoor-starter#168 came over the same way, by patch and not by merge. The first adds a test that each framed route id names a real `+page` directory, so a move into a route group cannot unframe the page silently. The second adds a smoke spec that asks the server for `/slice%2Dsimulator`; its control here is `/contact`, because blux has no `/privacy`. The third makes the build test fail rather than skip under `CI`. The fourth tightens the barrel guard so it rejects `export {} from` and `export * from`.
The production client was run in a browser too. Under `vite preview` and headless Chromium, `/contact`, `/slice-simulator` and `/slice%2Dsimulator` each returned 200 with no console or page errors, and both simulator paths rendered the simulator root.

## 2026-10-05 — The cloud-session hook, picked from the native starter (cherry-pick of reddoor-starter#167, `9fb434b`)

The native starter gained a SessionStart hook on 10-04 (reddoor-maintenance
Operator decision 70). Without it, a Claude cloud container cannot launch
the browser that the lockfile's Playwright names: the image's
`/opt/pw-browsers` lags behind it. On the native side that turned the axe
gate into `no results written`. This track's lockfile resolves the same
`@playwright/test` range, so it would hit the same gap, and `pnpm test:smoke`
needs that browser too. The hook is gated on `CLAUDE_CODE_REMOTE=true`, so
CI and laptops never run it.

It came across as a cherry-pick, per the rule above. Two parts of the
native commit did not apply as they were. The native CLAUDE.md sentence it
edits does not exist here, so this file gets its own short paragraph
instead. The hook's failure messages named `pnpm verify` and
`pnpm test:a11y`, which this track does not have, so they now name
`pnpm lint`, `check`, `test` and `test:smoke`. The `.gitignore` change
applied unchanged: `.claude/*` stays ignored except `settings.json` and
`hooks/`.

## 2026-10-05 — Tests build; they don't freeze: the hook and the tiers, picked from the native starter, and the fidelity gates split by what a red means (cherry-picks of reddoor-starter#169 and #180)

This PR brings over the native starter's pre-commit prettier hook (#169) and its three test tiers (#180). Both were cherry-picked, not merged, per the trap above. The reason is the same one roalson-interests#256 gave: a test that an agent built against a comp turns into a fence around a design decision once a human takes the site over. Blux needed it more than the native track, because every Blux site inherits the-pointe fidelity specs, and those sat inside the required check with a page-height band (15000–15700px at 1440), computed flex-basis, padding, font-size and an exact nav list.

The cherry-pick of #169 broke the lockfile, leaving a duplicate `tinyexec` key. pnpm then re-resolved and upgraded unrelated dependencies, so I threw that version away. The lockfile in this PR is blux's own, plus `pnpm add -D lint-staged simple-git-hooks`, which is the minimal diff. The cherry-pick of #180 conflicted in six places:

- It deleted COMPONENTS.md, STARTER.md and theme-contrast.test.ts, and those deletions were kept, because this track never had them.
- CLAUDE.md, this journal, accessibility.md, CtaBanner.test.ts and slice-simulator.spec.ts kept blux's version and were then edited by hand.

That conflict had a casualty that only surfaced in review. The `@smoke` tags on `slice-simulator.spec.ts` were in the dropped hunk (native tests `/privacy`, blux tests `/contact`). So under `--grep @smoke` the X-Frame-Options and frame-ancestors contract ran in no gate tier at all. The tags are now back on all four tests.

The fidelity gates were split by what each assertion would tell a client:

- **`@smoke` (gate).** A new frozen-render contract test checks four things: no `⟦` slot token survives, there are no page errors, `nav` and `footer` are present, and the nav contains "Vision" and "Contact Us" (containment, not the list). The pointe catalog test is tagged as is. It checks the fixture data, the map markup and that there are no errors, and its footer is now found by the `contentinfo` role, not a bare tag.
- **Scaffold.** The height band and the computed-style visual layer stay untagged. Two comments in them said "never weaken the assertion"; they are gone, because in the scaffold tier a human's design change is allowed to make them stale.

Playwright went from 8 `@smoke` tests of 20 to 14 of 21. In a local browser run, all 14 passed (51.8s, on an isolated `REDDOOR_SMOKE_PORT` so that the reddoor-website run in the same container could not lend this run its dev server). I added the native skip-link and `main#main-content` assertions to `tests/a11y/fixtures.spec.ts` (WCAG 2.4.1); #180 carried them, but blux never picked up the commit that introduced them. Breaking the layout's `href="#main-content"` turned all three fixture tests red, and they went green again once it was restored.

Unit side: 679 passed, 3 skipped (685 before). Changes by file:

- **Grid, SplitFeature, presentation, layout and the catalog cells.** These pinned the 4% column gutter four ways: a `GRID_GUTTER` literal, the `md:gap-x-[4%]` class string, and `calc(N% - 2%)` reserves. Those are replaced by coupled checks:
  - The rendered row's gap-x percentage equals the imported `GRID_GUTTER`.
  - Each cell's reserve ×2 equals the row's gap.
  - k cells plus the gutters fit in 100%.

  Review caught that my first rewrite still restated `rowCellBases`' formula without its ceil-to-4-decimals rounding, so 55 consistent gutters between 1.0 and 10.0 went red, 4.2 among them. The wrapping-grid case now checks the property instead.

- **The overlay caption guard.** It had become conditional on `opacity-0`. A slide-up reveal with no touch or focus variant passed silently. That is exactly the regression the test exists for: captions stranded on phones and for keyboard users. It now maps each class that hides the panel at rest to the classes that undo it, and requires an undo under hover, `hover:none` and `focus-within`.
- **Three `never leaks _valign/_fill/_overlay as CSS` assertions could never fail.** jsdom drops the invalid declaration, and so does a browser, so a client could never see the leak. They are deleted, not rewritten.
- **CtaBanner.** The test now computes contrast from the theme in Tailwind's cascade order: theme.css, then blux-theme.css, then app.css. Its `toHex()` reads oklch too. The native copy has the same gap: reddoor-starter#183.
- **artifacts.test.ts was vacuous.** Its guard compared the package name with `sveltekit-prismic-starter-t-lemos`. The 08-31 track split renamed the package to `sveltekit-prismic-starter-blux`, so the guard had passed with zero assertions ever since. It is now `it.runIf(...)` on the real name, so a scaffolded site reports it as skipped rather than as passed. beachfront-dentistry carries the same stale guard.

Found and not fixed: LocationMap's default inactive tab is white on rgb(145,159,173), 2.70:1, below AA (#41). The fallback is the-pointe's transcribed design value, so a replacement is a design call.

CLAUDE.md said "there is no `pnpm verify` here". That was wrong before this session began: `verify` predates the hook and runs lint, check, build and test, without the native axe step. Its nightly row named a "frozen carousel timing" spec, which does not exist. Both are corrected.

## 2026-10-26 — SvelteKit 3 and adapter-netlify 7 for the Blux track (#51)

Kit 2.70.3 → 3.1.0 and adapter-netlify 6.0.4 → 7.0.1, for GHSA-27mw-82g8-phjj. This supersedes Renovate's #48 and #45. The native starter's own migration (reddoor-starter#187 and #188) was cherry-picked, never merged: this repo's first trap is that a merge strips the Blux layer, and the cherry-pick conflicted in 17 files for the same reason. Every file blux had already deleted (the privacy route and services, `page-load.ts`, the `/dev` guard test, two native-only docs) stayed deleted. Blux's own route loaders, eslint config and CSP test were kept. The operator chose one PR into `main` over the staging flow (`reddoor-workspace` `decisions/2026-10-26-1522-blux-kit3-staging-or-main.md`): a template has no Netlify site, so a `staging` branch would have nothing to be checked against. `ci.yml` names a `netlify-site`, and the deploy-preview comment builds a URL from it, but no such site exists; the link 404s.

The config moved by hand, not by taking the starter's file. Blux's `svelte.config.js` had drifted from the starter's on purpose: the frozen-site and Google Maps CSP, the `/cdn-cgi/` and missing-id prerender handlers, and wider img- and connect-src. It had also never taken three later starter additions: `object-src`, the Prismic toolbar, and the repository frame-src. So `sveltekit.config.js` is blux's own policy in kit 3's flattened shape. The review confirmed the served CSP header is byte-identical to kit 2's apart from the nonce, both plain and with Maps plus a frozen artifact. Kit 3 types each CSP source as a literal template, which svelte-check enforced on blux's `string[]` Maps spreads (4 errors); they are `const` now. `error(404, { message })` became `error(404, message)` after kit 3 warned `error_body_deprecated` in the smoke run's server log.

Belief corrected on contact: that `Seo` was the only place the prerendered origin reached. Round 1's review found `ProductDetail`'s share links built from `page.url.href`. Under kit 2, `prerender.origin` made that the production origin. Under kit 3 the prerendered `/products/<slug>.html` shared `http://sveltekit-prerender/products/oak-table` on Facebook, Twitter and Pinterest. Hydration rewrote the links, so only no-JS visitors and anything reading the static HTML saw it. The existing test asserted the encoded url on a live `page.url`, so it never met the prerender placeholder. They now go through `canonicalUrl`, and `ProductDetail.prerender.test.ts` fails with `page.url.href` restored.

Measured. `pnpm verify`: svelte-check 0/0, 704 unit tests, 14 `@smoke`, including the the-pointe catalog fixture, the frozen render contract and the Blux band axe check. The full e2e suite is 21 of 21 on this branch and on `main`. The brief's prerender-origin mutation needed real content, because the template prerenders nothing on its placeholder repo. So blux was built on 29-navy's Prismic content, which reads publicly: with `URL` set, 4 files, 1 carrying the production origin, none the placeholder; with `URL` unset, `index.html` carries the placeholder. Dropping `csp` from the config fails two tests. Not covered by any test, here or at base: deleting the frozen `/cdn-cgi/` branch, `handleMissingId` or the Maps CSP condition still passes the whole suite (filed).

## 2026-10-27 — Fleet test audit: the design-value pins go, the four layout contracts stay (#53)

Why: the fleet test audit (reddoorla/reddoor-workspace `audits/2026-10-26-fleet-test-audit/report.md`, batch C for the Blux starter) flagged 82 assertions here and found six tests that break "Tests build; they don't freeze". The reviewers wrote nine mutants against what the audited diff removed. Two were still caught on the branch, three were judged design values, and four were real bugs the diff would have let through. One mutant (`collection-extra-link-outside-cards`) never caught anything a client would notice.

What went, and why it was safe. `animateIn.test.ts`'s exact `toBe("400ms")` became two value-free relations: `delayMax: 0` gives no delay, and a larger `delayMax` gives a larger delay than the default. The two mutants it no longer catches (dividing by `outerWidth`, capping at 600 ms) only shorten a stagger; content still reveals. `ProductListing.test.ts` no longer counts exactly three links: it asserts one `/products/<slug>` link per product, so a heading anchor or a back link is a designer's call. `BluxCollection.test.ts` counts only the card list's anchors. Those two files are byte-identical in the Blux sites, so their hunks are also published as an inherit patch for those copies. Grid's wrapping-grid test drops `toBeCloseTo(GRID_GUTTER * 3 / 4)`. The probe shows its mutant (reserving per cell, not per line) is still caught elsewhere on the branch.

The source change: Grid.svelte's row gap was the literal `md:gap-x-[4%]`, kept "in sync" with `GRID_GUTTER` in `presentation.ts` by a comment. The row now sets `--grid-gutter` from `GRID_GUTTER`, and the gap is `md:gap-x-(--grid-gutter)`. One number now feeds both the reserve and the gap. The production build emits `.md\:gap-x-\(--grid-gutter\){column-gap:var(--grid-gutter)}`.

Kept, each proved red by its mutant (4 red of 4, `mutate.mjs --in-place` at the commit before this entry):

- `grid-cell-drops-basis`: the cell-consumes-`--cell-basis` wiring check in Grid.test is back as it was. It names no width. Without it, a cell losing `md:basis-(--cell-basis)` stacks every Blux row full width on desktop while the custom property still reads correctly.
- `grid-gap-drifts-from-gutter` (probe verdict `manual`): the reviewer's mutant edited `md:gap-x-[4%]`, which no longer exists, so I judged it by reading. The diff's new check only reads `--grid-gutter` off the row's style, which stays set if the gap class is dropped or hard-coded. Grid.test now also asserts that the row's gap class consumes the variable. The post-diff analogue mutant, `md:gap-x-[5%]`, turns it red.
- `split-gap-wider-than-reserve` and `split-media-cell-drops-reserve`: the deleted SplitFeature test, "reserves half the row's column gutter out of each cell's basis", is restored unchanged. It asserts a relation (reserve × 2 = gap) and names no value, so a designer can move the gutter as long as both sides move. I did not route SplitFeature through `--grid-gutter` the way Grid now is: that is a component change beyond this audit.

Checks: prettier and eslint clean; 113 vitest files, 701 passed and 3 skipped; `vite build` green. svelte-check showed 24 errors in the worktree, all in untouched route files (`./$types` not found). Kit 3 writes `$app/tsconfig` into `node_modules`, and the worktree's `node_modules` is a symlink to the clone's, so the generated `rootDirs` pointed at the clone's `.svelte-kit/types`. Run from the clone at the branch SHA, svelte-check was 0 errors, 0 warnings. That surprised me: with kit 3, a worktree that borrows `node_modules` cannot type-check its own routes. No Playwright spec changed.

## 2026-10-27 — `@prismicio/svelte` 3, with the slice simulator's slot turned into a snippet (reddoor-maintenance P1-80)

Ported from reddoor-starter's commit for the same change, applied by hand rather than cherry-picked because the two lockfiles differ. v3 (published 10-27, peer `@sveltejs/kit ^3`) makes `SliceSimulator` a Svelte 5 component taking `children: Snippet<[{ slices }]>`, so the `<SliceSimulator let:slices>` form fails `svelte-check` after the bump (`'$$_rotalumiSecilS0.$$slot_def' is of type 'unknown'`, `src/routes/slice-simulator/+page.svelte:7:26`). Measured on this branch: 1 error with the bump and the old file, 0 with `{#snippet children({ slices })}`; `pnpm verify` then green, 704 unit tests and 14 `@smoke`. The snippet form does not typecheck on 2.x, so bump and change land together. Nothing renders `/slice-simulator` inside Prismic's builder, so the type check and the build are the evidence, not a test.

Not done here: `src/lib/components/PrismicPreview.svelte` is still the local kit 3 copy. 3.0.0 is the kit 3 release it was waiting for, but upstream's `kit/PrismicPreview.svelte` differs from the copy (route-prefix handling), so switching back is a separate change, filed on reddoor-starter.

## 2026-11-09 — `@types/node` declared at `^24.19.2`, so lock-file maintenance cannot drop Node's types (reddoor-workspace P1-106)

Nothing here declared `@types/node`. It sat in the lockfile only as the optional peer of vite, vitest and sharp, at 26.6.2, and no package in the graph depends on it outright, so pnpm keeps it only while an old lockfile remembers it. A clean relock forgets it. Measured on `main` (`274dd5a`): with `node_modules` moved aside and the lockfile deleted, `pnpm install --lockfile-only` writes a lockfile with no `@types/node@` at all, and `pnpm check` then fails with 36 errors in 11 files (20 `Cannot find name 'process'`, 8 `'node:fs'`, 6 `'node:path'`). That is what lock-file maintenance #55 has been doing since 11-03: its `ci / ci` is red with the same three messages. roalson-interests hit the same thing on 11-09 (its #344, 146 errors; fixed by its #346). With a lockfile that still had the peer, the relock did not reproduce it, which is why this hid: a relock over existing `node_modules` reuses the old resolution.

The fix is the one Roalson took: `pnpm add -D @types/node@^24.19.2`, matching `.nvmrc`'s Node 24, not the 26 the peer had drifted to (Node 26 is held fleet-wide). The lockfile change is only `@types/node` 26.6.2 → 24.19.2 and its `undici-types` 8.9.0 → 7.24.6. `pnpm verify` green: svelte-check 0 errors, 704 unit tests, 14 `@smoke`. The mutation: on this branch, removing the new line and relocking clean brings back the same 36 errors. Once this lands, #55's next rebase should go green.

## 2026-12-03 — The smoke config passes `--bypass-lock` to vite 8.4+ (reddoorla/reddoor-maintenance#2317)

vite 8.4.0 refuses a second `vite dev` for the same project, whatever the port: "Found another Vite dev process for this project ... Pass --bypass-lock". This site's `playwright.config.ts` carries the smoke-suite recipe's R1.1 block, which replaces the shared base's `webServer` whenever `REDDOOR_SMOKE_PORT` is set. That is the central smoke audit's path, and since reddoorla/reddoor-maintenance#613 also any run on a base new enough to set the port itself. So maintenance's fix (reddoorla/reddoor-maintenance#2315, reddoorla/reddoor-maintenance#2316) never reached it. The config now carries the template's inline `viteHasCommandLock()` and appends ` --bypass-lock` only when the site's own `node_modules/vite` is 8.4 or later. vite 8.3 rejects the flag (`CACError: Unknown option --bypassLock`).

This site is on vite 8.3.8, so today the command is unchanged and nothing behaves differently. The fix is in place for the Renovate bump to 8.4. The change was proved end to end on reddoorla/1836dig#76: with an unflagged dev server up, `reddoor-maint audit --only smoke` failed on the lock before and passed after. Three mutations went red there: removing `${lockBypass}`, forcing the check false on 8.4, and forcing it true on 8.3.8. `reuseExistingServer` is left as it was.

## 2026-12-07 — prettier-plugin-svelte ^4.2.0, and the reformat it asks for (this PR, into `main`)

Renovate's non-major PR #65 went red at `prettier --check`, its first CI step, because its lockfile moved `prettier-plugin-svelte` 4.1.1 → 4.2.0 inside the old `^4.0` range. 4.2.0 stops hugging closing tags and puts an element's text on its own lines. This PR takes the plugin to `^4.2.0` here (only the plugin's own lockfile lines change) and reformats exactly the 5 files 4.2.0 flags, the same list CI named: `src/lib/blux-catalog/BluxCell.svelte`, `src/lib/blux/CarouselFrames.svelte`, `src/lib/components/Nav.svelte`, `src/lib/slices/BluxMediaText/index.svelte`, `src/lib/slices/BluxText/index.svelte`.

The reformat changes no output. Every reformatted file compiles byte-identical, client and server, under svelte 5.57.3 (this branch) and 5.60.2 (Renovate's); the comparer passed its control first, where a planted ` x` gives a difference. Restoring `src/lib/blux-catalog/BluxCell.svelte` fails `--check` on that file alone, and the reformatted files also pass under Renovate's prettier 3.10.2. This repo's Renovate PRs target `main` with no `staging`, so the fix goes straight to `main`; Renovate's #65 and its lock-file maintenance PR rebase onto it and go green. Renovate's branch itself is not touched.

The same cause was fixed on about twenty fleet repos in November (reddoorla/reddoor-maintenance#2150 and reddoorla/reddoor-maintenance#2237); this repo was not in those sweeps. A lockfile census of every repo with an open Renovate PR on 12-07 found eight still on 4.1.1, and each got this same PR.

## 2026-12-15 — A pre-commit leak guard: gitleaks on the staged changes, cherry-picked from reddoor-starter#260 (reddoor-workspace P1-148)

This is the same change as reddoor-starter#260, cherry-picked, not merged, per the fleet rule. The pre-commit hook now runs `gitleaks git --pre-commit --staged` before lint-staged, so a possible secret blocks the commit with its value redacted. This starter's own history holds a client's Google Maps key in a page capture (`src/routes/dev/blux-frozen/the-pointe.html`), which is why the hook exists. gitleaks has no npm package, so the hook fetches a pinned release (8.30.1) into `~/.cache/reddoor-gitleaks` on first use, checked by sha256. Offline, or on an unknown platform, it lets the commit through and says so; a sha256 mismatch blocks. `.gitleaks.toml` copies the fleet allowlist in reddoorla/.github's `ci.yml`, whose capture paths already include `src/routes/dev/blux-frozen/`. With that config this repo's tree scans clean. The five tests in `scripts/hooks/gitleaks-staged.test.ts` pass here unchanged, and their two mutations were run on the starter.

Review round 1 on reddoor-starter#260 was dirty: one major and four minors. The fixes are carried here unchanged. The hook no longer uses `--verbose`, which prints the matched line with only the secret masked; it prints only rule, file, line and fingerprint. Only a leak blocks a commit: a broken cached binary is dropped and reported as not scanned. The cache install is atomic. A missing sha256 tool reads as not scanned, and a branch that predates the script skips the scan instead of failing.

Review round 2 on reddoor-starter#260 was dirty, and its major came from the round-1 fix: a bad `.gitleaks.toml` deleted a good cached binary on every commit. The fix is carried here unchanged: the binary is dropped only when `gitleaks version` no longer runs. The cache `mkdir` failure now reads as "not scanned", and the test and doc nits are fixed too.

## 2026-12-16 — The page loaders answer 404 only for a miss; an outage is a 5xx (reddoor-workspace P1-145)

Both `[[preview]]` loaders wrapped `getPageDoc` and `loadCollections` in a bare `catch { error(404) }`, and `getFrozenPageDoc` returned `null` on any error. So a Prismic outage, a bad token or a wrong repository name answered "Page not found". At runtime (the preview routes, and any path not prerendered) a visitor or an editor saw a 404 page for an outage, and nothing showed the failure. `getPageDoc` also threw only the last type's error, so an outage on `page` followed by a miss on `catalog_page` read as a miss.

The bare catch was also what made the Blux track immune to the unpublished-type 500 that reddoor-starter#261 fixed: it hid that `ParsingError` too. So this change keeps that case a 404 on purpose. The new `isMissingDoc(err, type)` in `page-doc.ts` is a miss for a `NotFoundError` that is not a `RepositoryNotFoundError`, and for the `ParsingError` "unexpected field 'my.<type>.uid'" on that type. Anything else rejects. Measured with `@prismicio/client` 7.23.1 on 12-16. On roalson-interests, which has pages, a missing uid answers `NotFoundError`. On the-pointe-burbank, which has none, `page` and `catalog_page` answer that `ParsingError` with their own field names. On `frozen_page`, which the Pointe does publish, a missing uid answers `NotFoundError`. The placeholder repo answers `RepositoryNotFoundError`. Every Blux repo meets the parse error on the page type it does not use, so the match must be exact per type.

`getPageDoc` now resolves `null` when no page type has the uid and rejects at once on anything else. The loaders lose their try/catch and answer 404 on `null`. `getFrozenPageDoc` uses the same predicate. The placeholder repo could no longer lean on the catch, so both loaders now answer 404 before any query on it, as the native starter's loaders do. Without that guard the placeholder build fails its prerender (`500 GET /`, `RepositoryNotFoundError`), which was measured as a mutant.

The test stubs had used a plain `Error` for a miss, which is not how the real client misses. They now throw `NotFoundError`. Five mutants went red on the new unit tests: catch-all in `getPageDoc` (the old behaviour, 2 red), every `ParsingError` read as a miss (1), no `ParsingError` branch (4), a wrong repository read as a miss (1), and `null` on any error in `getFrozenPageDoc` (1). `pnpm verify` passes: svelte-check 0 errors, 723 unit tests, 14 `@smoke`.

Review round 1 (Opus, three lenses) was dirty: one major and two minors. The major came from this change. The bare catch had also hidden a query that Prismic cannot parse. `@prismicio/client` escapes `"` but not `\`, so the path `/foo%5C` reaches `getByUID` as `foo\` and breaks the query (`ParsingError: ']' expected`). With this change that would have been a 500 where it had been a 404. Measured on roalson-interests: an odd run of backslashes or a newline breaks the query. Quotes, brackets, spaces, `é` and a 3000-character uid all miss cleanly. No Prismic uid can hold a backslash or a control character, so `getPageDoc` now answers `null` for such a uid before it queries. The frozen path queries only committed artifact uids, so it needs no guard. The native starter's `loadPage` has the same 500 since reddoor-starter#261. That is out of scope here and suggested as a separate task. The minors: the loader had no test of its own, so `[uid]/page.server.test.ts` now covers a page, a miss, an outage, a backslash and the placeholder. The second minor is in the PR body: an expired preview token is now a 5xx, by design. Three new mutants went red: no backslash guard (2 tests), no 404 on `null` (2), and no placeholder guard (1). `pnpm verify` passes: 729 unit tests and 14 `@smoke`.

## 2026-12-24 — `@reddoorla/maintenance` 0.97.0 to 0.126.0 (#50)

The first run of the weekly worker for held bumps (reddoorla/reddoor-workspace `briefs/2026-12-24-review-workers/07b-held-maintenance-bumps-continuation.md`). The operator's Q12 answer lets a template land on green CI. No code a visitor or the form meets changes: `images` and `forms/prismic` have the same bytes in both published packages, and `forms` differs only in chunk names. The looser baseline CSP of 0.105.0 does not arrive either, because this template writes its own policy and takes only `SVELTE_EVENT_REPLAY_HASH`, which is unchanged.

What does change is the a11y audit in CI. It now scans a production build it makes itself, waits for hydration, and fails text that has the colour of its own ground or that axe could not measure. It passes: 0 violations. It scans the two `/dev` fixtures only, not `/` or `/contact`. A new clone gains one thing: until Prismic is wired, a missing page in its own `reddoor.a11yRoutes` is skipped instead of failing (0.98.0). The bump also ends a peer mismatch: 0.97.0 asked for kit 2 while the template runs 3.5.3.

The review found one gap that was here before: the template's policy does not admit the Prismic toolbar's scripts (#79).

Usage: recorded in the home base entry for this session (`journal/`, 2026-12-24, held bumps continued), because one session did five repos.

## 2026-12-26 — Tests for the Blux-only config branches, the toolbar in the CSP, and previews that open their page (#80, #82)

Part of the fleet issue cleanup (reddoorla/reddoor-workspace `briefs/2026-12-26-issue-cleanup/pkg-starters.md`); most of its work was in reddoor-starter, whose journal has the longer entry.

#80 closed #52 and #79. The three Blux branches of `sveltekit.config.js` had no test, so a merge from the native starter could have dropped one with CI green. The Prismic toolbar was refused by our own policy. The first version of the CSP test searched for `prismic.io` as a substring, and CodeQL was right to refuse it: the test now compares whole sources.

#82 closed #81, which this work found and filed: every Prismic preview opened the home page, because the preview route passed no link resolver. The native starter had fixed that in its #164 and the fix never came across. Porting it was not enough. The resolver named `page` and `catalog_page`, and this repo also renders `frozen_page`, so a frozen page's preview still opened the home page. An existing test asserted exactly that, as correct. The review caught it, not the port.

Not tried against a live Prismic repository.

Usage: recorded in the home base entry for this session (`journal/`, 2026-12-26, starter issues), because one session did three repos.

## 2026-12-26 — The map's unselected tabs are readable (#41)

White on the default grey-blue was 2.70:1. The ground is now `#647586`, 4.74:1, the operator's pick (reddoorla/reddoor-workspace `decisions/2026-12-26-1721-small-colour-shifts-and-nine-accepts.md`). It was the Blux widget's own colour, transcribed, so a faithful port had carried the defect with it. The test measures the default pair and pins neither colour. A site that sets `--blux-map-tab-bg` keeps its ground; one that sets only `--blux-map-tab-text` would get the new ground under its own label. No site checked sets either. A site that already has its own copy of the file is not changed.

Usage: recorded in the home base entry for this session (`journal/`, 2026-12-26, starter issues), because one session did three repos.

## 2026-12-26 — Tailwind first, with a check, and Reddoor's motion defaults (reddoor-maintenance#1808)

Ported from the native starter's #292, whose journal has the reasons. `docs/styling.md` is the standard, `src/styling-rules.test.ts` its check. Three component `<style>` blocks stay as named exceptions, two of them only because they are older than the standard; two went, and three fixed inline styles became classes.

**The modal's entrance had never played here either**, for the native starter's reason: Svelte renamed the keyframes and the class could not find them. It plays now, except for a visitor who asks for reduced motion.

**The native starter's #230 had never been carried over.** `ease-fast-slow`, on both triggered animations, compiled to nothing here, because `--transition-*` is a v3 name. The token is `--ease-fast-slow` now, and `src/theme-utilities.test.ts` came with it, taught to load the two Blux stylesheets. It found `bg-surface` on SectionGrid's tiles, a colour nobody declared; dropping it changes nothing on screen. The four `--screen-*` tokens went too: v4 reads `--breakpoint-*`, so `md:` has always been Tailwind's own 768px and `xl:` 1280px, not the 1340px written there. #230's correction of what an unmarked reveal does at hydration (it dips, it does not vanish) came too.

**The review found the check would have stopped the first frozen site.** The freeze writes one stylesheet a page into `src/lib/blux-frozen/frozen/`, and the check knew only the dev fixture's. That folder is excepted by name now.

**A comparison that proved nothing.** The first before-and-after pictures matched to the pixel because both sides were error pages: blocking addresses with "prismic" in them had blocked `$lib/prismicio` too. Run again, the dev pages match at 1280, 900 and 390, and the darkening layer differs by at most 1 in 255.

Usage: recorded in the home base entry for this session (`journal/`, 2026-12-26, issue cleanup 32), because one session did three repos.

## 2026-12-26: A hung Prismic, and a page whose script never arrives (reddoorla/hedloc#88, #66, #71)

**The contact form can no longer lose a message to a hung Prismic, once the package catches up.** The limit itself is in `@reddoorla/maintenance` (`resolveReplyCopy` gives each read 2 seconds); this starter gets it with its next version bump. What had to change here is the adapter in `src/lib/server/reply-copy.ts`: it dropped the second argument of each read, and that argument carries the signal that ends a hung request. Prismic's client shares one in-flight request per URL and signal across the process, so without it one hang would hold up every later page load in a warm function.

**A page whose script never arrives shows itself after 5 seconds** (reddoorla/hedloc#66). The `<noscript>` style covers scripting being off, not a blocked or failed bundle, which left reveal blocks at opacity 0 and images blurred for good. If the script turns up after that, nothing hides again for the visit.

**The 5-second clock runs on `<html>`, not on the hidden things.** Hedloc's version animates each block and image. Review showed what that costs a template: an image lost its own opacity and its own entrance animation to the fallback, and on a page with no marked block the layout could not tell the fallback had run, so a late script hid content being read. With the clock on `<html>` the layout can always read it, and an image has only its blur lifted.

**The first version on `<html>` did nothing for images in Safari.** WebKit ignores a keyframe's `to` for a custom property that has no start value, so the image stayed at `blur(40px)` for good while every test, all in Chromium, passed. The keyframes now start from 40px, and a unit test holds that number to the one `.progressive-img` falls back to. With the start value removed, 4 of the browser tests fail in WebKit.

**A frozen page keeps its blocks too.** Its blocks are visible from first paint, and `FrozenPage` hides the ones below the fold when it mounts, to reveal them on scroll. When the script comes over 5 seconds late it now leaves them alone, because someone may be reading.

**A leftover timer is stopped** (reddoorla/hedloc#71): under reduced motion, a server-rendered reveal block removed from the page kept its release timer.

**With scripting off, images here stayed blurred.** The native starter's `<noscript>` style lifts the blur and this one's did not; it does now, with the native starter's test.

**Two of the new browser tests passed here for nothing at first.** This repo's Playwright config sets `reducedMotion` at the top level of `use`, which outranks `contextOptions`, so the specs ran with motion reduced and had nothing hidden to watch. They set the top-level option now. The three that failed gave it away.

Usage: recorded in the home base entry for this session (`journal/`, 2026-12-26), because one session did three repos.
