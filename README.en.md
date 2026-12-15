# Songling Mountain · 松岭山居

[简体中文](README.md) · **English**

**[Play online](https://seamys.github.io/songling-play/)** · [Choose an aircraft](https://seamys.github.io/songling-play/#setup) · [Debug switches](https://seamys.github.io/songling-play/#bindings) · [Open radio calibration](https://seamys.github.io/songling-play/#radio) · [Controls](#exploring-the-villa) · [Development](#development-and-verification)

Explore a mountain villa and the surrounding valley in this single-player Three.js game. Start by the fireplace, step into the studio, drive the winding road to Songxi Village, or fly a first-person view (FPV) drone over Mirror Lake and the observatory.

The game interface is in Chinese. This guide pairs the on-screen labels with English translations.

## Getting started

- **Online** — Open [the game](https://seamys.github.io/songling-play/) in a desktop browser with WebGL 2 support. You can play without an account.
- **Offline** — If you have the single-file build, open `offline/index.html` in your browser. The file contains the scripts, models and textures. Playing offline requires no installation.
- **From source** — The [source repository](https://github.com/seamys/songling-mountain) excludes generated builds. Use npm and a Node.js version that satisfies `engines.node` in [package.json](package.json). From the project root, run the following commands and open the preview URL printed in the terminal.

```sh
npm ci
npm run build
npm run preview
```

The build uses the included assets and locked dependencies. It runs independently of Blender and earlier project directories. The preview server reads `dist/`. After changing the source, rebuild and refresh the page.

## Exploring the villa

Select **工作室** (Studio) at the bottom of the screen. Once the room loads, press `V` to switch to first person and walk up to the workbench. To drive, select **车旁** (Go to car) and press `E` when **上车驾驶** (Get in and drive) appears.

| Activity | Controls |
| --- | --- |
| Walk | Use `W A S D` to move and hold `Shift` to run. Drag to look around. In third person, use the mouse wheel to change the camera distance. |
| Interact | Press `E` or `F` near a door, seat, bed or car to open or close the door, sit down, lie down, or enter or leave the car. Interact again to stand up. |
| Drive | Press `W` to drive forward and `S` to reverse. Steer with `A` and `D`. Hold `Space` to brake and press `E` once stopped to get out. |
| Change view | Press `V` to switch between first and third person, including the driver's view. Press `M` for the floor plan and `H` to hide or restore the interface. |
| Reset | Press `R` to return to the living room. While driving, this returns the car to the driveway. |

### Photo mode

Select **取景** (Photo mode) and choose a viewpoint along the bottom. Scroll to the end of the list for **东湾** (East Bay), **旧桥** (Old Bridge) and **木场** (Sawmill).

Drag to rotate, right-drag to pan and scroll to zoom. Move with `W A S D`, descend with `Q` and rise with `E`. Press `M` to open the valley map and click a location to jump there. Select **返回游戏** (Return to game) to resume.

## FPV flying

Close the floor plan and press `G`. For your first flight, press `1` to select Mirror Lake and use the keyboard in ANGLE mode. Press `Space` to start. After the three-second countdown, hold `W` to fly through the first illuminated gate. Press `H` to display the direction to the next gate.

### Courses

Open a course link below to go straight to the start, or press `1` through `6` while on standby or paused. Switching courses resets the current run.

| Key | Course | Route |
| --- | --- | --- |
| `1` | [镜湖 · 水上巡航](https://seamys.github.io/songling-play/#fpv-1) (Mirror Lake) | 10 gates. Hold altitude through gentle turns over water. |
| `2` | [山居 · 林冠环线](https://seamys.github.io/songling-play/#fpv-2) (Canopy Circuit) | 12 gates. Clear the roof, climb above the trees and return over the terrace. |
| `3` | [北岭 · 穹顶速降](https://seamys.github.io/songling-play/#fpv-3) (North Ridge Dive) | 15 gates. Round the west side of the observatory and dive along the ridge. |
| `4` | [东湾 · 船坞穿行](https://seamys.github.io/songling-play/#fpv-4) (East Bay Docks) | 16 gates. Fly through a boat shed, climb over the warehouse roof and skim the water into the second slip. |
| `5` | [旧桥 · 钢桁穿梭](https://seamys.github.io/songling-play/#fpv-5) (Old Bridge) | 18 gates. Thread the steel trusses, dive below the deck and bank around a pier before climbing back up. |
| `6` | [南坡 · 锯木场](https://seamys.github.io/songling-play/#fpv-6) (South Slope Sawmill) | 19 gates. Cross the mill floor, clear the kiln roof, descend between the chimneys and fly under the gantry crane. |
| `0` | 自由飞行 (Free flight) | Explore without gates. Launch from 山居 (Villa), 镜湖 (Mirror Lake), 山巅 (Summit), 东湾 (East Bay), 旧桥 (Old Bridge) or 木场 (Sawmill). |

Fly through the highlighted gates in order, approaching each from the front. If you miss one or cross it backwards, circle around and try again. Hitting a gate frame ends the attempt. The timer excludes the countdown and pauses.

### Flight controls

| Key | Action |
| --- | --- |
| `Space` | Start, pause or resume. |
| `R` / `N` | Retry from the start / advance after completing a course. |
| `W S` / `A D` / `Q E` | Pitch forward or back / roll left or right / yaw left or right. |
| `Shift` / `C` | Increase / decrease throttle. |
| Mouse wheel | Adjust the camera's upward tilt. |
| `P` / `K` | Open aircraft setup / inspect live radio input and assign switches. |
| `T` | Pause and switch between ANGLE (self-leveling) and ACRO (angular rate control). |
| `F` / `B` | Toggle 4:3 and widescreen / cycle through a clear feed, simulated analog video and heavy interference. |
| `H` | While flying, cycle through flight instruments, navigation instruments and a hidden on-screen display (OSD). |
| `J` | Open radio calibration. |
| `Esc` / `G` | Press `Esc` to close calibration. With the panel closed, either key returns you to the character. |

### Aircraft and battery selection

Press `P` in [FPV mode](https://seamys.github.io/songling-play/#fpv) or [open setup](https://seamys.github.io/songling-play/#setup). Choose a brand and model from [11 presets](docs/aircraft.md) by GEPRC, iFlight, BETAFPV, Rotor Riot and SpeedyBee. The default custom setup is a 5-inch quad with a 6S 1400 mAh pack. Changing prop size or cell count switches the selected model to Custom.

- Choose 3, 3.5, 5, 7, 7.5 or 10 inches, 3S, 4S, 6S or 8S, and 450–6000 mAh. Each model has its own response and drag. The game estimates battery consumption, voltage sag and low-voltage warnings. You can continue flying with an empty pack.
- Preview camera tilt from −20° to 55° and vertical field of view from 65° to 115°. Adjust ACRO rates and stick expo independently. Handling, camera and power settings are simulator estimates.
- Opening setup pauses flight. Press `Esc` to discard edits. Saving a different model, prop size, pack, course or launch pad resets the run. Camera, control and aspect changes preserve progress. The browser remembers your aircraft settings locally.

### RadioMaster Pocket

1. Connect a USB data cable to the Pocket's top USB-C data port. Select **USB Joystick** on the transmitter. Click the game page and move a stick so the browser can detect the controller.
2. Press `J` in FPV mode or [open calibration directly](https://seamys.github.io/songling-play/#radio) by appending `#radio` to the game URL. A matching Pocket has a built-in profile. A valid profile you saved takes priority.
3. Set throttle to minimum and center the other three axes. Select **开始识别** (Start detection). Follow the prompts for roll, pitch, yaw and throttle, moving one axis at a time and holding briefly at each end. You can also select AETR or TAER, map individual axes and reverse their direction. Verify the response bars and select **保存并返回** (Save and return). If you entered through `#radio`, **识别并自动保存** (Detect and save) saves automatically after the axes settle with throttle low and the other axes centered.
4. Check that the input selector shows **遥控器** (Transmitter). Keep throttle low, press `Space`, then slowly raise throttle toward the midpoint to start. Keyboard controls in ANGLE mode help hold altitude when you release the throttle keys. With the transmitter, you control throttle continuously.

For a left-hand throttle setup, use the following mapping as a guide. Confirm the actual channel order against the live preview.

| Stick movement | Flight axis | Keyboard |
| --- | --- | --- |
| Left stick, vertical | Throttle | `Shift` / `C` |
| Left stick, horizontal | Yaw | `Q` / `E` |
| Right stick, vertical | Pitch | `W` / `S` |
| Right stick, horizontal | Roll | `A` / `D` |

If the transmitter disconnects or a mapped axis becomes unavailable, flight pauses. Lower throttle before resuming after reconnection. If the offline page cannot detect the transmitter, try the local preview URL and check whether the browser allows the Gamepad API.

The radio supplies control inputs. The game simulates battery consumption, voltage, signal strength and link quality.

### Debugging switches in Chrome

Press `K` in FPV mode or [open the switch monitor](https://seamys.github.io/songling-play/#bindings). Click in the page and move a switch to see the live axis values and button highlights. The defaults match the Pocket USB output tested for this game. A different transmitter configuration may use different channels.

| Switch | USB input | In flight | In aircraft setup |
| --- | --- | --- | --- |
| SA | Axis 5 | Low pauses, high starts or resumes | Start disabled |
| SB | Axis 6 | Low, middle and high select flight, navigation and hidden OSD | Move from middle to low or high for the previous or next row |
| SC | Axis 7 | Low, middle and high select clear, analog and interference | Move from middle to low or high to decrease or increase |
| SD | Axis 8 | Low selects ANGLE, high selects ACRO | Read on return to flight |
| SE | Button 1 | Pause and open aircraft setup | Press again to save |

Lower throttle before moving SA from low to high. Connecting or reconnecting with SA already high never starts flight. In setup you can also select with pitch, adjust with roll and hold full yaw for half a second to cancel (left) or save (right). SB and SC set the display and signal again when you leave setup.

Select **学习** (Learn), move one switch and select **保存按键** (Save bindings). Enable **跟随** (Follow) to read switch positions or disable it to trigger once per activation. The four calibrated stick axes stay reserved. The browser saves bindings by device and axis layout.

## Development and verification

| Command | Purpose |
| --- | --- |
| `npm run build` | Use esbuild to generate the static site in `dist/` and the standalone `offline/index.html`. |
| `npm run preview` | Serve the built site locally. Set the `PORT` environment variable to choose another port. |
| `npm test` | Run Node.js tests for terrain, character behavior, collisions, racing, calibration and rendering logic. |
| `npm run lint` | Run ESLint. |
| `npm run format:check` / `npm run format` | Check source formatting / apply Prettier. |
| `npm run check` | Run lint, formatting checks, unit tests and the build in sequence. |
| `npm run test:e2e` | Use Playwright to check loading and interactions under a website subpath and from the offline file. |
| `npm run bench` | Measure startup and frame times in representative scenes. Use `npm run bench -- --startup` for startup alone. |
| `npm run bake` | Regenerate environment reflections in `assets/reflections/`. Rebuild afterward. |

Run `npm run build` before browser tests, benchmarks and screenshot capture. These tasks and reflection baking require Chromium. Install it with `npx playwright install chromium` or point `CHROME_PATH` to an existing browser executable.

For visual comparisons, run `node tools/views.mjs before` on the baseline build. Rebuild after making changes, then run `node tools/views.mjs current` to capture the same viewpoints in `artifacts/current/`. Run `node tools/compare.mjs before current` and open `artifacts/compare.html` to compare the images with a draggable divider.

### Project structure

| Path | Responsibility |
| --- | --- |
| `src/main.js`, `src/app.js` | Startup, scene assembly, photo mode and the main loop |
| `src/core/`, `src/world/` | Asset manifest, seeds, terrain, roads, vegetation, shoreline and settlements |
| `src/villa/`, `src/player/` | Villa and studio, character animation, interactions, cameras and vehicles |
| `src/flight/` | Flight physics, courses, race state, radio calibration and OSD |
| `src/render/`, `src/ui/`, `src/audio/` | Lighting, post-processing, user interface, floor plan and synthesized sound |
| `assets/`, `tools/`, `tests/` | Runtime assets, build and verification tools, and module tests |

### Repeatable generation and rendering

The [seed registry](src/core/generation.js) gives each layer a repeatable random sequence. Register a seed for each independent layer and call `stream(layer)` to obtain its random number generator. For spatially partitioned layers, pass integer grid coordinates to `stream(layer, cellX, cellZ)`. This lets you change roadside gravel without moving objects in the villa. Changing the sampling order within one layer can still change its layout.

Web Workers generate terrain rows in parallel, with a main-thread fallback. Rendering culls terrain tiles and tree instances outside the camera view and hides fine details at a distance. The studio loads and decompresses as you approach. Click the failure message to retry if loading fails. The analog video simulation scales the camera image independently of the instruments. See [Performance and regression testing](docs/performance.md) for measurements.

## Publishing and assets

The public [source repository](https://github.com/seamys/songling-mountain) and the [GitHub Pages repository](https://github.com/seamys/songling-play) are separate. The Pages repository contains only the contents of `dist/`.

Every push to `main` in the source repository starts [GitHub Actions](https://github.com/seamys/songling-mountain/actions/workflows/ci.yml). After lint, formatting checks, unit tests, both builds and the file integrity check pass, the workflow publishes the verified `dist/` to `seamys/songling-play` and compares the live HTML and game script with the build. Failed checks leave the previous game online.

Pull requests run checks only. Manual runs also exercise the game in Chromium. Neither publishes a release. See [Deployment](docs/deployment.md) for access controls, retries and troubleshooting.

The browser stores personal best times, transmitter profiles and some display preferences locally. Clearing site data removes those settings. The offline file and the hosted game keep separate records.

Collision shapes approximate the visible objects. Watch for dock posts, bridge trusses and mill roofs in flight. Some scenery and small indoor props are decorative.

See [Asset sources and credits](docs/credits.md) for the character, studio, environment textures and third-party libraries. Review the terms for each asset before redistributing or reusing it.
