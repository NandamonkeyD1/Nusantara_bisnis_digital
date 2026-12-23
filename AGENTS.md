# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
- `upgrading-laravel-rust` — Upgrading `laravel-rust` to the latest release and applying applicable changes from the bundled `docs/upgrade.md`.

<!-- ASTRYX:START -->
Astryx v0.7.19 · 174 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

UI VERIFICATION CHECKLIST (added 8 Des 2026 after user caught regressions the screenshots missed — run before calling any UI work done):
1. CSS layer order: `resources/css/layers.css` must declare the cascade-layer order BEFORE theme CSS loads, or Tailwind preflight (`h1{font-size:inherit}`) silently flattens every Astryx Heading to 16px/400. Verify with computed styles in a real browser: h1/display heading font-size and weight must match the Astryx token (e.g. display-1 ≈ 61px/700), never 16px.
2. Spacing is measured, not eyeballed: card padding ≥24px, table cell inline inset ≥20px, section gaps consistent (28px). No `density="compact"` on tables/lists; no content block without a card container.
3. Dark mode is verified per page, not assumed: screenshot light AND dark (desktop + 390px) for every changed page; illustrations/mockups must read correctly in both themes (no `bg-surface` skeleton blocks that collapse to black in dark).
4. No mid-word breaks: stat values (Rp amounts), table headers, and labels must not wrap mid-word/number at desktop or 390px — check the actual rendered text lines.
5. Mobile: no horizontal overflow at 390px except data tables (which scroll horizontally by design); hero stats form one even row/grid, nothing orphaned on a second line.

ECC VERIFICATION GATE (adopted 8 Des 2026 from ECC/Everything Claude Code, MIT — methodology adapted, not the Claude Code runtime): before claiming any BND work complete, run the gate in skill `local-ecc-bnd-verification-gate` — PLAN (read-only planner, search-first via `local-ecc-search-first`) → TEST/RED (witness the failure) → IMPLEMENT (GateGuard fact block per file; never weaken configs to pass) → REVIEW (independent verifier subagent with confidence gate; security pass for auth/tenant/billing/migration changes, checklist in `local-ecc-bnd-security-checklist`) → VERIFY (fresh pipeline: build, types, clippy+check, full cargo test, secret grep, diff review, astryx doctor, UI-1..UI-5 measured checks above, smoke) → REMEMBER (lessons as manual instincts). Visual regressions are codified as named specs REG-UI-1..5 in `local-ecc-visual-regression-gate`; a bug caught by the user must leave a named regression spec before its fix is called done. Domain skills: `local-ecc-rust-patterns`, `local-ecc-database-migrations`, `local-ecc-api-design`, `local-ecc-react-patterns`, `local-ecc-react-testing`.

PLAYWRIGHT VISUAL GATE (installed 8 Des 2026): the UI-1..UI-5 checks above are executable — `npm run gate:ui` runs the Playwright suite in `tests/e2e/` (REG-UI-1..5 + REG-EFFECTS-1 across 8 pages × desktop 1440/mobile 390 × light/dark, real-login storageState auth) against production and prints a PASS/FAIL summary per spec. For any UI change, a green `npm run gate:ui` run in the claim turn is mandatory VERIFY evidence alongside astryx doctor; a red spec is fixed at the root (never by weakening thresholds without element-level evidence recorded in the spec). How it runs, the SSH relay, and calibration notes: `tests/e2e/README.md`.

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then Tailwind utilities backed by tokens. No raw hex/px.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded/arbitrary value (bg-[#fff], p-[13px]) with the component or a token-backed utility.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
