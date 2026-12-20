import './build.mjs';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const page=await readFile(new URL('./dist/index.html',import.meta.url),'utf8');
const code=page.split('<script>')[1].split('</script>')[0];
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
