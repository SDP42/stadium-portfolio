# Rendering techniques

Everything on screen is generated in code: the 3D scene loads no models and, apart from the podium photos on the big screens, no image files. Photographs of the Etihad were used as reference for shape and colour; none are in the project.

| Technique | Where it is used | Code |
|---|---|---|
| Procedural modelling | Stands, roof, towers, campus buildings, trophy and people | `scene.js`, `campus.js`, `footballer.js`, `people.js` |
| Wave function collapse | Street plan of the terraces around the campus | `wfc.js` |
| Domain warping | Cloud shapes: noise looked up at a place that noise has moved | `sky.js` |
| Atmospheric scattering | Sky colour from air, haze and ozone, including pink light on the hills at blue hour | `sky.js` |
| Volumetric clouds | Ray-marched into the sky map | `sky.js` |
| Image-based lighting | The sky map lights and reflects in everything outside | `sky.js`, `outdoor.js` |
| Physically based materials | GGX shading for ground, buildings, trees, water and cladding | `outdoor.js` |
| Shadow mapping | Sun shadows outside, softer with distance from what casts them | `outdoor.js` |
| Ambient occlusion | From a height map of the campus, worked out once | `outdoor.js` |
| Normal maps | Paving, brick and water, drawn from height fields | `outdoor.js` |
| Flow map | Canal water moves along its banks | `campus.js` |
| Verlet cloth | Flags | `cloth.js` |
| Skinned meshes | Footballers | `footballer.js` |
| Baked lighting | Stands, crowd, aisles and pitch | `bake.js` |
| Planar reflection | Pitch, paving and canal | `renderMirror()` |
| Light shafts and motion blur | One effects pass after bloom | `buildPost()` |
| Exponential fog | Standard materials, `hazy()` for hand-written shaders, `aerial()` outside | `scene.js`, `outdoor.js` |
| Emissive materials | Windows, lamps, LED boards, screens and doorways | `scene.js`, `campus.js` |
| Particles | Rain, confetti and fireworks | `scene.js` |
| GPU instancing | Crowd, houses, trees, cars, masts and staff | `scene.js`, `campus.js` |
| Telephoto framing | The Skyline and Pennines views, a narrow lens from far away | `main.js` |
| Bloom and colour grade | A look for each of the four times of day | `buildPost()`, `setTime()` |

## Sky

The sky is too heavy to work out for every pixel of every frame. It is painted into a small high-range map a strip at a time, and the two newest maps are crossfaded. The dome, reflections, water, distance haze and material highlights all read that one map, so they always agree.

## Sun shadows and shade

The shadow map is redrawn only when the sun moves, so it is free the rest of the time. Clouds in the sky map cast shadows too.

## Footballers

Sports games build a player from one detailed body, a skeleton and painted textures. The same recipe is used here, with sculpting in place of scans:

- **Body:** a continuous mesh over 13 bones, so knees, elbows and shoulders bend. Three levels of detail swap by distance and share the skeleton.
- **Face:** nose, eye sockets, brow, cheekbones, lips and jaw are sculpted by formula. More of the mesh's columns point forward, where the features are.
- **Texture sheet:** skin tone, eyes, brows, stubble, shirt number, project name and trim are painted on one canvas per player.
- **Material:** one shader treats skin, cloth, hair and boots differently.
- **Looks:** `HOME` and `WORLD` in `match.js` set skin, hair, beard, boots, height and build by position. They are types of player and not portraits: no real footballer's name, face or likeness is used.

Close-up bodies take about 85 ms each to sculpt, so they are made in 3 ms slices between frames. A player the camera is heading for goes first.

## Baked lighting

At start-up `createBaker()` casts 72 rays from points on the stands and the pitch, and adds up 48 lamps round the roof opening. Each point stores three numbers: how much open sky it sees, how much floodlight reaches it, and how much of its view is grass. The stands keep them on their vertices, each spectator carries their own, and the pitch uses a 58 × 39 texture. Shaders mix the three by time of day, so one bake covers all four times of day. Only the sun's patch on the grass stays live, because the sun moves.

The bowl is symmetric both ways, so only a quarter of it is computed.

## Planar reflection

The scene is drawn a second time at half size from a camera mirrored below the ground, without the crowd, rain or ground itself. The pitch and paving read that image back, blurred through its mip levels: grass scatters it, puddles keep it sharp. It is strongest in the rain and faint on dry grass at night. It is skipped on phones and in dry daylight, and adaptive quality can switch it off.

## Motion blur

The effects pass rebuilds each pixel's world position from depth, finds where it was on the previous frame and averages eight samples along that line. A still camera costs nothing extra. Players are not blurred by their own movement. It is off when the visitor prefers reduced motion.

Each of the composer's two targets needs its own depth texture. `EffectComposer` clones the first target, and the clone shares the texture, which fails as soon as multisampling is off (phones, and lower quality levels).

## Colour grade

After tone mapping, the output pass applies a contrast curve, saturation, a tint in the shadows and another in the highlights, then a little dither so dark skies do not band. `setTime()` crossfades the values with the rest of the lighting.
