import './build.mjs';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const page=await readFile(new URL('./dist/index.html',import.meta.url),'utf8');
const code=page.split('<script>')[1].split('</script>')[0].replace('\nboot();',"\ntier='full';route='all';draw(0);");
const stub=()=>({children:[],style:{setProperty(){}},classList:{add(){},remove(){}},
  showModal(){this.open=true},close(){this.open=false},after(){},focus(){},replaceChildren(){}});
const elements=new Map(Array.from(page.matchAll(/ id="([^"]+)"/g),m=>[m[1],stub()]));
const el=id=>{assert.ok(elements.has(id),id);return elements.get(id)};
let advance;
const {db,points,weights,grade,ranking,pick,draw,levelFor,questions,compatibility}=runInNewContext(code+
 ';({db,points,weights,grade,ranking,pick,draw,levelFor,questions,compatibility})',{
 document:{getElementById:el,documentElement:stub()},
 window:{scrollTo(){},matchMedia:()=>({matches:true,addEventListener(){}})},
 setTimeout(fn){advance=fn;return 1},clearTimeout(){advance=null}
});
test('Tap to finish, edit an answer, reset',()=>{
 assert.equal(questions.length,9);
 for(let i=0;i<9;i++){
   assert.equal(el('question').textContent,questions[i][0]);
   assert.equal(points[i].length,questions[i][2].length);
   pick(3);advance();
 }
 assert.equal(el('results').hidden,false);
 assert.equal(el('sec').textContent,'84.5%');
 assert.ok(el('interpretation').textContent.length>10);
 for(const rows of db){
   const best=ranking(rows,84.5)[0];
   assert.ok(el('matches').innerHTML.includes('<h3>'+best.name+'</h3>'));
   assert.ok(rows.every(x=>!('vector' in x)&&Number.isFinite(x.score)));
 }
 draw(0);pick(0);advance();
 assert.equal(el('sec').textContent,'70.9%');
 el('again').onclick();el('action').onclick();
 assert.equal(el('results').hidden,true);
 assert.equal(el('question').textContent,questions[0][0]);
});
test('Single-axis thresholds and similarity',()=>{
 assert.equal(levelFor(42.5).key,'religiao.right.inclinado');
 assert.equal(levelFor(42.6).key,'religiao.balanced');
 assert.equal(levelFor(57.5).key,'religiao.left.inclinado');
 assert.equal(levelFor(72.5).key,'religiao.left.forte');
 assert.equal(levelFor(12.5).key,'religiao.right.muito_forte');
 assert.equal(compatibility(50,50),100);
 assert.equal(compatibility(70,80),compatibility(30,20));
 assert.ok(compatibility(70,80)>compatibility(70,20));
 assert.equal(weights.reduce((a,b)=>a+b),100);
 assert.throws(()=>grade([0]));
});
test('Every valid combination is scored',()=>{
 let n=0,min=Infinity,max=-Infinity;
 function visit(a){
  if(a.length===9){
   const {score}=grade(a);
   min=Math.min(min,score);max=Math.max(max,score);n++;return;
  }
  for(const k of points[a.length].keys())visit(a.concat(k));
 }
 visit([]);
 assert.equal(n,409600);assert.equal(min,0.4);assert.equal(max,89.3);
});

test('Local portraits, flag assets and original report bundle',async()=>{
 const {stat}=await import('node:fs/promises');
 const file=path=>new URL('./dist'+path,import.meta.url);
 const modulePath=page.match(/<script type="module" src="([^"]+)"/)[1];
 assert.ok((await stat(file(modulePath))).size>0);
 assert.ok(db[0].some(x=>x.historical)&&db[0].some(x=>!x.historical));
 for(const row of db.flat()){
   const path=row.imagePath||row.flagPath;
   assert.ok(path && (await stat(file(path))).size>0,row.id);
   assert.ok(row.description,row.id);
 }
});
test('Home lock, axis return, shared questions and continuous finish',()=>{
 const nodes=new Map();
 const get=id=>{
   if(!nodes.has(id)) nodes.set(id,{...stub(),querySelectorAll:()=>[]});
   return nodes.get(id);
 };
 const cards=['short','standard','full'].map(tier=>({dataset:{tier}}));
 let tick;
 const ctx={
   document:{getElementById:get,documentElement:stub(),addEventListener(){},
     querySelector:()=>({outerHTML:'<svg/>'}),querySelectorAll:()=>cards},
   window:{scrollTo(){},matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener(){}},
   setTimeout(f){tick=f;return 1},clearTimeout(){tick=null}
 };
 const api=runInNewContext(page.split('<script>')[1].split('</script>')[0]+
   ';({pick,questions,home,grade,tiers,completed,answers,ids})',ctx);
 get('guest').onclick();
 get('check').onclick();
 assert.match(get('guide').innerHTML,/去答题/);
 cards[0].onclick();
 assert.equal(get('lobby').innerHTML.split('🔒 开发中').length-1,11);
 get('single').onclick();
 const play=sequence=>sequence.forEach(i=>{
   assert.equal(get('question').textContent,api.questions[i][0]);
   api.pick(3); tick();
 });
 play([0,3,6]);
 assert.equal(get('lobby').hidden,false);
 assert.equal(api.completed('standard'),3);
 assert.equal(api.grade(api.answers).score,85);
 get('back').onclick();
 get('check').onclick();
 assert.equal(get('results').hidden,false);
 assert.equal(get('matrix').innerHTML.split('<tr>').length,4);
 api.home();cards[1].onclick();get('all').onclick();
 play([2,4,7]);
 assert.equal(get('results').hidden,false);
 assert.equal(api.completed('full'),6);
 api.home();cards[2].onclick();get('all').onclick();
 play([1,5,8]);
 assert.equal(api.grade(api.answers).score,84.5);
 assert.equal(api.grade(api.answers,api.tiers.short.ids).score,85);
 for(const delta of Object.values(api.grade(api.answers).secondary)) assert.ok(Math.abs(delta)<=1);
});

