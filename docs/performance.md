# Performance and regression testing

## Reproducing the benchmarks

Use the same computer, browser version, and power mode for all runs.

1. Run `npm ci`, `npm run check`, and `npm run test:e2e` in order. Check for loading and WebGL errors before collecting timings.
2. Run `npm run bench` three times, one run at a time. Save the raw results from each run.
3. To measure a previous offline build with the same script, place it at `artifacts/baseline.html` and run `npm run bench -- ./artifacts/baseline.html`. Git excludes the original single-file build.

The script opens headless Chromium at 1280 × 720, waits 4.2 seconds after the game becomes playable, then samples the living room and Mirror Lake for 4.3 seconds each. Run `npm run bench -- --courses` to include East Bay, the railway bridge and the sawmill. The benchmark masks attached gamepads to keep the camera position repeatable.

**Startup time** runs from the start of navigation to the first browser animation callback after the game enters play mode. **Frame intervals** come from consecutive `requestAnimationFrame` timestamps. They measure browser callback timing. GPU render time and frame rates on slower devices or over a network can differ. Lower values are better for both metrics. P95 means that 95% of sampled intervals fall at or below the reported value.

## Build size and loading

| Metric | Baseline | Earlier optimized build |
| --- | ---: | ---: |
| Single-file offline build | 92,426,416 B | 50,337,374 B |
| Initial web assets | No separate web build | 8,678,170 B |
| Studio model | Processed at startup | 29,688,141 B loaded on approach |

The web sizes are the sum of the files on disk. HTTP compression, browser caching, and protocol overhead affect transfer sizes.

The game reads the four studio chunks in parallel and verifies the byte count after decompression. Entering the studio for the first time may cause a brief pause. The offline build still reads the entire HTML file at startup. It defers decompression, texture decoding, and model assembly until the studio is needed. The client makes no CDN requests.

## Geometry budgets at fixed camera positions

| Camera | Total terrain triangles | Terrain submitted after culling | Nearby forest triangles submitted |
| --- | ---: | ---: | ---: |
| Villa | 4,298,312 | 23% | 995,406 |
| Studio | 4,298,312 | 32% | 703,810 |
| FPV | 4,298,312 | 40% | 1,178,330 |

The terrain uses 100 mesh tiles that share vertex data. Culling tiles individually saves geometry at the cost of extra draw calls. The full map view still submits about 80% of the terrain.

The forest column covers the original nearby forest batches in the main camera pass. These batches contain 1,944,976 triangles before culling. The counts exclude distant forests, shadows, interiors, and newer decorative elements.

- **Terrain generation.** Up to 6 Web Workers compute terrain in parallel. Each samples an extra row along shared edges. Tests compare positions, normals, colors, and UV coordinates across seams.
- **Reflections.** Glass uses a cubemap baked from a fixed point in the mountain forest. The reflection direction changes with the viewing angle. Run `npm run bake` again after major changes to tree placement or sun position. The lake renders reflections in real time from the current viewpoint.
- **FPV rendering.** The analog video modes cap the 3D camera buffer at approximately 520,000 pixels. Clear mode retains the original render resolution. The on-screen display updates at up to 50 Hz. Flight controls update independently.
- **Visual checks.** Run `node tools/views.mjs current` to save local screenshots from fixed camera positions. Inspect them for floating objects, shoreline artifacts, incorrect reflections, and abrupt changes in tree detail alongside each performance comparison.

## FPV course expansion

Harbor, bridge and sawmill geometry is batched by detail level. Collision checks use spatial indices independently of the visibility of decorative parts. Nearby trees use a bounded instance pool. Road placement samples the rendered terrain triangles, including the displaced vertices. The regression tests check gate clearance, collision volumes and geometry budgets.

## Historical measurements before the FPV expansion

These measurements used the local single-file builds on Windows with Chrome at 1280 × 720. Each run started a separate browser process. Each cell lists the three samples in chronological order, in milliseconds.

| Build | Startup | Living room P95 | Mirror Lake P95 |
| --- | --- | --- | --- |
| Baseline | 9589 / 4745 / 4759 | 4.9 / 8.4 / 8.4 | 6.2 / 8.3 / 4.4 |
| Earlier optimized build | 7633 / 7548 / 7499 | 4.3 / 4.3 / 4.3 | 4.3 / 4.4 / 4.4 |

The two sets of full runs took place at different times. The machine's refresh rate limited both builds to a median interval of about 4.2 ms in both scenes. The earlier optimized build had shorter P95 frame intervals and a longer median startup time in this test. Terrain computation and first-frame shader initialization varied substantially between sessions, so file size alone is a poor predictor of startup time.

## Interleaved startup measurements

To reduce the effect of changes in system load, the follow-up test alternated between the same two offline files in the same browser at the same resolution. Each of the three rounds ran the baseline first and the earlier optimized build second, with a fresh browser process for each measurement.

Run both commands in this order for each round.

```sh
npm run bench -- ./artifacts/baseline.html --startup
npm run bench -- --startup
```

| Build | Round 1 | Round 2 | Round 3 | Median |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 8,513 ms | 8,489 ms | 8,097 ms | 8,489 ms |
| Earlier optimized build | 7,579 ms | 7,422 ms | 7,551 ms | 7,551 ms |

Median startup time fell by **938 ms**, or about **11%**, across these interleaved runs. This result reflects the combined effects of changes to scene detail, loading, models, terrain, and rendering. It applies to this machine during one test session. Performance may vary on other devices and networks.
