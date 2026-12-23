# Portfolio Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the campus-map homepage with a dark, recruiter-first scrolling portfolio that keeps the current facts, metrics, Graph Lab, and links.

**Architecture:** Stay on static GitHub Pages. Rewrite `index.html` as a normal document, replace `portfolio.css`, move Graph Lab into `graph-lab.js`, and extract the embedded portrait to `portrait.jpg`. The campus map scripts and art stay in the repo unused so the change is easy to revert.

**Tech Stack:** HTML, CSS, vanilla JavaScript, SVG Graph Lab, GitHub Pages. No Next.js, no build step, no WebGL.

**Spec:** `docs/superpowers/specs/2026-12-22-portfolio-restyle-design.md`

## Global Constraints

- Do not commit unless the user explicitly asks.
- Hosting stays GitHub Pages. The published site is the static files in this repo.
- Content source of truth is the current `index.html` copy plus `Sushma_Ganapuram_Resume.pdf`.
- No invented jobs, metrics, or projects.
- Contact stays outbound links: GitHub `https://github.com/sush06`, Medium `https://medium.com/@sushr06`, LinkedIn `https://linkedin.com/in/sushr06`.
- Résumé download stays `Sushma_Ganapuram_Resume.pdf`.
- No React Three Fiber, Three.js, shaders, Next.js, or a Node server.
- Campus map art, robot sprite, and map scripts must not appear on the new homepage.
- Palette: background around `#07110c`, surface around `#102018`, text around `#f3efe4`, muted around `#b7c4b4`, gold accent around `#d4b36a`, green accent around `#8fbf9a`.
- Fonts: Newsreader for display, Source Sans 3 for body, with Georgia and system-ui fallbacks.

## Review Focus

- Empty Graph Lab search or Reset must not throw; the evidence panel should return to a ready/empty state.
- If Google Fonts fail to load, headings and body text must still be readable with the fallbacks.
- At about 390px width, nav, hero CTAs, proof metrics, and Graph Lab controls must remain usable without horizontal scrolling.
- Keyboard users must be able to reach nav links, CTAs, project links, and Graph Lab nodes/controls, with a visible focus style.
- With `prefers-reduced-motion: reduce`, hero glow and other non-essential motion must stop.

## File map

- Create: `portrait.jpg` — extracted current portrait
- Create: `graph-lab.js` — current Graph Lab data and behavior
- Create: `scripts/check-portfolio.py` — static content and structure checks
- Rewrite: `index.html` — recruiter-first page
- Rewrite: `portfolio.css` — dark visual system
- Modify: `README.md` — local run instructions for the scrolling page
- Leave unused: `portfolio-map.js`, `campus.webp`, `starship-robot.webp`, `map-character.png`, `chapter-landscape.webp`, `portfolio-map.webp`
- Leave in place: `Sushma_Ganapuram_Resume.pdf`

---

### Task 1: Static checks and portrait extract

**Files:**
- Create: `scripts/check-portfolio.py`
- Create: `portrait.jpg`
- Test: `scripts/check-portfolio.py`

**Interfaces:**
- Consumes: current embedded portrait in `index.html`
- Produces: `portrait.jpg`; a checker that later tasks run with `python scripts/check-portfolio.py`

- [ ] **Step 1: Write `scripts/check-portfolio.py` so it fails on the current campus homepage**

The script must read `index.html` and `portfolio.css` and assert all of the following, printing `PASS` or the first failure:

- `index.html` contains `Sushma Ganapuram`, `Building reliable AI systems`, `id="about"`, `id="experience"`, `id="work"`, `id="lab"`, `id="skills"`, `id="writing"`, `id="education"`, `id="contact"`
- `index.html` contains `View work`, `Download`, `58%`, `910 ms`, `385 ms`, `80%`, `Vault-MCP`, `PolyQuery`, `PatriotHacks`
- `index.html` contains `https://github.com/sush06`, `https://linkedin.com/in/sushr06`, `https://medium.com/@sushr06`, `Sushma_Ganapuram_Resume.pdf`
- `index.html` does not contain `realm-map`, `portfolio-map.js`, `campus.webp`, or `map-character`
- `index.html` references `portrait.jpg`, `portfolio.css`, and `graph-lab.js`
- `portrait.jpg` exists
- `portfolio.css` contains `#07110c`, `#d4b36a`, and `prefers-reduced-motion`

- [ ] **Step 2: Run the checker and confirm it fails**

Run: `python scripts/check-portfolio.py`  
Expected: FAIL, because the current page still has the campus map and no `portrait.jpg`.

- [ ] **Step 3: Extract the current base64 portrait to `portrait.jpg`**

Decode the existing `img.portrait` data URI from `index.html` and write `portrait.jpg`. Do not change the photo.

- [ ] **Step 4: Re-run the checker**

Run: `python scripts/check-portfolio.py`  
Expected: still FAIL on homepage structure, but `portrait.jpg` exists.

---

### Task 2: Recruiter-first HTML

