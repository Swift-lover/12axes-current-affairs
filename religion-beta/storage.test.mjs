import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

export function localDB(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 return {
   prepare(q){
     const stmt=sql.prepare(q);
     return {bind:(...args)=>({
       run:()=>stmt.run(...args),first:()=>stmt.get(...args),all:()=>stmt.all(...args)
     })};
   },
   batch:statements=>statements.map(x=>({results:x.all()}))
 };
}
test('consent, shared answers, conflicts, session isolation and logout',async()=>{
 const DB=localDB(), origin='https://quiz.example';
 const call=(op,p,cookie='',source=origin)=>worker.fetch(new Request(origin+'/api/'+op,{
   method:'POST',headers:{Origin:source,'Content-Type':'application/json',Cookie:cookie},
   body:JSON.stringify(p)
 }),{DB});
 const login={name:'测试',consent:true};
 assert.equal((await call('login',{name:'X'})).status,400);
 assert.equal((await call('login',login,'','https://other.example')).status,403);
 const a=await call('login',login), cookie=a.headers.get('Set-Cookie').split(';')[0];
 const {id}=await a.json();
 const p={user_id:id,tier:'short',mode:'axis',bank_version:'ib-v1',scoring_version:'1',revision:0,answers:{Q1:4},question_id:'Q4'};
 assert.equal((await call('save',p)).status,401);
 assert.equal((await call('save',{...p,answers:{Q4:4}},cookie)).status,400);
 assert.deepEqual(await (await call('save',p,cookie)).json(),{revision:1});
 assert.equal((await call('save',p,cookie)).status,409);
 const b=await call('login',login);
 assert.deepEqual((await b.json()).progress.answers,p.answers);
 assert.equal((await call('save',{...p,revision:1,tier:'full',mode:'all'},cookie)).status,200);
 assert.equal((await call('save',{...p,revision:1},cookie)).status,409);
 assert.equal((await call('save',{...p,user_id:'another'},cookie)).status,401);
 await call('logout',{},cookie);
 assert.equal((await call('save',p,cookie)).status,401);
});
