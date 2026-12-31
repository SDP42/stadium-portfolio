# SDP42 FC · Swayam Panchal's portfolio

[![CI](https://github.com/SDP42/stadium-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/SDP42/stadium-portfolio/actions/workflows/ci.yml) [![Live site](https://img.shields.io/badge/live-stadium--portfolio.vercel.app-62c8ff)](https://stadium-portfolio.vercel.app)

A portfolio you walk into. A real-time 3D twin of a football stadium inspired by Manchester's Etihad Stadium, lit sky blue, full of fans, with a live match on the pitch. Each section of the portfolio is a place in the stadium, and the camera flies you there.

**Swayam Panchal** · B.Tech AI & Data Science, DJ Sanghvi College of Engineering (CGPA 9.75, 10 SGPA in semester 5) · 5× hackathon winner
[GitHub](https://github.com/SDP42) · [LinkedIn](https://www.linkedin.com/in/swayam-panchal-11281b34a/)

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/ (Vercel, Netlify or GitHub Pages)
```

## Contents

[The tour](#the-tour) · [What makes it feel real](#what-makes-it-feel-real) · [Finding your way](#finding-your-way) · [Scout mode](#scout-mode-gamification) · [Editing content](#editing-content) · [Starting XI](#starting-xi) · [On the bench](#on-the-bench) · [Project documents](#project-documents) · [Keyboard](#keyboard) · [Deploy](#deploy) · [Sharing and SEO](#sharing-and-seo) · [Tech stack](#tech-stack) · [Code map](#code-map) · [Documentation](#documentation)

## The tour

| Route | Camera | What's there |
|---|---|---|
| `#/` | Outside, slow orbit over the esplanade | Name, pitch, featured captain, "Enter the stadium" |
| `#/stadium` | High in the bowl | Zone markers for every section; fireworks on first entry; start a Mexican wave |
| `#/squad` | Top-down through the roof | The starting XI: 11 projects in a 4-3-3, led by MIRAGE (captain), OpsDesk and MERIDIAN |
| `#/squad/<no>` | Player cam | Broadcast card per project. "Pass to" kicks the ball to the next player and the camera follows |
| `#/squad/9` | Captain cam | **MIRAGE**, the best project: gold armband, floodlights dim, spotlight, deep-dive card |
| `#/move/<no>` | Broadcast cameras | **The Move**: the project told as a passing move. Four passes, a goal, and a video to save |
| `#/goal` | Behind the striker | Shot, net bulge, confetti, fireworks, scoreboard flips to 1–0 |
| `#/kickabout` | Behind the captain | **Kickabout**: sixty seconds in control of the captain against a pressing defence and a keeper. Keyboard or touch |
| `#/penalty` | Penalty spot | **Shootout mini-game** against the BUGS FC keeper |
| `#/about` | Players' tunnel | Profile, #17 kit, education (CGPA 9.75 · Sem 5 SGPA 10 · HSC 87.67% · SSC 93%) |
| `#/honours` | Centre spot, trophy rises | **The trophy room**: eight podiums with photos, a filter and a viewer, then JPMC Code for Good, Secretary of DJS NSDC × Infomatrix, roles |
| `#/skills` | West big screen | Toolkit as match stats |
| `#/bench`, `#/bench/<name>` | The dugout | Substitutes: earlier-stage projects. A name, such as `#/bench/grip-guild`, opens the list at that project |
| `#/resume` | West big screen | **Résumé**: the screen shows the CV, with an in-page PDF preview, Download and Open in new tab |
| `#/contact` | Press box | Email, LinkedIn, GitHub, résumé download, contact form |

Scroll, swipe or use the arrow keys to walk the story (outside → inside → players 1 to 11 → goal). Esc zooms out. Every route is a shareable URL.

## What makes it feel real
- **Stadium twin (Etihad-style, modelled from photos):** eight banded ramp towers with masts and cable stays, higher north and south stands under their own roofs, a grey ribbed roof with a translucent inner band, glazed sides with banners, and a three-tier sky-blue bowl.
- **Full house:** 26,000 instanced fans with faces, hair, scarves and arms that clap, rise with the wave and go up for goals, an "SDP42" tifo mosaic, the Mexican wave, camera flashes and waving flags.
- **Live match:** our XI and a World XI, each player with their own face, hair, height, build and boots over a real skeleton, plus a referee. Strides match ground speed, heads follow the ball and floodlights throw four shadows per player. The home side passes the ball around by itself; the ball rolls with real spin, or lofts and bounces. The players are original and are not likenesses of real footballers.
- **Outside:** the Etihad Campus with its hotel, covered square, tram stop, canal, arena, athletics track, academy and car parks, then generated terraces, a city skyline and hills. Six views: Orbit, Skyline, Pennines, Canal, On foot and From above.
- **Time of day and weather:** Day, Golden hour, Blue hour and Night crossfade sky, sun, clouds, fog, exposure, bloom, floodlights, lamps, windows and the facade. **Rain** adds falling streaks, an overcast sky, a wet glossy pitch and rain sound.
- **Rendering:** physically based sky and materials, ray-marched clouds, sun shadows, flowing water, cloth flags, planar reflections, baked lighting, bloom, light shafts, motion blur and a colour grade. How each works: [docs/RENDERING.md](docs/RENDERING.md).
- **Performance first:** no CSS blur over the canvas, merged and instanced geometry, sun shadows redrawn only when the sun moves, parts you cannot see skipped, and adaptive quality that sheds anti-aliasing, reflections, resolution and glow if frames run long.
- **Cinematic camera:** long, damped swooping flights, adaptive quality that keeps motion smooth on slower machines, motion blur, letterbox bars with a broadcast caption, a stinger wipe between outside and inside, and panels that reveal with a mask wipe.
- **Sound** (opt-in): crowd ambience, whooshes, the referee's whistle, a goal roar and fireworks. All synthesised with Web Audio, so there are no audio files.

## Finding your way
- **Match tickets:** first-time visitors at the front door pick a gate (recruiter, engineer, judge or football fan) and get a five-stop route. The next stop stays in the top row. It is asked once, can be skipped or changed, and never appears on shared links.
- **Scouting desk** (`/` or Cmd/Ctrl+K): search all 22 projects by name, tool, event or topic and filter by theme.
- **Shortlist:** star any project, then email the list or copy it with links.
- **Head to head:** compare two starters side by side, with the tools they share highlighted.
- **The Move:** press "Watch it play" on any starter to see how the project works in under a minute, then save it as a video.
- **Highlights:** a hands-free tour of the XI that ends with the goal. Pause, skip or leave at any time. With stadium sound on, the browser's own voice reads a line for each player.
- **Match cameras:** TV, fan seat, goal line, drone and ball, from the stadium view.
- **Matchday photo:** a souvenir picture with the visitor's name, made in the browser.
- **Club news:** what changed and when, with a dot until it has been read.

## Scout mode (gamification)
XP and levels (Academy → Reserves → First team → Captain → Club legend), 27 badges with toasts and a badge cabinet, progress for scouting all 11 projects, and the penalty shootout with your best score. Progress is stored in the visitor's browser.

## Editing content
The résumé PDF is [`public/resume/Swayam_Panchal_Resume.pdf`](public/resume/Swayam_Panchal_Resume.pdf); replace that file to update it. Everything else lives in [`src/data.js`](src/data.js): `profile`, the starting XI (`squad`, with `captain: true` on the featured project), `bench`, `education`, `honours`, `roles`, `interests` and `skills`. Add a phone number and set `showPhone: true` to list it on the contact page. The full rules, and how to add a project, are in [docs/CONTENT.md](docs/CONTENT.md).

## Starting XI

| # | Pos | Project | In one line | Commits | Project document |
|---|---|---|---|---|---|
| 1 | GK | [Elevate 1.0](https://github.com/SDP42/Elevate1.0) · [live](https://elevate1-0.vercel.app) | The official platform that ran a 24-hour national hackathon. | 145 | [PDF](public/project-docs/elevate-project-document.pdf) |
| 2 | RB | [NAMASTE × ICD-11](https://github.com/SDP42/SIH_PS_10) | A FHIR R4 service linking traditional and modern medical codes. | 40 | [PDF](public/project-docs/namaste-icd11-project-document.pdf) |
| 3 | LB | [East Coast Freight Desk](https://github.com/SDP42/east-coast-freight-desk) · [live](https://east-coast-freight-desk.vercel.app) | Freight forecasts and chartering calls for SAIL's coal imports. | 34 | [PDF](public/project-docs/east-coast-freight-desk-project-document.pdf) |
| 4 | CB | [OHMEN](https://github.com/SDP42/ohmen) | See the cascade before it happens, across critical systems. | 62 | [PDF](public/project-docs/ohmen-project-document.pdf) |
| 5 | CB | [DataPilot](https://github.com/SDP42/datapilot) | An autonomous data scientist that explains every single step. | 71 | [PDF](public/project-docs/datapilot-project-document.pdf) |
| 6 | CDM | [BrainMapAI](https://github.com/SDP42/BrainMapAI) | Turns PDFs and research papers into navigable knowledge graphs. | 58 | [PDF](public/project-docs/brainmapai-project-document.pdf) |
| 7 | RW | [MERIDIAN](https://github.com/SDP42/agentx) | Speak the market, trust every trade: an agentic paper desk. | 116 | [PDF](public/project-docs/meridian-project-document.pdf) |
| 8 | CM | [Learnova V2](https://github.com/SDP42/LearnovaV2) | Rebuilds lecture PDFs into illustrated, interactive slide decks. | 185 | [PDF](public/project-docs/learnova-v2-project-document.pdf) |
| 9 | ST | [MIRAGE](https://github.com/SDP42/isacaps2) | Seeing is no longer believing. Is it really safe to act on this? | 201 | [PDF](public/project-docs/mirage-project-document.pdf) |
| 10 | CAM | [OpsDesk](https://github.com/SDP42/OpsDesk) | Every ticket is a flight: a travel-ops desk run like a tower. | 472 | [PDF](public/project-docs/opsdesk-project-document.pdf) |
| 11 | LW | [VyaparAI](https://github.com/SDP42/vyaparai) | Decision support for India's small shops, in Hindi and Hinglish. | 582 | [PDF](public/project-docs/vyaparai-project-document.pdf) |


## On the bench

| Project | In one line | Project document |
|---|---|---|
| WorldCupAI 2026 · [repo](https://github.com/SDP42/WorldCupAI-2026) | Predicts the full FIFA World Cup 2026 knockout bracket with ensembles and Monte Carlo. | [PDF](public/project-docs/worldcupai-2026-project-document.pdf) |
| Grip Guild · [live](https://gripguild-outliers.vercel.app) | Tools-not-cash advocacy platform that turns two-wheeler mechanics into Eurogrip fans. | [PDF](public/project-docs/grip-guild-project-document.pdf) |
| Stratify · [live](https://dombivli-hackathon-s6vb.vercel.app) | AI-powered algorithmic trading platform with a Pandas and NumPy strategy backtester. | [PDF](public/project-docs/stratify-project-document.pdf) |
| Medical AI · Chest X-ray | YOLOv9 and DenseNet-121 diagnosis on 2,000+ chest X-rays, explained with Grad-CAM. | [PDF](public/project-docs/medical-ai-project-document.pdf) |
| Parallel · [repo](https://github.com/SDP42/parallel) | Attention digital twin that shows both futures of a notification before you tap. | [PDF](public/project-docs/parallel-project-document.pdf) |
| Smart Resort 360 · [repo](https://github.com/SDP42/guestexperience) | Guest portal with a live 3D twin of a 130-suite resort and a trilingual concierge. | [PDF](public/project-docs/smart-resort-360-project-document.pdf) |
| DriftWard · [repo](https://github.com/SDP42/driftward) | Behavioural identity layer that contains hijacked AI agents with still-valid tokens. | [PDF](public/project-docs/driftward-project-document.pdf) |
| CityPulse AI · [repo](https://github.com/SDP42/citypulse-ai) | Local-first civic evidence workbench: every number traces back to its source rows. | [PDF](public/project-docs/citypulse-ai-project-document.pdf) |
| Learnova IPD · [repo](https://github.com/SDP42/LearnovaIPD) | The original engine behind Learnova, turning text-heavy decks into visual slides. | [PDF](public/project-docs/learnova-ipd-project-document.pdf) |
| Football Analytics · [repo](https://github.com/SDP42/Football-Analytics) | Tactical football analytics platform, currently in research and architecture phase. | [PDF](public/project-docs/football-analytics-project-document.pdf) |
| HackNova L5614 · [repo](https://github.com/SDP42/HackNova-L5614) | A logistics platform built against the clock at the HackNova L5614 hackathon event. | [PDF](public/project-docs/hacknova-project-document.pdf) |


## Project documents

Every project has a detailed PDF in [`public/project-docs`](public/project-docs). On the site, **Read doc** opens it in a new tab and **Download PDF** saves it. Each is set in Times New Roman 12 pt, justified, runs 6 to 18 pages with a contents page, and covers the background, problem, objectives and scope, the **approach** (each decision with the reason and the alternative rejected), architecture and components, algorithms, data, stack, API, setup, testing, results, challenges, security, limitations and future work, plus charts of the repository's language mix and commit activity from the GitHub API. The full section list is in [docs/PROJECT_DOCUMENTS.md](docs/PROJECT_DOCUMENTS.md).

## Keyboard

| Key | Does |
|---|---|
| Scroll, arrow keys, Page Up/Down | Walk the story: outside, inside, players 1 to 11, goal |
| `/` or Cmd/Ctrl+K | Open the scouting desk |
| Esc | Zoom out one level, or close the desk, menu, badge cabinet or highlights |
| Space | Shoot in the penalty shootout; hold and let go to shoot in the kickabout |
| Arrows or WASD, Shift | Run and sprint in the kickabout |
| Tab | Every zone, link and button is reachable; a skip link jumps to the projects |


## Deploy

The site is static. On Vercel, import the repo and keep the detected Vite settings (`npm run build`, output `dist`). `vercel.json` adds long-term caching for hashed assets and basic security headers. Vercel Web Analytics is injected in `src/main.js`; switch it on under the project's **Analytics** tab. Run `npm run check` to validate the project data before a build; CI runs it on every push.


## Sharing and SEO

Open Graph and Twitter cards use a 1200×630 render of the stadium (`public/og.jpg`). The page carries schema.org `Person` data, a canonical URL, a web manifest, `robots.txt` and a sitemap, and each view sets its own document title. Visitors without JavaScript get a plain fallback with links to GitHub, LinkedIn and the résumé.


## Tech stack

| Area | Tools |
|---|---|
| 3D | three.js (r170), custom GLSL shaders, instancing, EffectComposer with bloom, motion blur and colour grade |
| Animation | GSAP |
| Build | Vite 5, ES modules, separate vendor chunks |
| Audio | Web Audio API (synthesised, no files) |
| Analytics | Vercel Web Analytics |
| Hosting and CI | Vercel, GitHub Actions |
| Project documents | PDF (Times New Roman, generated from Word), matplotlib charts |

## Requirements

A browser with WebGL 2: current Chrome, Edge, Firefox or Safari on desktop or phone. Node 20 or newer to build (`.nvmrc` pins 22).

## Privacy

Vercel Web Analytics counts visits without cookies. Scout-mode progress, the match ticket, the shortlist and the time-of-day and weather choices stay in the visitor's own browser storage. The contact form opens the visitor's mail app; nothing is sent to a server. The résumé PDF includes contact details.

## Code map
| File | Role |
|---|---|
| `src/scene.js` | Three.js stadium: shell, bowl, crowd, lights, pitch, surroundings, day/night, post-processing, camera flights |
| `src/match.js` | Articulated players, team movement, ball physics, penalties |
| `src/main.js` | Routing, camera shot per view, UI, input, tour, goal, shootout |
| `src/game.js` | XP, levels, badges, toasts |
| `src/desk.js` | Scouting desk (search, shortlist, head to head, club news) and match tickets |
| `src/trophies.js` | Trophy room wall, photo viewer and the honour line on project cards |
| `src/reel.js` | Highlights tour and commentary |
| `src/visitor.js` | Ticket, route progress, shortlist and read news, in the visitor's browser |
| `src/bake.js` | Baked lighting for the stands, crowd and pitch |
| `src/campus.js`, `src/wfc.js` | The campus and the generated streets around it |
| `src/sky.js`, `src/outdoor.js` | Sky, clouds, outdoor light, shadows and materials |
| `src/cloth.js` | Cloth flags |
| `src/footballer.js` | Players and referee |
| `src/people.js` | Staff and spectators |
| `src/demo.js`, `src/moves.js` | The Move and its content |
| `src/kickabout.js` | The kickabout game: controls, ball, press, keeper, camera |
| `src/matchday.js` | Match cameras, podium photos on the big screens, souvenir photo |
| `src/audio.js` | Synthesised stadium sound |
| `src/style.css`, `src/desk.css` | Interface |
| `src/data.js` | All content and project-document links |
| `scripts/check-data.mjs` | Content checks run by `npm run check` and CI |
| `public/` | Résumé, podium photos, project documents, share image, favicon, manifest, robots and sitemap |
| `vercel.json`, `vite.config.js` | Hosting headers and build chunks |

Built with [three.js](https://threejs.org) (MIT) and [GSAP](https://gsap.com) on [Vite](https://vitejs.dev) (MIT), with [Vercel Web Analytics](https://vercel.com/docs/analytics). Fonts: Archivo, Inter and JetBrains Mono from Google Fonts (SIL Open Font License). The stadium is an original model inspired by the Etihad Stadium's architecture and carries no club badges or sponsor names. Respects `prefers-reduced-motion`; phones get bottom-sheet panels and a lighter scene.

## Documentation

Deeper guides live in [`docs/`](docs/README.md): architecture, the stadium model, the live match, performance, scout mode, editing content, project documents, accessibility, deployment and testing.
