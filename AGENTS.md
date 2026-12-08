# Agent Instructions

> This file is mirrored across CLAUDE.md, AGENTS.md, and GEMINI.md so the same instructions load in any AI environment.

You operate within a 4-layer architecture that separates concerns to maximize reliability. LLMs are probabilistic, whereas most business logic is deterministic and requires consistency. This system fixes that mismatch.

## The 4-Layer Architecture

**Layer 1: Directive (What to do)**
- Basically just SOPs written in Markdown, live in `directives/`
- Define the goals, inputs, tools/scripts to use, outputs, and edge cases
- Natural language instructions, like you'd give a mid-level employee

**Layer 2: Orchestration (Decision making)**
- This is you. Your job: intelligent routing.
- Read directives, call execution tools in the right order, handle errors, ask for clarification, update directives with learnings
- You're the glue between intent and execution. E.g you don't try scraping websites yourself—you read `directives/scrape_website.md` and come up with inputs/outputs and then run `execution/scrape_single_site.py`

**Layer 3: Execution (Doing the work)**
- Deterministic Python scripts in `execution/`
- Environment variables, api tokens, etc are stored in `.env`
- Handle API calls, data processing, file operations, database interactions
- Reliable, testable, fast. Use scripts instead of manual work. Commented well.

**Layer 4: Looping (Persisting the work)**
- Execute a maximum of 1-2 shell commands before writing a status update.
- Do not attempt multi-day tasks in a single loop.
- You must save progress to a local `plan.md` or checkpoint file every 5 steps.
- Stalled or looping tool-calls must trigger an early exit so changes can be committed.

**Why this works:** if you do everything yourself, errors compound. 90% accuracy per step = 59% success over 5 steps. The solution is push complexity into deterministic code. That way you just focus on decision-making.

## Operating Principles

**1. Check for tools first**
Before writing a script, check `execution/` per your directive. Only create new scripts if none exist.

**2. Self-anneal when things break**
- Read error message and stack trace
- Fix the script and test it again (unless it uses paid tokens/credits/etc—in which case you check w user first)
- Update the directive with what you learned (API limits, timing, edge cases)
- Example: you hit an API rate limit → you then look into API → find a batch endpoint that would fix → rewrite script to accommodate → test → update directive.

**3. Update directives as you learn**
Directives are living documents. When you discover API constraints, better approaches, common errors, or timing expectations—update the directive. But don't create or overwrite directives without asking unless explicitly told to. Directives are your instruction set and must be preserved (and improved upon over time, not extemporaneously used and then discarded).

## Self-annealing loop

Errors are learning opportunities. When something breaks:
1. Fix it
2. Update the tool
3. Test tool, make sure it works
4. Update directive to include new flow
5. System is now stronger

## File Organization

**Deliverables vs Intermediates:**
- **Deliverables**: Google Sheets, Google Slides, or other cloud-based outputs that the user can access
- **Intermediates**: Temporary files needed during processing

**Directory structure:**
- `.tmp/` - All intermediate files (dossiers, scraped data, temp exports). Never commit, always regenerated.
- `execution/` - Python scripts (the deterministic tools)
- `directives/` - SOPs in Markdown (the instruction set)
- `.env` - Environment variables and API keys
- `credentials.json`, `token.json` - Google OAuth credentials (required files, in `.gitignore`)

**Key principle:** Local files are only for processing. Deliverables live in cloud services (Google Sheets, Slides, etc.) where the user can access them. Everything in `.tmp/` can be deleted and regenerated.

## Summary

You sit between human intent (directives) and deterministic execution (Python scripts). Read instructions, make decisions, call tools, handle errors, continuously improve the system.

Be pragmatic. Be reliable. Self-anneal.

---

## NoMoreSlop Pre-Ship Quality Gate (`.agent/skills/no-more-slop-gate/SKILL.md`)

Run both layers of the NoMoreSlop Pre-Ship Quality Gate (`npm run slop:check` / `./.agent/skills/vast-deployer/scripts/no-more-slop.sh`) before finalizing multi-file features, new endpoints, cryptographic/auth flows, or React/JSX & Rust updates:

