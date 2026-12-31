# Architecture

The site is a static Vite app: one HTML page, twenty-two ES modules and two stylesheets. There is no server-side code; everything runs in the browser, and the build in `dist/` can be hosted on any static host.

## Modules

| Module | Responsibility |
|---|---|
| `src/main.js` | Boot, routing, camera shot per view, UI rendering, input, tour, goal, penalty shootout, scout HUD |
| `src/scene.js` | `Stadium` class: the three.js world, crowd, lights, pitch, surroundings, time of day, weather, post-processing and camera flights |
| `src/match.js` | `Match` class: articulated players, team movement, ball physics, celebrations and penalties |
| `src/game.js` | Scout mode: XP, levels, badges and toasts |
| `src/desk.js` | Scouting desk dialog (search, shortlist, head to head, club news) and the match-ticket picker |
| `src/trophies.js` | Trophy room wall and filter, photo viewer, and the honour line on project cards |
| `src/reel.js` | Highlights: a timed tour that replaces the route for each player, so Back leaves it in one step |
| `src/visitor.js` | The visitor's ticket, route progress, shortlist and read news (`localStorage`, key `sdp42fc.visitor.v1`) |
| `src/bake.js` | Baked lighting: light computed once for the stands, crowd and pitch |
| `src/campus.js` | The Etihad Campus, streets, canal, trees and city skyline |
| `src/outdoor.js` | Outdoor lighting: materials, sun shadows, ambient occlusion and normal maps |
| `src/sky.js` | Sky, clouds and the light taken from them |
| `src/wfc.js` | Wave function collapse for the street plan |
| `src/cloth.js` | Verlet cloth for the flags |
| `src/footballer.js` | Players and referee: body, face, kit and skeleton |
| `src/people.js` | Staff and spectators |
| `src/moves.js` | Steps and results for each project's move |
| `src/demo.js` | The Move: direction, broadcast graphics and video saving |
| `src/kickabout.js` | The playable kickabout: input, ball, defenders, keeper and chase camera |
| `src/matchday.js` | Match cameras, podium photos on the big screens and the souvenir photo |
| `src/audio.js` | `StadiumAudio`: crowd, whistle, whooshes, roar and rain, synthesised with Web Audio |
| `src/data.js` | All content: profile, squad, bench, education, honours, roles, skills and project-document links |

## Routing

Every view is a hash route (`#/stadium`, `#/squad/9`, `#/resume` …), so each one is a shareable URL and the browser's back button works. `go(route)` in `main.js` does the work for each change:

1. Updates the DOM: active view, nav state (`aria-current`), breadcrumb, document title and scene card.
2. Tells the stadium what to show: facade colour, big-screen content, trophy, spotlight and player markers.
3. Moves the ball: a fresh possession, a pass to the next player, the shot, or the penalty setup.
4. Flies the camera with `stadium.flyTo()` along a lifted Bézier arc, then reveals the panel.

## The frame loop

`requestAnimationFrame` drives one loop in `main.js`, which calls `stadium.update()` and then positions the hotspot labels. `Stadium.update()`:

1. Advances time and shared shader uniforms.
2. Updates the camera rig (orbit, drag, parallax, damping, shake) and the matrices used for motion blur.
3. Calls `match.update(dt)` for every player, the referee and the ball.
4. Animates the confetti, fireworks, flags and trophy.
5. Lets adaptive quality adjust, then draws the planar reflection if it is needed and renders through the effect composer.

The loop allocates nothing per frame: scratch vectors are reused so the garbage collector never causes stutter.

## Rendering pipeline

`RenderPass` → `UnrealBloomPass` (quarter resolution, skipped by day) → a small effects pass (light shafts, camera motion blur, vignette, flash and a chromatic split on impacts) → `OutputPass` (tone mapping, colour space and the colour grade) → FXAA when multisampling is off. The composer renders into a half-float target with 2× multisampling on desktop.