import {localDB} from './storage.test.mjs';
import worker from './worker.mjs';
test('Two sessions resume at displayed question and reject stale edits',async()=>{
 const DB=localDB();
 const js=page.split('<script>')[1].split('</script>')[0];
async function start(){
 const nodes={};let cookie='',tick;
 const get=id=>nodes[id]??={children:[],style:{setProperty(){}},querySelectorAll:()=>[],classList:{add(){},remove(){}},replaceChildren(){},after(){},focus(){}};
 const origin='https://beta.example';
 const api=runInNewContext(js+';({pick,get answers(){return answers},flush,completed,axesPage,getRev:()=>revision})',{
  window:{scrollTo(){},matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener(){}},
  document:{getElementById:get,documentElement:get('html'),addEventListener(){},querySelector:()=>({outerHTML:'<svg/>'}),querySelectorAll:()=>[]},
  AbortSignal,clearTimeout(){},setTimeout(f,t){if(t===230)tick=f;return 1},
  fetch:async(path,opts)=>{
    const resp=await worker.fetch(new Request(origin+path,{...opts,headers:{...opts.headers,origin,cookie}}),{DB});
    if(resp.headers.has('Set-Cookie'))cookie=resp.headers.get('Set-Cookie').split(';')[0];
    return resp
  }
 });
 get('nickname').value='云端存档测试';
 await get('enter').onsubmit({preventDefault(){},currentTarget:get('enter')});
 api.axesPage();get('single').onclick();
 return {api,get,answer(n){api.pick(n);tick()}};
}
const a=await start();
a.answer(2);a.answer(3);await a.api.flush();
assert.equal(a.api.getRev(),1);
const b=await start();
assert.equal(b.api.completed('standard'),2);
assert.equal(b.get('question').textContent,'基督徒能否担任公职？');
b.answer(2);await b.api.flush();
a.answer(1);await a.api.flush();
assert.match(a.get('sync').textContent,/重新登录/);
const c=await start();assert.equal(c.api.answers[3],2);
});
