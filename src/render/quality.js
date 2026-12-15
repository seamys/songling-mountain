// Keep the final display, UI and OSD at their native output size. Only the
// camera image sent to an analog video link benefits from a smaller target.
export function sceneScale(width, height, signalMode) {
  if (!signalMode) return 1;
  return Math.min(1, Math.sqrt(520000 / Math.max(1, width * height)));
}

// Preserve the viewport aspect ratio on ultrawide and high-DPI screens.
// The limit applies to render pixels, not CSS pixels or the browser UI.
export function pixelRatio(width, height, deviceRatio, pixelBudget) {
  return Math.min(deviceRatio, 2, Math.sqrt(pixelBudget / Math.max(1, width * height)));
}
