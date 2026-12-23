# Portfolio restyle design

Date: 2026-12-22

## Intent

Sushma Ganapuram’s live GitHub Pages portfolio currently opens on a pale campus map. Recruiters have to drive a robot and enter buildings before they can read the work. The goal of this restyle is a first screen that feels as finished as the reference sites she liked, while keeping the existing facts, metrics, and links.

This is a visual and structural redesign of the current static site. It is not a 3D forest rebuild and not a Next.js migration.

## Why this approach

Three options were considered:

1. **Restyle the current site into a recruiter-first portfolio.** Keep the repo, GitHub Pages, and existing content. Open on identity, proof, and a next step. Chosen because the references win by being immediately readable, and this path is the fastest way to fix the first impression.
2. **Keep a themed world as a secondary explore view.** More personality, but it preserves the interaction that currently hides the work.
3. **Build the full 3D enchanted forest.** Highest spectacle, slowest to ship, hardest on phones, and easiest to make the portfolio harder to scan.

Sushma chose option 1.

## Goals

- A recruiter can tell who she is, what she does, and how to reach her within a few seconds.
- Experience, projects, and contact are visible by scrolling, not by playing a map.
- The site looks intentional: stronger type, higher contrast, atmosphere, and clear hierarchy.
- Existing claims stay accurate. No invented jobs, metrics, or projects.
- The site still deploys as static files on GitHub Pages at `https://sush06.github.io/`.
- Mobile layout remains readable and tappable.

## Non-goals

- React Three Fiber, Three.js, shaders, or a 3D forest.
- Next.js, a Node server, or a build pipeline.
- Rewriting the career story or adding new case-study claims that are not already on the site or résumé.
- Keeping the WASD campus map as the homepage.

## Anti-goals

- A pretty page that still hides the work behind a game.
- A generic template that could belong to anyone.
- Low-contrast decorative text.
- Losing the résumé PDF, GitHub, LinkedIn, or Medium links.

## Constraints

- Hosting stays GitHub Pages. The published site is the static files in this repo.
- Content source of truth is the current `index.html` copy plus `Sushma_Ganapuram_Resume.pdf`.
- No new backend. Contact stays outbound links, not a form that needs a server.
- Existing portrait may stay. Campus map art, robot sprite, and map scripts are no longer needed for the homepage.

## Current site

The repo is a static portfolio:

- `index.html` holds the page, inline graph-lab script, and a large embedded portrait.
- `portfolio.css` styles a light gray campus UI.
- `portfolio-map.js` drives the WASD map and section dialogs.
- Images: `campus.webp`, `starship-robot.webp`, `map-character.png`, `chapter-landscape.webp`, `portfolio-map.webp`.

Current sections and facts to preserve:

- Name: Sushma Ganapuram
- Role: AI Engineer
- Headline: Building reliable AI systems
- About: production LLM agents, enterprise retrieval and recommendation systems at Strategy (formerly MicroStrategy); lives in Fairfax, Virginia
- Experience: Strategy AI Engineer (Jun 2025–Present), MyTiki Data Analyst Intern, GMU Graduate Teaching Assistant, Sticsoft Software Engineer Intern, with the existing metrics
- Skills: languages/backend, AI/retrieval, data/infrastructure
- Graph Lab: lexical vs graph retrieval explorer
- Projects: Vault-MCP and PolyQuery, with existing descriptions and links
- Writing: the three existing Medium/article links
- Education: M.S. Data Analytics, GMU, Dec 2024, GPA 3.78/4.0; B.Tech Computer Science, KMIT, Aug 2022; PatriotHacks 2024 first place
- Contact: GitHub `https://github.com/sush06`, Medium `https://medium.com/@sushr06`, LinkedIn `https://linkedin.com/in/sushr06`
- Résumé download: `Sushma_Ganapuram_Resume.pdf`

## Visual direction

Builder call, open to correction: dark, high-contrast, cinematic, with forest-green and warm gold accents.

