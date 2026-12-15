# Songling Mountain · Asset sources and credits

These credits draw on the current `assets/` directory, the import scripts, and earlier production notes. Each license label applies to the specific upstream asset it describes. The available records do not establish a single redistribution license for the entire game or its art assets.

## Character and clothing

**MakeHuman Community** supplied the body data and system assets. The original copyright notices credit Data Collection AB and project contributors. The source names below match the files used by the original character export script, `bake.py`.

| Game file | Source and processing |
| --- | --- |
| `assets/player/resident.json` | The hm08 base mesh, body shape targets, default skeleton, and skin weights from the [MakeHuman data directory](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data), plus the meshes for the system assets below. Changes to body shape, clothing fit, and skinning produced a character with 64 bones and 6 mesh parts. |
| `outfit.webp`, `weave.webp`, `pockets.webp` | Color, normal, and ambient occlusion maps for `male_casualsuit01`. |
| `shoes.webp`, `hair.webp` | The `shoes02` shoes and `short02` hairstyle. |
| `eyes.webp`, `brows.webp`, `skin.webp` | The `low-poly` eyes with the `brown_eye` texture, `eyebrow004` eyebrows, and the `middleage_caucasian_male` skin material. |

The local source files for the base mesh, body shape targets, skeleton, and weights carry CC0 notices. Clothing, facial features, hair, and skin assets came from the [CC0 asset pack](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) listed on the [MakeHuman system assets page](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). The corresponding model, clothing, or material descriptors carry CC0 notices. The asset pack and export script document the origin of individual textures.

The upstream links do not identify a specific commit. When rebuilding the character, preserve the copyright and license notices that accompany the version you use.

## Studio and landscape

[The Safehouse at 1:00:43](https://www.youtube.com/watch?v=4N_-54bbP0M&t=3643s) served as a visual reference for the studio and early mountain imagery. The studio interior was modeled in Blender. The game generates the villa, terrain, vegetation, and vehicles in code. The asset pack excludes the original video, reference screenshots, and original soundtrack.

| Game asset | Production notes |
| --- | --- |
| `assets/study/parts.json`, `room-*.bin` | The import script, `tools/import-assets.mjs`, removes obsolete nodes such as the old window view from the Blender export, then compresses and splits the model into chunks. The model contains 31 embedded textures. The original `fabrics.py` and `terminals.py` scripts drew the rug, notes, keycaps, nameplates, screens, and panel wear. OpenAI ImageGen generated the `archive` collage. The studio also uses the wood and stone textures listed below. |
| `assets/world/granite.webp`, `walnut.webp`, `juniper.webp` | The *Textures* production notes for the earlier weathered-props build credit OpenAI ImageGen for the granite, walnut, and juniper textures. |
| `assets/world/granite-sierra.webp` | The *Mountain Prompts* notes for the weathered-props build describe generating a mountain landscape from the reference frame. The later forest build used a rocky slope from that image as a terrain texture. |
| `assets/world/conifers.webp`, `bough.webp` | The *Forest Assets* production notes credit OpenAI ImageGen for the conifer atlas and the pine branch texture with transparency. |
| `assets/reflections/view-0.webp` through `view-5.webp` | The `tools/bake.mjs` script renders a six-face cubemap from the game's 3D forest scene. The villa's exterior glass and the car windows use these reflections. Regenerate the cubemap after changing the forest or ambient lighting. |

## Rendering, audio, and flight display

- **Three.js** version `0.187.0` (© 2010–2026 three.js authors) uses the MIT license. The build script includes the copyright notice and full license text in HTML comments in both the web and offline builds. Preserve those comments when repackaging or minifying the pages.
- **Audio.** The game synthesizes its sound effects in real time with the Web Audio API in `src/audio/sound.js`.
- **Flight display.** The game draws bitmap characters and symbols in `src/flight/osd.js`. Betaflight OSD provided the visual reference. The RadioMaster name identifies compatible controller hardware. The game includes no firmware from either project or brand.

## Rights to review before distribution

The production records document the sources of the reference imagery, generated textures, and models. They contain no authorization from the original video's rights holder for this game. They also leave the scope of sublicensing for the complete studio model and generated images unspecified.

Earlier scripts used system fonts to render some device labels and notes into textures. The current asset pack contains no font files.

Before public deployment, commercial use, or separate distribution of the assets, review the rights and terms that apply to the intended use. The CC0 notices on the character source files apply only to those files.
