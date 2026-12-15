// Compose two runs of tools/views.mjs into a portable local comparison.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const [, , previous = 'before', current = 'final'] = process.argv;
for (const tag of [previous, current]) assert.match(tag, /^[a-z0-9-]+$/);
const items = {
  osd: '飞行仪表',
  village: '松溪村',
  shore: '镜湖',
  summit: '天文台',
  woods: '露台林地',
  drive: '别墅入口',
  pal: '4:3 导航',
  lane: '村口',
  road: '山路',
  landing: '湖岸',
  desk: '藏书室'
};
const shots = [];
for (const [id, name] of Object.entries(items)) {
  const get = async (dir) =>
    'data:image/jpeg;base64,' +
    (await readFile('artifacts/' + dir + '/' + id + '.jpg')).toString('base64');
  const before = await get(previous).catch((e) => {
    if (e.code !== 'ENOENT') throw e;
    return null;
  });
  shots.push({ name, before, after: await get(current) });
}
const doc = `<!doctype html>
<html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>松岭山居 · 画面对照</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#f4efde;background:#0e1514;font:14px system-ui,'Microsoft YaHei',sans-serif}
main{width:min(1440px,96vw,calc((100dvh - 207px)*1.7778));min-width:min(94vw,680px);margin:auto;padding:20px 0}
header,footer,nav{display:flex;align-items:center;gap:9px}header,footer{justify-content:space-between}
h1{margin:0;font:500 24px serif;letter-spacing:.14em}small,footer{color:#b1c4bd}
nav{overflow:auto;padding:16px 0}button{border:1px solid #38514d;color:inherit;background:#182523;border-radius:6px;padding:8px 12px;white-space:nowrap;cursor:pointer}
button[aria-pressed=true]{color:#12241d;background:#e8dfc3}
figure{margin:0;position:relative;aspect-ratio:16/9;isolation:isolate;overflow:hidden;border-radius:5px}
img,input{position:absolute;inset:0;width:100%;height:100%;margin:0}input{opacity:0;cursor:ew-resize;touch-action:none;z-index:3}
#old{clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
i{position:absolute;height:100%;width:2px;left:var(--pos);background:#fffde4;box-shadow:0 0 5px #0009}
i:after{position:absolute;content:'‹  ›';left:1px;top:50%;transform:translate(-50%,-50%);border-radius:50%;background:#f3eedb;color:#222;display:grid;place-items:center;width:38px;height:38px;font:24px system-ui}
figure:focus-within{outline:2px solid #87b7aa}
footer{margin-top:12px;font-size:13px;flex-wrap:wrap}
[hidden]{display:none}
</style><main>
<header><h1>松岭山居</h1><small>游戏实拍\u3000/\u30001440 × 810</small></header>
<nav aria-label="选择机位"></nav>
<figure style="--pos:50%"><img id="new" alt="新版画面"><img id="old" alt="旧版画面"><i></i><input aria-label="显示旧版的比例" type="range" min="0" max="100" value="50"></figure>
<footer><span id="hint"></span><span>← →\u3000切换机位</span></footer>
</main>
<script>
const data=${JSON.stringify(shots)};
const el=k=>document.querySelector(k);
const slider=el('input');
let selected=0;
function divide(){el('figure').style.setProperty('--pos',slider.value+'%')}
slider.oninput=divide;
function show(index){
 const item=data[selected=index];
 el('#new').src=item.after;
 if(item.before)el('#old').src=item.before;
 slider.hidden=el('#old').hidden=el('i').hidden=!item.before;
 slider.value=50;divide();
 el('#hint').textContent=item.before?'左侧为改造前，右侧为新版。拖动中线比较同一机位。':'新增机位\u3000·\u3000'+item.name;
 for(const [j,b] of [...el('nav').children].entries())b.setAttribute('aria-pressed',j===index);
 el('nav').children[index].scrollIntoView({block:'nearest',inline:'nearest'})
}
data.forEach((item,j)=>{const b=document.createElement('button');b.textContent=item.name;b.onclick=()=>show(j);el('nav').append(b)});
addEventListener('keydown',e=>{if(e.target===slider)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight')show((selected+(e.key==='ArrowLeft'?-1:1)+data.length)%data.length)});
show(0)
</script></html>`;
await writeFile('artifacts/compare.html', doc);
