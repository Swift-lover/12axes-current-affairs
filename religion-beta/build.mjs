// Special beta build: serve the nine questions at /, bypassing the full quiz.
import { readFile, cp, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildReport } from '../frontend/scripts/build-religion.mjs';
const local = file => new URL(file,import.meta.url);
const read = file => readFile(local(file),'utf8');
const data = async file => JSON.parse(await read('../backend/src/main/resources/data/'+file));
async function profiles(type, vectorFile, key) {
  const names = new Map((await data('i18n/zh/'+type+'.json')).map(x=>[x.id,x]));
  const originals = new Map((await data(type+'.json')).map(x=>[x.id,x]));
  const ids = new Set();
  const rows = (await data(vectorFile+'.json')).map(x=>{
    const id=x[key], score=x.vector?.religiao, zh=names.get(id), name=zh?.name, original=originals.get(id);
    if(!id || ids.has(id) || !name || !Number.isFinite(score) || score<0 || score>100)
      throw Error('Invalid or untranslated profile: '+id);
    ids.add(id);
    const info={id,name,score,description:zh.description};
    if(type==='personalities') {
      const {imagePath,lifespan,category}=original;
      return {...info,personalityId:id,imagePath,lifespan,category,role:zh.role};
    }
    const {flagPath,historical,period}=original;
    return {...info,countryId:id,flagPath,historical,period,category:zh.category};
  });
  if(!rows.length) throw Error('Empty catalog: '+type);
  return rows;
}
const db=await Promise.all([
  profiles('countries','countries-profiles','countryId'),
  profiles('personalities','personality-profiles','personalityId')
]);
const texts=await data('i18n/zh/axis-analysis.json');
const analysis=Object.fromEntries(Object.entries(texts).filter(([k])=>k.startsWith('religiao.')));
const levels=['balanced',...['left','right'].flatMap(side=>['inclinado','forte','muito_forte','pros','cons'].map(tag=>side+'.'+tag))];
for(const level of levels) if(!analysis['religiao.'+level]) throw Error('Missing translation: '+level);
const axis={...(await data('axes.json')).find(a=>a.id==='religiao'),
  ...(await data('i18n/zh/axes.json')).find(a=>a.id==='religiao')};
const assets=await buildReport(fileURLToPath(local('dist/')));
for (const dir of ['personalities/portraits','countries/flags']) {
  await cp(local('../frontend/public/'+dir),local('dist/'+dir),{recursive:true});
}
const lobby=await read('lobby.js'),css=await read('lobby.css');
const axes=await data('i18n/zh/axes.json');
const source=(await read('quiz.html')).replace('/* LOBBY_JS */',()=>lobby).replace('/* LOBBY_CSS */',()=>css).replace('<!-- REPORT -->',assets);
const html=source.replace('/* DATA */null',()=>JSON.stringify({db,analysis,axis,axes}).replaceAll('<','\\u003c'));
if(html===source) throw Error('Missing template slot');

await writeFile(local('dist/index.html'),html);
console.log('宗教单轴测试版 · 国家与地区 '+db[0].length+' · 人物 '+db[1].length);
