# Credits and licences

Gallows Gulch's code, word list, definitions and host script were written for this game, with Claude (Anthropic) doing
the writing. Everything else is listed below with where it came from and the terms it comes under. File-by-file
measurements are in [ASSETS.md](ASSETS.md).

> Before you sell the game or reuse its assets, check each source's current terms yourself. The notes here summarise
> them and aren't legal advice.

## Engine

| What | Source | Licence |
|---|---|---|
| three.js r147 (`three.min.js`, plus `GLTFLoader`, `SkeletonUtils`, `EffectComposer`, `RenderPass`, `ShaderPass`, `CopyShader`, `LuminosityHighPassShader` and `UnrealBloomPass` from its examples) | [three.js](https://github.com/mrdoob/three.js) by the three.js authors. Loaded from jsDelivr; a copy is in `vendor/three-r147/` for offline tests | MIT ([vendor/three-r147/LICENSE](vendor/three-r147/LICENSE)) |

## 3D models and textures

| File | What it is | Source | Licence / terms |
|---|---|---|---|
| `assets/models/LeePerrySmith.glb` | The scanned head that every face is made from | "Lee Perry-Smith" head scan by [Infinite-Realities](https://www.ir-ltd.net/), as shipped in the three.js examples (`examples/models/gltf/LeePerrySmith/`) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/): credit Lee Perry-Smith / Infinite-Realities (the game's menu does) |
| `assets/textures/Map-COL.jpg` | Its colour map | Same scan | CC BY 3.0 |
| `assets/textures/Infinite-Level_02_Tangent_SmoothUV.jpg` | Its normal map | Same scan | CC BY 3.0 |
| `assets/textures/skin-spec.jpg` | Its specular map, reduced to 512 px greyscale for this game | Made from the scan's `Map-SPEC.jpg` | CC BY 3.0 |
| `assets/models/Xbot.glb` | The body every person is built on, and its seven animation clips | The "X Bot" character and motion capture from [Mixamo](https://www.mixamo.com) (Adobe), as packaged in the three.js examples (`examples/models/gltf/Xbot.glb`) | Mixamo's terms: free to use in your own games and projects, commercial ones included. Don't redistribute the raw character or animation files as assets on their own. |
| `assets/models/people.glb`, `heads.glb`, `assets/textures/skin_m1–5.jpg`, `skin_w1–3.jpg`, `skin_hand.jpg`, `hair_m.webp` | The people's bodies and clothes, eight faces, the men's hair and beards, the hats, and their skin | Body and face shapes, skins and the men's hair from [MakeHuman](http://www.makehumancommunity.org/), by way of the npm package `ara3d-data` 1.4.0; fitted to the game's skeleton, dressed and given hats in Blender and Python for this game | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `assets/models/Horse.glb` | The horses | Made for this game in v58, in Python and Blender: the body, its skeleton, the gaits, the mane and tail and the tack. (Up to v57 this was the three.js example horse.) | The repository owner's |
| `assets/models/ARC09.glb` | The ARC-09 laser gun in the town shootout | Made by the repository owner with Claude in another chat ([shared conversation](https://claude.ai/share/81d4dfb3-5bde-47ce-bfd7-b271eaca932c)) as a textured GLB. Packed for the game with `tools/pack_arc09.py`: tangents dropped, meshes quantized, textures reduced to 1024 px (emissive 512 px) JPEG | The repository owner's |
| `assets/models/Revolver.glb` | Your revolver: in your hand, on the barrel by the gallows, on the laser's crate, and the gunsmith's Colt | Made by the repository owner with Claude in another chat ([shared conversation](https://claude.ai/share/fbb8fa5c-1538-44a9-b5ee-fc0edb0ee30e)) as a textured GLB (exported from Blender). Packed for the game with `tools/pack_revolver.py`: the parts that never move merged by material, the hammer, trigger and cylinder kept at their pivots, meshes quantized, textures halved (JPEG) | The repository owner's |
| `assets/models/RevolverLow.glb` | The same revolver in the townsfolk's and the riders' hands | `Revolver.glb` thinned out in Blender (`tools/art/people/revlow.py`) | The repository owner's |

### Photographed skies and surfaces (new in v58)

All of these are CC0: free for any use, no credit required. They were taken from two npm packages that carry them:
`aframe-enviropacks` 0.10.0 (HDRI Haven, Texture Haven and CC0 Textures, now Poly Haven and ambientCG) and `fitout-assets` 1.2.0
(Poly Haven). Each was cropped, re-coloured and re-packed for the game.

| File | What it is | Source |
|---|---|---|
| `sky_day.jpg` | The afternoon sky | [Winter Lake 01](https://polyhaven.com/a/winter_lake_01), HDRI Haven |
| `sky_dusk.jpg` | The sunset | [The Sky Is On Fire](https://polyhaven.com/a/the_sky_is_on_fire), HDRI Haven |
| `wood_*`, `clap_*`, `plank_*`, `shake_*` | Sawn timber, lapped boards, planks, shingles | [Brown Planks 04](https://polyhaven.com/a/brown_planks_04), Texture Haven, and [WoodFloor041](https://ambientcg.com/a/WoodFloor041), CC0 Textures |
| `dirt_*`, `cliff_*` | The street and the red cliffs | [Sandstone Cracks](https://polyhaven.com/a/sandstone_cracks), Texture Haven |
| `scrub_*` | The ground off the street | [Forrest Ground 03](https://polyhaven.com/a/forrest_ground_03), Texture Haven |
| `stone_*` | Boulders | [Rock 05](https://polyhaven.com/a/rock_05), Texture Haven |
| `brick_*` | Brick | [Large Red Bricks](https://polyhaven.com/a/large_red_bricks), Rob Tuytel, Poly Haven |
| `iron_*` | Black, rusting iron | [Smooth Concrete Floor](https://polyhaven.com/a/smooth_concrete_floor), Dimitrios Savva, Poly Haven (its grain, re-coloured) |
| `hide_*` | Leather | [Brown Leather](https://polyhaven.com/a/brown_leather), Rob Tuytel, Poly Haven |
| `linen_n.jpg` | Shirts and skirts | [Rough Linen](https://polyhaven.com/a/rough_linen), colormass and Rico Cilliers, Poly Haven |
| `wool_n.jpg` | Coats and trousers | [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone), colormass and Rico Cilliers, Poly Haven |
| `felt_n.jpg` | Hats | [Velour Velvet](https://polyhaven.com/a/velour_velvet), colormass and Rico Cilliers, Poly Haven |

`plants.webp`, `straw_*`, `horsehair.webp`, `horse_n.jpg` and `folds_n.jpg` were made for this game in Blender and
Python.

The film curve in the tone mapping is AgX, after Troy Sobotka's work, in the form used by Blender and
[three.js](https://github.com/mrdoob/three.js) r160 (MIT).

Everything else you see is made by the code: the town, the terrain, the gallows, the props, the clothes' cut and colours,
the women's hair, the weapons at the gunsmith's, the birds, the smoke and the dust.

## Audio

| Files | What they are | Source | Terms |
|---|---|---|---|
| `assets/audio/soundtrack.mp3` | "Eagle's Caw", the soundtrack | Made with [Suno](https://suno.com) (credited in the file as *musicmaiker*). Provided by the repository owner, re-encoded to 128 kb/s with a seamless loop region | Suno's terms for the plan it was made on decide whether it can be used commercially (free-plan songs have been limited to non-commercial use) |
| `assets/audio/voice/*.mp3` (43 files) | The host's lines (`siege3`, "Shoot that stranger!", is cut from the end of `siege0`) | [ElevenLabs](https://elevenlabs.io) text-to-speech, voice "John Morgan". Each line was picked from two takes, checked against its script by speech recognition, trimmed and level-matched | ElevenLabs' terms for the account they were made on (paid plans include a commercial licence for generated audio) |
| `assets/audio/sfx/taunt0–6.mp3` | The gunmen's taunts | ElevenLabs text-to-speech, voices "Rusty Wade" (townsmen) and "Matthew Schmitz, Old Outlaw" (the executioner) | As above |
| `assets/audio/sfx/shout0–5.mp3` | The posse's shouts in the getaway | ElevenLabs text-to-speech (Eleven v4), voices "Rusty Wade" (shout0–3, shout5) and "Matthew Schmitz, Old Outlaw" (shout4, the last rider). Each picked from two takes, checked by speech recognition, trimmed and level-matched | As above |
| `assets/audio/sfx/scream0.mp3`, `canyon0.mp3` | The scream over the cliff, and the impact far below | ElevenLabs sound-effect generation (picked from four takes each), trimmed and level-matched | As above |
| `assets/audio/sfx/neck0.mp3` | The neck breaking as the rope catches the hanged man | Recorded and provided by the repository owner. Trimmed to 0.34 s (a click at the end of the recording cut off), made mono and level-matched | The repository owner's |
| `assets/audio/sfx/crows.mp3` | Every crow call in the game | Two recordings of crows provided by the repository owner. Low hum and handling noise filtered out and the hiss reduced; cut into 20 single caws (17 short, 3 long; one caw clipped at the start of a recording left out), each level-matched, faded and followed by silence. The game finds the caws in the file and strings them into calls | The repository owner's |
| `assets/audio/sfx/gallop.mp3` | Every hoofbeat in the getaway, your own horse's and the posse's | A recording of a horse at a gallop provided by the repository owner (62 s, a 22 s take played nearly three times over; only the first take used). Clipped peaks rebuilt, made mono and high-passed; cut by `tools/cut_gallop.py` into 24 single hoof hits on dirt, each rung out, faded, level-matched and followed by silence. The game finds the hits in the file and plays one per hoof as it lands | The repository owner's |
| `assets/audio/sfx/flap0–1`, `glass0–2`, `pane0–2`, `tin0–2`, `ric0–2`, `keg0–2` | A crow's wings, a bottle shattering, a window shattering, a tin can hit, a ricochet off iron, a bullet into a water barrel | ElevenLabs sound-effect generation (Eleven text-to-sound v2), the best two or three of four takes each, trimmed and level-matched | ElevenLabs' terms, as above |
| `assets/audio/sfx/smash0–2.mp3` | Something wooden shot to pieces | ElevenLabs sound-effect generation (Eleven text-to-sound v2), the best three of four takes, trimmed and level-matched | ElevenLabs' terms, as above |
| `assets/audio/sfx/horse0–2.mp3` | A horse's cry as it's shot and goes down | ElevenLabs sound-effect generation (Eleven text-to-sound v2), the best three of four takes, trimmed and level-matched | ElevenLabs' terms, as above |
| `assets/audio/sfx/` (the other 34 files) | Gunshots, ricochets into wood, bullet whizzes, pain cries, coughs, sword, rope cut, hammer cock, dry fire | ElevenLabs sound-effect generation, trimmed and level-matched for the game | As above |
| `assets/audio/silence.mp3` | One second of silence, used to unlock audio on iPhones | Made with FFmpeg | No restrictions |

Footsteps, wind, the crowd's murmur, the horse's snort, the town's hoofbeats (and the getaway's until the recording's ready), the lasso's swish, the wind of the gallop, the bell, a shot crow's smack, bursting straw, splashes, spurts of dirt, a tin can bouncing, the laser's hum, whine, charge and zap, the meat landing and sizzling, a man burning to ash, and the fallback music are synthesized live with Web Audio.

## Fonts

Loaded from Google Fonts when the page opens, not included in this repository.

| Font | Used for | Licence |
|---|---|---|
| [Sancreek](https://fonts.google.com/specimen/Sancreek) | Titles, signs, the poster | SIL Open Font License 1.1 |
| [Zilla Slab](https://fonts.google.com/specimen/Zilla+Slab) (500, 700) | Everything else in the interface | SIL Open Font License 1.1 |
| [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) | The marker writing on the word board, and the words on the end sign and in the Word Book | Apache License 2.0 |

## Tools used to make it

[Blender](https://www.blender.org) 5.3 (v58's bodies, clothes, horses and plants), [meshoptimizer](https://github.com/zeux/meshoptimizer) (thinning meshes),
[FFmpeg](https://ffmpeg.org) (audio processing), [Pillow](https://python-pillow.org) and NumPy (texture baking and
analysis), [Playwright](https://playwright.dev) with Chromium (the test harness and screenshots), and the Whisper
speech-recognition model run with [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (checking each recorded line).
