# IZAD Animora AI Hardening Implementation Plan

> **For agentic workers:** Execute inline, task by task. Steps use checkbox syntax.

**Goal:** Correct critical validation defects and make the Cloudflare Worker deployable with a complete Persian frontend and safe operational guidance.

**Architecture:** Keep the existing Cloudflare Worker, D1, R2 and Workers AI architecture. Isolate input validation, use a provider adapter boundary for primary Cloudflare and optional AI Horde fallback, and serve a small static Persian RTL app through Workers Assets.

**Tech Stack:** Cloudflare Workers, Workers AI, D1, R2, vanilla HTML/CSS/JS, Node.js built-in test runner.

**Spec:** Approved IZAD Animora AI hybrid-provider design in the conversation.

## Global Constraints
- Do not modify izaddigital.is-a.si.
- Never commit secrets or expose provider keys to the browser.
- Preserve user data and existing private-storage.
- Do not claim video generation or deployment is complete.
- Work only on feat/izad-animora-completion until reviewed.

## Review Focus
- Invalid email and short passwords must be rejected.
- Empty, too-short and oversized prompts must be rejected.
- A provider failure must not leak stack traces or credentials.
- Static assets must not shadow API routes.
- Users must only read or delete their own generations.

---

### Task 1: Input validation
**Files:** Create src/validation.js and tests/validation.test.js; create package.json.
**Interfaces:** isValidEmail(string), isValidPassword(string), isValidPrompt(string) return booleans.
- [x] Add failing tests for email, password and prompt boundaries.
- [x] Run node --test and verify the missing module causes the expected failure.
- [x] Implement the minimal validation module.
- [x] Run node --test and verify all validation tests pass.

### Task 2: Worker integration and security
**Files:** Modify src/index.js.
- [ ] Import validation helpers.
- [ ] Correct registration and generation validation.
- [ ] Add same-origin checks for state-changing browser requests.
- [ ] Avoid returning provider exception details to clients.
- [ ] Preserve user-scoped image/history/deletion queries.

### Task 3: Frontend and deployment
**Files:** Create public/index.html, public/styles.css, public/app.js, DEPLOY-FA.md; update README.md and wrangler.toml if needed.
- [ ] Build Persian RTL responsive registration/login/generation/history interface.
- [ ] Verify API requests and error states.
- [ ] Document D1/R2 creation, migrations, secrets, and deployment.
- [ ] Clearly document remaining security and production limitations.

### Task 4: Provider fallback and final review
**Files:** Create src/providers.js and tests/providers.test.js; modify src/index.js and migrations only when justified.
- [x] Implement Cloudflare AI primary provider and opt-in AI Horde fallback.
- [x] Add safe provider errors and bounded image size checks; network timeout policy still needs review.
- [x] Test provider submission, pending status and completed image retrieval; Worker-level fallback integration still needs runtime verification.
- [ ] Run all available tests and review changed files.
- [ ] Report anything that could not be verified in the Cloudflare environment.