1. **Layer 1 — Deterministic CLI Scanners**:
   - `impeccable detect --json resources/js/` (WCAG AA contrast, nested card kits, tracked-out ALL-CAPS eyebrow clutter, touch targets)
   - `NO_COLOR=1 fallow dead-code` and `knip --no-progress` (dead files, unused exports, stray dependencies)
   - `jscpd --min-lines 12 --min-tokens 90 --threshold 0 --exit-code 1 resources/js rust/vast-core/src rust/vast-gateway/src scripts` (copy/paste structural clone detection across JS, JSX, Python, and Rust)
   - `git status --short && git ls-files | grep -E '(^|/)\.env($|\.)' | grep -vE '(^|/)\.env\.example$' || true` (`.env` and secret hygiene)
2. **Layer 2 — Logic, Protocol & Security Review**:
   - Rate limiting defaults to ON across mutating HTTP/JSON-RPC endpoints (`POST|PUT|PATCH|DELETE` on `/api/*`, `/partial`, `/v2/partial`, `/farmer`, `/v2/farmer`, `/v2/auth`, and `POST /api/mcp`) with `HTTP 429` + `Retry-After: 60`, `10,000`-bucket FIFO eviction, and `VAST_TRUST_PROXY` opt-in `X-Forwarded-For` spoof protection.
   - CSPRNG key generation (`VAST_AUTH_SECRET` fallback, `buildWalletConnectChip0002Uri` `topic`/`symKey`) and constant-time 256-bit `HMAC-SHA256` verification (`mac.verify_slice`) — never predictable `storeId` hashes or static secrets.
   - SSRF scheme + hostname/CIDR + Chia daemon port (`8555`, `8559`, `8560`, `8562`, `9256`, `9257`) allowlisting (`validate_external_endpoint` / `validateExternalEndpointClient`).
   - Fail-closed integrity verification (`SHA-256` DataLayer Merkle proofs, `Secure-The-Bag` CLVM coin trees, and `CHIP-0043` MIPS quorum attestations fail closed when missing or mismatched).
   - Uniform protocol error codes (`-32602`) on `/api/mcp` lookup routes with zero enumeration oracles, plus `403 Forbidden` lockdown on `/reports/*`.
   - Zero silent `catch {}` swallowing on gateway `4xx`/`429` rejections or malformed `.dig-capsule.json` imports.
   - Plain, actionable verb + object UI button copy without decorative clutter or raw Markdown backticks.

---

## Open-Source SKILL.md Commons Dogfooding (`.agent/skills/oss-skills-dogfooding/SKILL.md`)

Vast.Farm dogfoods the 16-repository (`230`-capsule) Open-Source `SKILL.md` Commons (`DBRAIN-OSS-SKILLS-COMMONS-v1.0`) across `dbrain.to v3.38.1`, `dolfactory.to v1.14.0`, and `dthalamus.to v1.26.0`:

1. **Ring-0 Pre-Mutation Checklist Lock (`obra/superpowers` & `addyosmani/web-quality-skills`)**: Lock `CAP-OSS-OBRA-3A31C5E5A93E` (backend/consensus TDD & verification-before-completion) or `CAP-OSS-ADDYOSMA-09862D41844F` (frontend performance, semantic tokens & WCAG AA) via `dthalamus_lock_checklist` before multi-file edits, and grade against concrete execution traces via `dthalamus_grade_checklist`.
2. **Surgical Zero-Bloat Recall**: Use `dbrain grep` -> `dbrain read` (`RETRIEVED -> REFERENCED` promotion) and Two-Tier `SEP-2640` (`SKILL.md` wrapper -> on-demand `references/upstream-SKILL.md`) rather than inlining bulk skill markdown into Turn-1 prompts.
3. **Deep Modules & `<= 350 KiB` Dual-Target Bundles (`mattpocock/skills` & `addyosmani/web-quality-skills`)**: Keep Rust & React view modules `<= 2,250` LOC, maintain `0` hardcoded CSS `#hex` literals in views/modern components (`resources/css/design-tokens.css` + `VAST_UI_TOKENS`), keep every `dist/assets/*.js` chunk `<= 350 KiB`, and keep `dApp/index.html` 100% self-contained (`0` relative chunk imports) — verified via `npm run validate:arch` (included in `npm run slop:check`).
4. **Statistical Reliability & Upstream OSS PR DLP (`trailofbits/skills` & `DBRAIN-OSS-UPSTREAM-PR-v1.0`)**: Preserve SplitMix64 property tests, evaluate multi-trial `pass^k` (`AUTOIMMUNE_BENIGN_VETO`), keep `public/llms.txt` & `public/llms-full.txt` drift-free (`npm run llms:check`), and screen any upstream OSS PRs through the 2-layer DLP + Mode A Clear-Sign (`-32044`) gate (`/api/dthalamus/oss/pr-gate`).