Reason: the current site feels washed out; the original brief asked for a dark atmospheric mood; Bhoomika’s reference works because the name, stats, and buttons are immediately readable against a dark field. This keeps some of the “enchanted” feeling without a 3D scene.

Typography:

- Display: a distinctive serif for the name and section titles
- Body: a clean sans for paragraphs, nav, and metrics
- Load from a public font CDN or system fallbacks that still look considered if the CDN fails

Palette, approximate:

- Background: near-black green, around `#07110c`
- Surface: slightly lifted panels, around `#102018`
- Text: warm off-white, around `#f3efe4`
- Muted text: sage, around `#b7c4b4`
- Accent: moss/gold, around `#d4b36a` for highlights and primary buttons
- Secondary accent: soft green, around `#8fbf9a`

Atmosphere can use CSS only: subtle grain, a soft radial glow behind the hero, and restrained motion. No WebGL.

## Page structure

Sticky top nav:

- Brand: Sushma Ganapuram
- Links: About, Experience, Projects, Skills, Contact
- Actions: Résumé PDF

Hero, first viewport:

- Eyebrow: AI Engineer at Strategy
- Name as the main heading
- One-liner: Building reliable AI systems
- Short supporting line from the current about copy
- Primary CTA: View work
- Secondary CTA: Download résumé
- Tertiary: Contact

Proof strip under the hero, using existing metrics only:

- 58% lower memory latency, 910 ms to 385 ms
- 80% lower cache-hit latency, about 200 ms to 40 ms
- Hybrid Recall@3 of 100% on Vault-MCP’s 29 labeled queries
- PatriotHacks 2024, 1st place

Then scrolling sections, in this order:

1. About, with portrait and the current bio
2. Experience, as a readable timeline with the current role details
3. Projects, as case-study cards for Vault-MCP and PolyQuery: problem/context from the existing description, what was built, and the measured outcome already stated
4. Graph Lab, kept as an interactive proof section
5. Skills
6. Writing
7. Education and recognition
8. Contact, with GitHub, LinkedIn, Medium, and résumé

The old résumé-mode toggle can go away if the full page is already the readable résumé view. The PDF download stays.

## Interaction

- Nav links jump to sections.
- Project cards link to the existing GitHub or Medium URLs.
- Graph Lab keeps search, lexical vs graph mode, hop depth, and node inspection.
- Hover and focus states are visible.
- `prefers-reduced-motion` disables non-essential animation.
- Keyboard users can reach nav, CTAs, cards, and Graph Lab controls.

## Content and files

Keep the site static:

- Rewrite `index.html` as a normal scrolling document. Move the embedded portrait to a real image file if that makes the HTML maintainable.
- Replace `portfolio.css` with the new visual system.
- Keep Graph Lab behavior. It can stay in `index.html` or move to a small `graph-lab.js`.
- Remove `portfolio-map.js` from the page.
- Update `README.md` so local run instructions match the new static page.
- Leave `Sushma_Ganapuram_Resume.pdf` in place.

Unused campus assets may remain in the repo for now so the change is easy to revert. They should not appear on the new homepage.

## Mobile

- Nav collapses cleanly; links remain reachable.
- Hero type scales down without overflowing.
- Proof metrics stack.
- Experience and project cards become a single column.
- Graph Lab remains usable, even if the SVG graph is smaller.

## Success check

Open the local page and the live-equivalent static files and confirm:

- First screen shows name, role, one-liner, and CTAs without using a map.
- All current sections are reachable by scroll or nav.
- Metrics and project claims match the current site.
- Résumé PDF, GitHub, LinkedIn, and Medium links work.
- Layout holds at desktop and a narrow phone width.
- Graph Lab still retrieves and shows evidence.

## Left to the builder

- Exact font pairing, as long as it is distinctive and readable.
- Exact spacing, card treatment, and glow intensity.
- Whether Graph Lab JS stays inline or moves to its own file.
- Whether unused campus images are deleted in this pass.
