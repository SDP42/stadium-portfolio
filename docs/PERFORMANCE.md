# Performance

## Measured

On an Apple M1 at Retina resolution (device pixel ratio 2), headless Chrome with GPU:

| Version | Frames per second | Worst frame |
|---|---|---|
| Before the performance pass | 6–7 | over 600 ms |
| After | 52–60 on every view | about 20–35 ms |

## What made the difference

- No CSS `backdrop-filter`, `mix-blend-mode`, film grain or custom cursor over the canvas: each forced the browser to re-composite the whole 3D view every frame.
- No shadow maps: instanced blob shadows for players, and the roof's sun shadow computed in the pitch shader.
- Motion blur that samples only pixels that moved since the last frame, instead of an 18-sample blur on every pixel.
- Bloom at quarter resolution, turned off by day.
- Merged and instanced geometry: one draw call for the crowd, towers, masts, stewards, cars, trees and city.
- Zero allocations in the frame loop, and hover raycasts throttled to one per frame.
- Rain built on first use, the résumé preview loaded on first open, and shaders compiled asynchronously.
- three.js and GSAP shipped as separate long-cached chunks.

## Adaptive quality

`Stadium.adaptQuality()` averages frame time over 40 frames, starting a few seconds after load. If frames run long it steps down:

| Level | What changes |
|---|---|
| 3 (start) | Full quality: 2× multisampling, pixel ratio up to 1.25 |
| 2 | Multisampling off |
| 1 | Reflections off, then pixel ratio 1 |
| 0 | Bloom off and the crowd cut to 55% |

When frames stay comfortably fast for a few seconds at level 1, it raises the pixel ratio again (at most twice), so a brief hitch does not leave the site blurry. The pixel ratio also follows the display when the window moves between screens.

Phones (coarse pointers) start lighter: pixel ratio 1, no multisampling, 9,000 fans and no rival team.

## People and smoothness (2.0)

- Spectators went from boxes to bodies with arms, at about 80 triangles and fewer vertices than before, because faces now share them.
- The bowl is split into 12 sectors (6 on phones), so stands behind the camera are not drawn.
- Frame times are averaged before they drive animation, and every ease is written as `1 - exp(-rate * dt)`, so motion feels the same at any frame rate.
- Quality only drops when most frames in a second are slow, so a hitch while something loads no longer switches off anti-aliasing.
- When multisampling is dropped, and always on phones, an FXAA pass smooths edges for a fraction of the cost.
- Measured in headless Chrome on an Apple M1 at 1440×900, device pixel ratio 2: 59–60 fps on the home, stadium, squad, player and kickabout views, with 95% of frames within 17 ms.

## Rendering techniques (2.1)

- Reflections and motion blur together add about 1.3 ms to a frame at 1440×900, device pixel ratio 2, on an Apple M1. The rest of the scene takes 14–19 ms uncapped, so on a warm machine the home view can start near 50 fps until adaptive quality turns multisampling off. It then holds 60.
- Baked lighting is worked out once at start-up. See [RENDERING.md](RENDERING.md).
- Phones skip the reflection pass and measured 60 fps in emulation on the same machine, not on a real phone.

## Campus, players and the inside view (2.2)

Work per frame at 1440×900, from the renderer's own counters:

| View | 2.1 draw calls | 2.2 draw calls | 2.1 triangles | 2.2 triangles |
|---|---|---|---|---|
| Inside | 1,456 | 200 | 8.5 million | 3.5 million |
| Player card | 612 | 164 | 4.2 million | 2.1 million |
| Home | 1,572 | 201 | 9.0 million | 3.5 million |

- **One material doubled the work.** The dugout roofs used three.js glass `transmission`, which draws every solid object a second time. Plain see-through glass looks the same at that size.
- **Uploads before drawing.** Sending a skeleton to the GPU in the middle of a frame makes tile-based GPUs store and reload the picture. `sendPoses()` sends them all first.
- **Hidden parts are skipped:** the campus from inside the bowl, and the match from outside.
- Start-up on the same Mac is about 3.2 s to the first view, against 2.5 s for 2.1, because there is more to build.
- Frame times were noisy while these were taken, so counts are given instead. Phones were checked in emulation, not on a real device.
