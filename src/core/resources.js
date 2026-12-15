// A single manifest backs both HTTP assets with content hashes and the inline offline export.
import study from '../../assets/study/parts.json';
const tag = document.getElementById('assets');
const files = JSON.parse(tag.textContent);
tag.remove();
export function url(key) {
  const result = files[key];
  if (!result) throw new Error('Unknown resource ' + key);
  return result;
}
export async function loadStudioBytes() {
  // Use the native streaming decoder. Fetching smaller chunks in parallel
  // permits HTTP caching and avoids an uncompressed string copy of the model.
  const parts = await Promise.all(
    study.parts.map(async (key) => {
      const response = await fetch(url(key));
      if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + key);
      return response.blob();
    })
  );
  const data = await new Response(
    new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))
  ).arrayBuffer();
  if (data.byteLength !== study.decodedBytes) throw new Error('Incomplete studio data');
  return data;
}
