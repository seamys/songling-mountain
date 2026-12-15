import { buildRows, terrainAxis } from './terrain-data.js';
self.onmessage = ({ data: { first, last } }) => {
  const result = buildRows(terrainAxis(), first, last);
  self.postMessage(
    result,
    Object.values(result).map((a) => a.buffer)
  );
};
