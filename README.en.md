# Songling Mountain · 松岭山居

[简体中文](README.md) · **English**

**[Play online](https://seamys.github.io/songling-play/)** · [Choose an aircraft](https://seamys.github.io/songling-play/#setup) · [Debug switches](https://seamys.github.io/songling-play/#bindings) · [Open radio calibration](https://seamys.github.io/songling-play/#radio) · [Controls](#exploring-the-villa) · [Development](#development-and-verification)

Explore a mountain villa and the surrounding valley in this single-player Three.js game. Start by the fireplace, step into the studio, drive the winding road to Songxi Village, or fly a first-person view (FPV) drone over Mirror Lake and the observatory.

The game interface is in Chinese. This guide pairs the on-screen labels with English translations.

## Getting started

Open [the game](https://seamys.github.io/songling-play/) in a browser with WebGL 2 support. If you have the standalone build, open `offline/index.html` directly. Playing offline requires no installation. Click a menu entry or use the arrow keys and `Enter`.

**Choose 初到山居 (First visit)** for the eight-step introduction. Follow the current objective through three chapters.

1. **Explore the villa.** Press `E` to sit by the fireplace. Wait for 起身 (Stand up), then press `E` again. Press `M`, choose the gold marker 门廊 (Porch) and press `E` to open the front door. Wait for it to slide open, then hold `W` to walk through the doorway. This step requires crossing the threshold on foot.
2. **Take the wheel.** Press `M`, choose 越野车旁 (Go to car) and press `E` to get in. Wait for the door to close. Hold `W` for about a second to drive forward 2 m. Release `W`, hold `Space` to brake and press `E` once stopped to get out.
3. **Fly your first gate.** Press `G` for Mirror Lake. With keyboard controls, select 自稳 ANGLE (Self-leveling), press `Space` and wait for the countdown. Hold `W` to cross the first cyan gate. Continue racing or press `Esc` to leave FPV and see your journal.

Select 收起引导 (Hide guide) to explore at your own pace. 继续引导 (Continue guide) resumes the saved step. The guide saves your objective and automatically repeats a prerequisite action such as sitting, opening the door or boarding the vehicle when necessary. After completing the introduction, 重温引导 (Replay guide) lets you start over and keep your stamps.

### Main menu

| Mode | What to do |
| --- | --- |
| [山居漫游 (Explore)](https://seamys.github.io/songling-play/#explore) | Start at the fireplace. Press `M` to visit the studio, bedroom or terrace. |
| 山路驾驶 (Drive) | Start beside the car and press `E` to get in. Steer right as you leave the driveway and follow the road on the minimap. |
| [FPV 飞行 (Fly)](https://seamys.github.io/songling-play/#fpv) | Choose from six timed courses or explore in free flight. |
| 自由取景 (Photo mode) | Explore 23 viewpoints and download photos without the interface. |

- **山居手记 (Journal)** tracks the introduction and eight stamps. Select a stamp to visit its location. Earn stamps by sitting on the fireplace sofa, opening the front door, sitting at the workbench, lying on the bed, driving forward 2 m, saving a photo, clearing a gate and finishing a course. You can also earn them while exploring freely.
- **操作指南 (Controls)** lists the controls for each mode. Open it with `F1` in the menu, on foot or while driving. In the villa or car, `Esc` opens the pause menu. Press `Esc` in a submenu to go back one level.
- **系统设置 (System settings)** adjusts rendering quality, master volume, first- or third-person view, look sensitivity, inverted vertical look and control hints. Changes take effect immediately. For smoother performance, select 流畅 (Performance).

## Exploring the villa

Press `M` for the villa map. Click a room or choose a destination from 快速移动 (Fast travel). You can also use the arrow keys and `Enter`. Press `M` or `Esc` to close the map. 越野车旁 (Go to car) follows the parked car.

| Activity | Controls |
| --- | --- |
| Walk | Use `W A S D` to move and hold `Shift` to run. On touch screens, push the left stick to the outer edge to run. Drag to look around. In third person, scroll to change the camera distance. |
| Interact | Press `E` or `F` near a door, seat, bed or car. Interact again to stand up or get out. |
| Drive | Use `W` to drive forward, `S` to reverse and `A D` to steer. Hold `Space` to brake. Leave room on the driver's side and press `E` when stopped to get out. |
| Change view | Press `V` to switch between first and third person, including the driver's view. Press `H` to hide or restore the interface. |
| Fullscreen | Press `F11` for browser fullscreen. Where supported, toggle game fullscreen from the top right of the main menu or the FPV video and radio menu. |
| Reset | Press `R` to return to the living room. While driving, this returns you and the car to the driveway. |
| Touch | Use the left stick to walk or drive. Drag the view to look around. Tap the action button to interact and hold 刹车 (Brake) to stop. |

### Photo mode

Select **取景** (Photo mode). The character stays in place while you move the camera. Filter by interiors, grounds, mountain scenery, lakeside or race venues. Use `←` and `→` to cycle through the selected group. Drag to rotate, right-drag to pan and scroll to zoom. Move with `W A S D`, descend with `Q` and rise with `E`. On touchscreens, drag with one finger to rotate or use two fingers to pan and zoom.

Press `M` and click the valley map to move the camera. Press `R` to reset the viewpoint and `H` to toggle the interface. Press `P` or select 保存照片 (Save photo) to download a clean PNG. Select 返回游戏 (Return to game) or press `Esc` to restore the interface, close the map and return to the character in turn.

## FPV flying

Press `G` in character mode or select FPV 飞行 from the main menu. The course list shows difficulty or your personal best for each race. Adjust aircraft settings and flight mode directly. 图传与遥控器 (Video and radio), labeled 更多 (More) on small screens, contains radio calibration, switch mapping, aspect ratio and video effects.

**Touch controls.** Tap 开始竞速 (Start race). Move the left stick vertically for throttle and horizontally for yaw. Use the right stick for pitch and roll. For the first gate on Mirror Lake, use ANGLE mode, push the right stick forward after the countdown, then release to slow down. Tap 暂停 (Pause) to change courses or settings. If a transmitter is active, tap the input selector on standby to switch back to touch or keyboard.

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

Cross the cyan gates in order from the front. The finish gate is orange. If you miss one or cross it backwards, circle around and try again. Glancing hits deflect the quad and hard impacts level it in place. After ground or water contact, hold `Shift`, push the left touch stick up or raise the throttle. A frame strike earns no gate credit. Line up and try that gate again. The clock, passed gates and battery usage carry on through contact. Press `R` for a full restart. The timer excludes the countdown and pauses.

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
| `Esc` / `G` | Press `Esc` to dismiss a panel or the options menu. With panels closed, either key returns you to the character. |

### Aircraft and battery selection

Press `P` in [FPV mode](https://seamys.github.io/songling-play/#fpv) or [open setup directly](https://seamys.github.io/songling-play/#setup). The panel has three sections.

- **机型与电池 (Aircraft and battery).** Choose a brand and model from [11 presets](docs/aircraft.md) by GEPRC, iFlight, BETAFPV, Rotor Riot and SpeedyBee. The default custom setup is a 5-inch quad with a 6S 1400 mAh pack. Choose 3, 3.5, 5, 7, 7.5 or 10 inches, 3S, 4S, 6S or 8S, and 450–6000 mAh. Changing prop size or cell count switches to Custom.
- **镜头与操控 (Camera and controls).** Preview tilt from −20° to 55° and vertical field of view from 65° to 115°. Adjust the ACRO rate and expo curve to see the simulated roll and pitch rates at half stick on a transmitter.
- **画面与航线 (Display and route).** Choose widescreen or 4:3 and select a timed course. Choosing a launch pad switches to free flight.

Opening setup pauses flight. Press `Esc` to discard edits. Saving a different model, prop size, pack, course or launch pad resets the run. Camera, control and aspect changes preserve progress. Each model has its own response and drag. The game simulates handling, battery consumption and voltage. You can keep flying with an empty pack.

### RadioMaster Pocket

1. Connect a USB data cable to the Pocket's top USB-C data port. Select **USB Joystick** on the transmitter. Click the game page and move a stick so the browser can detect the controller.
2. Press `J` in FPV mode or [open calibration directly](https://seamys.github.io/songling-play/#radio) by appending `#radio` to the game URL. A matching Pocket has a built-in profile. A valid profile you saved takes priority.
3. Set throttle to minimum and center the other three axes. Select **开始识别** (Start detection). Follow the prompts for roll, pitch, yaw and throttle, moving one axis at a time and holding briefly at each end. You can also select AETR or TAER, map individual axes and reverse their direction. Verify the response bars and select **保存并返回** (Save and return). If you entered through `#radio`, **识别并自动保存** (Detect and save) saves automatically after the axes settle with throttle low and the other axes centered.
4. Check that the input selector shows **遥控器** (Transmitter). Keep throttle low, press `Space`, then slowly raise throttle toward the midpoint to start. Keyboard controls in ANGLE mode help hold altitude when you release the throttle keys. With the transmitter, you control throttle continuously.

Check the live throttle and stick readings before launch. If SA is already high, cycle it low and high, or press `Space` at low throttle and then raise throttle to the midpoint. A newly recognized calibrated radio pauses a keyboard flight in place. Select the input button to keep using the keyboard or touch controls.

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

The [source repository](https://github.com/seamys/songling-mountain) excludes generated builds. Use npm and a Node.js version that satisfies `engines.node` in [package.json](package.json). Run these commands in the project root, then open the preview URL printed in the terminal.

```sh
npm ci
npm run build
npm run preview
```

The build uses the included assets and locked dependencies. It runs independently of Blender and earlier project directories. The preview server reads `dist/`. After changing the source, rebuild and refresh the page. The game runs entirely in the browser.

| Command | Purpose |
| --- | --- |
| `npm run build` | Use esbuild to generate the static site in `dist/` and the standalone `offline/index.html`. |
| `npm run preview` | Serve the built site locally. Set the `PORT` environment variable to choose another port. |
| `npm test` | Run Node.js tests for terrain, character behavior, collisions, racing, calibration and rendering logic. |
| `npm run lint` | Run ESLint. |
| `npm run format:check` / `npm run format` | Check source formatting / apply Prettier. |
| `npm run check` | Run lint, formatting checks, unit tests, builds and release file verification. |
| `npm run test:e2e` | Use Playwright to check loading and interactions under a website subpath and from the offline file. |
| `npm run test:journey` | Run the guided introduction in Chromium, including driving, crossing a gate, viewing the journal and downloading a photo. |
| `node tools/covers.mjs` | Recapture five menu backgrounds from the offline build into `assets/title/`. Rebuild to use them. |
| `npm run bench` | Measure startup and animation frame intervals. Add `-- --startup` for startup alone or `-- --courses` to include courses 4–6. |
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
| `src/render/`, `src/ui/`, `src/audio/` | Lighting, post-processing, user interface, villa map and synthesized sound |
| `assets/`, `tools/`, `tests/` | Runtime assets, build and verification tools, and module tests |

### Repeatable generation and rendering

The [seed registry](src/core/generation.js) gives each layer a repeatable random sequence. Register a seed for each independent layer and call `stream(layer)` to obtain its random number generator. For spatially partitioned layers, pass integer grid coordinates to `stream(layer, cellX, cellZ)`. This lets you change roadside gravel without moving objects in the villa. Changing the sampling order within one layer can still change its layout.

Web Workers generate terrain rows in parallel, with a main-thread fallback. Rendering culls terrain tiles and tree instances outside the camera view and hides fine details at a distance. The studio loads and decompresses as you approach. Click the failure message to retry if loading fails. The analog video simulation scales the camera image independently of the instruments. See [Performance and regression testing](docs/performance.md) for measurements.

## Publishing and assets

The public [source repository](https://github.com/seamys/songling-mountain) and the [GitHub Pages repository](https://github.com/seamys/songling-play) are separate. The Pages repository contains only the contents of `dist/`.

Every push to `main` in the source repository starts [GitHub Actions](https://github.com/seamys/songling-mountain/actions/workflows/ci.yml). After lint, formatting checks, unit tests, both builds and the file integrity check pass, the workflow publishes the verified `dist/` to `seamys/songling-play` and compares the live HTML and game script with the build. Failed checks leave the previous game online.

Pull requests run checks only. Manual runs also exercise the game in Chromium. Neither publishes a release. See [Deployment](docs/deployment.md) for access controls, retries and troubleshooting.

The browser stores introduction progress, stamps, personal best times, aircraft settings, transmitter profiles and system preferences locally. Clearing site data removes those settings. The offline file and the hosted game keep separate records.

Collision shapes approximate the visible objects. Watch for dock posts, bridge trusses and mill roofs in flight. Some scenery and small indoor props are decorative.

See [Asset sources and credits](docs/credits.md) for the character, studio, environment textures and third-party libraries. Review the terms for each asset before redistributing or reusing it.