**Files:**
- Rewrite: `index.html`
- Create: `graph-lab.js`
- Test: `scripts/check-portfolio.py`

**Interfaces:**
- Consumes: `portrait.jpg`; Graph Lab markup ids `search`, `query`, `mode`, `depth`, `examples`, `reset`, `graph`, `trace`, `results`
- Produces: scrolling document with ids `about`, `experience`, `work`, `lab`, `skills`, `writing`, `education`, `contact`; `graph-lab.js` loaded with `defer`

- [ ] **Step 1: Move the current Graph Lab script into `graph-lab.js` without changing retrieval behavior**

Copy the existing `N`, `E`, `rank`, `bfs`, `draw`, `run`, `search`, example buttons, and project/article card population. Keep the same node descriptions and URLs. On load, call `draw()`. If `#projects` or `#articles` is missing, skip card population rather than throwing.

Reset must clear the query, redraw the graph, and set results/trace back to the current ready copy: `Select a topic or node.` and `Ready.`

Empty search must not throw. If `rank` finds nothing, `run([])` should show no matching evidence.

Project cards in `#projects` stay Vault-MCP and PolyQuery. Writing cards stay:

- AI harnesses and model capabilities → `https://medium.com/@sushr06/if-models-keep-getting-better-do-ai-harnesses-become-less-important-or-more-5450a71461c4`
- Building PolyQuery: what a local planner got right and wrong → the current PolyQuery Medium URL
- More engineering notes → `https://medium.com/@sushr06`

- [ ] **Step 2: Rewrite `index.html` as a scrolling portfolio**

Required structure:

- Sticky nav with brand `Sushma Ganapuram`, links to About, Experience, Projects, Skills, Contact, and a Résumé link to `Sushma_Ganapuram_Resume.pdf`
- Hero: eyebrow `AI Engineer at Strategy`, `h1` `Sushma Ganapuram`, one-liner `Building reliable AI systems`, supporting line from the current about copy, CTAs `View work` → `#work`, `Download résumé` → PDF, `Contact` → `#contact`
- Proof strip with the four spec metrics
- About with `portrait.jpg` and current bio
- Experience with the four current roles and all current Strategy work items, copied from the existing page
- Projects container `#projects`
- Graph Lab section copied from the current lab markup, including the note that results are curated, not generated by an LLM
- Skills with the three current groups
- Writing container `#articles`
- Education with the three current cards
- Contact footer with GitHub, LinkedIn, Medium, and résumé

Do not include the campus map, robot, map dialog, or résumé-mode toggle. Do not embed the portrait as base64. Link `portfolio.css` and `graph-lab.js`. Include a skip link to `#about` or `#main`.

- [ ] **Step 3: Run the checker**

Run: `python scripts/check-portfolio.py`  
Expected: may still FAIL on CSS tokens until Task 3, but HTML map/campus assertions and required copy should pass.

---

### Task 3: Dark visual system

**Files:**
- Rewrite: `portfolio.css`
- Test: `scripts/check-portfolio.py`

**Interfaces:**
- Consumes: class names and ids from the rewritten `index.html`
- Produces: dark high-contrast layout for desktop and ~390px mobile

- [ ] **Step 1: Replace `portfolio.css` with the new visual system**

Implement:

- CSS variables for the spec palette
- Newsreader + Source Sans 3, with Georgia / system-ui fallbacks
- Sticky nav, hero glow, proof strip, cards, timeline, Graph Lab, contact
- Visible `:focus-visible` styles
- `@media (max-width: 720px)` single-column layout, stacked metrics, wrapping nav
- `@media (prefers-reduced-motion: reduce)` that disables non-essential animation
- Graph SVG background that stays readable on the dark surface

Keep tap targets at least 44px for nav links and buttons.

- [ ] **Step 2: Run the checker**

Run: `python scripts/check-portfolio.py`  
Expected: PASS

---

### Task 4: README and browser verification

**Files:**
- Modify: `README.md`
- Test: local static server + Chrome screenshots

**Interfaces:**
- Consumes: finished static page
- Produces: README that no longer describes the campus map as the way to explore

- [ ] **Step 1: Update `README.md`**

Describe the scrolling portfolio, keep the live URL, and give a local command that opens `index.html` or serves the folder. Remove campus-map exploration as the primary overview.

- [ ] **Step 2: Serve the site and verify in the browser**

Run a static server from the repo root, then check:

- Desktop first screen shows name, role, one-liner, and CTAs, with no map
- Nav jumps to About, Experience, Projects, Skills, Contact
- Résumé, GitHub, LinkedIn, Medium links work
- Graph Lab: search `Retrieval`, switch lexical vs graph, click a node, Reset
- Empty search and Reset do not break the page
- About 390px width: no horizontal scroll; CTAs and Graph Lab usable
- Keyboard tab order reaches nav, CTAs, and Graph Lab

- [ ] **Step 3: Re-run the checker**

Run: `python scripts/check-portfolio.py`  
Expected: PASS

Do not commit.
