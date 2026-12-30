# Rendering techniques

Everything on screen is generated in code: the 3D scene loads no models and, apart from the podium photos on the big screens, no image files.

| Technique | Where it is used | Code |
|---|---|---|
| Procedural modelling | Stands, roof, facade, towers, trophy and people, built from superellipses, profiles and lathes | `scene.js`, `people.js` |
| Procedural textures | Seats, boards, screens, doorways and pitch markings drawn on canvas; grass, sky, paving and city from shader noise | `scene.js` |
| Emissive materials | Lit doorways and exit signs, press box, phone torches in the crowd, dugouts, LED boards, tunnel mouth | `scene.js` |
| Baked lighting | Sky visibility, floodlight and green bounce light on the stands, crowd, aisles, pitch and surround | `bake.js` |
| Exponential fog | `FogExp2` on standard materials, and the same formula added to hand-written shaders by `hazy()` | `scene.js` |
| Planar reflection | Wet pitch, and the paving outside | `buildMirror()`, `renderMirror()` |
| GPU instancing | Crowd, doorways, trees, cars, towers, masts and staff | `scene.js` |
| Bloom | `UnrealBloomPass` | `buildPost()` |
| Motion blur | Camera movement, from the depth buffer | `buildPost()` |
| Colour grade | A look for day, golden hour and night | `buildPost()`, `setTime()` |

## Baked lighting

At start-up `createBaker()` casts 72 rays from points on the stands and the pitch, and adds up 48 lamps round the roof opening. Each point stores three numbers: how much open sky it sees, how much floodlight reaches it, and how much of its view is grass. The stands keep them on their vertices, each spectator carries their own, and the pitch uses a 58 × 39 texture. Shaders mix the three by time of day, so one bake covers day, golden hour and night. Only the sun's patch on the grass stays live, because the sun moves.

The bowl is symmetric both ways, so only a quarter of it is computed.

## Planar reflection

The scene is drawn a second time at half size from a camera mirrored below the ground, without the crowd, rain or ground itself. The pitch and paving read that image back, blurred through its mip levels: grass scatters it, puddles keep it sharp. It is strongest in the rain and faint on dry grass at night. It is skipped on phones and in dry daylight, and adaptive quality can switch it off.

## Motion blur

The effects pass rebuilds each pixel's world position from depth, finds where it was on the previous frame and averages eight samples along that line. A still camera costs nothing extra. Players are not blurred by their own movement. It is off when the visitor prefers reduced motion.

Each of the composer's two targets needs its own depth texture. `EffectComposer` clones the first target, and the clone shares the texture, which fails as soon as multisampling is off (phones, and lower quality levels).

## Colour grade

After tone mapping, the output pass applies a contrast curve, saturation, a tint in the shadows and another in the highlights, then a little dither so dark skies do not band. `setTime()` crossfades the values with the rest of the lighting.
