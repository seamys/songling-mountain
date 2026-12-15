// Keep the final display, UI and OSD at their native output size. Only the
// camera image sent to an analog video link benefits from a smaller target.
export function sceneScale(width, height, signalMode) {
  if (!signalMode) return 1;
  return Math.min(1, Math.sqrt(520000 / Math.max(1, width * height)));
}
