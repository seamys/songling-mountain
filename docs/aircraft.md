# FPV aircraft presets

[Open aircraft setup](https://seamys.github.io/songling-play/#setup) or press `G` to enter FPV and `P` to open setup. Choose a brand, select a model, then save. The game previews camera changes while flight is paused. Press `Esc` to discard edits.

Changing propeller size or cell count switches the profile to Custom. Changing capacity or camera settings keeps the selected model. Saving a different model, propeller size, cell count or capacity restarts the run at the launch point. The browser stores your saved profile locally.

## Preset catalog

The [game catalog](../src/flight/aircraft.js) uses the propeller sizes or nominal size classes and battery options on the linked manufacturer pages. Each row shows the battery selected for the game.

| Aircraft | Size | Battery | Notes |
| --- | --- | --- | --- |
| [GEPRC Cinebot30 Analog](https://geprc.com/product/geprc-cinebot30-analog-fpv-drone/) | 3″ | 4S 1300 mAh | 4S variant |
| [GEPRC CineLog35 V2 Analog](https://geprc.com/product/geprc-cinelog35-v2-analog-fpv-drone/) | 3.5″ | 6S 1300 mAh | 90 mm propellers |
| [GEPRC Vapor-X5 8S O4 Pro](https://geprc.com/product/geprc-vapor-8s-o4-pro-fpv-drone/) | 5″ class | 8S 1500 mAh | X5 variant, 1300–1800 mAh range |
| [GEPRC MOZ7 Analog](https://geprc.com/product/geprc-moz7-analog-long-range-fpv/) | 7.5″ | 6S 3300 mAh | LiPo option |
| [iFlight Nazgul Evoque F5 V2](https://shop.iflight.com/index.php?product_id=2758&route=product%2Fproduct) | 5″ class | 6S 1550 mAh | Analog version |
| [iFlight Chimera7 ECO](https://shop.iflight.com/product-cat123/Chimera7-ECO-6S-Pro2066) | 7.5″ | 6S 3300 mAh | 6S variant |
| [BETAFPV Pavo30](https://betafpv.com/products/pavo30-whoop-quadcopter) | 3″ | 4S 850 mAh | 76 mm propellers |
| [BETAFPV Pavo35](https://betafpv.com/products/pavo35-brushless-whoop-quadcopter) | 3.5″ | 6S 1100 mAh | 90 mm propellers |
| [BETAFPV X-Knight 5](https://betafpv.com/products/x-knight-5-fpv-toothpick-quad) | 5″ class | 6S 550 mAh | Lightweight racing model |
| [Rotor Riot CL2-XR](https://rotorriot.com/products/cl2-xr-6s-7-built-tuned-drone-avatar-elrs) | 7″ | 6S 1500 mAh | Freestyle option |
| [SpeedyBee Bee35 HD O3](https://www.speedybee.com/speedybee-bee35-3-5-inch-drone-hd-o3-air-unit-fpv/) | 3.5″ | 6S 1050 mAh | 1050–1300 mAh range |

## Simulation limits

Handling, camera tilt and field of view, ACRO rates and stick expo are game-specific estimates. The simulation estimates battery drain and voltage sag from the selected setup and throttle. The on-screen display (OSD) shows estimated charge used and per-cell voltage. Press `H` during flight for the navigation display with total pack voltage. Low voltage triggers a warning. The game allows continued flight after the simulated pack is empty.
