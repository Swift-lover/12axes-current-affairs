// Private beta. A nickname is a shared lookup key, not proof of identity.
const cookie = '__Host-axes';
const ttl = 7 * 86400;
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest(
  'SHA-256', new TextEncoder().encode(value)
)), n=>n.toString(16).padStart(2,'0')).join('');
function reply(data,status=200,token) {
  const headers={'Cache-Control':'private, no-store'};
  if(token!==undefined) headers['Set-Cookie']=cookie+'='+token+
    '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+(token?ttl:0);
  return Response.json(data,{status,headers});
}
const limits=[5,4,5,4,4,4,4,4,4];
function valid(p) {
  return ['short','standard','full'].includes(p.tier) && ['axis','all'].includes(p.mode)
    && Number.isSafeInteger(p.revision) && p.revision>=0
    && /^Q[1-9]$/.test(p.question_id) && p.bank_version==='ib-v1' && p.scoring_version==='1'
    && p.answers && p.answers.constructor===Object
    && Object.entries(p.answers).every(([key,v])=>/^Q[1-9]$/.test(key)
      && Number.isInteger(v) && v>=0 && v<limits[Number(key[1])-1]);
}
async function api(req,db,path) {
  if(req.method!=='POST'||req.headers.get('Origin')!==new URL(req.url).origin
    ||req.headers.get('Content-Type')!=='application/json')return reply({},403);
  const bytes=await req.text();
  if(bytes.length>4096)return reply({},413);
  let p;
  try { p=JSON.parse(bytes); if(!p||typeof p!=='object') throw Error(); }
  catch{return reply({},400)}
  const token=(req.headers.get('Cookie')||'').match(/(?:^|; *)__Host-axes=([^;]+)/)?.[1];
  const hash=token?await digest(token):'';
  if(path==='/api/login'){
    const name=typeof p.name==='string'?p.name.normalize('NFKC').trim():'';
    if(!name||name.length>32||/[\p{Cc}\p{Cf}]/u.test(name)||p.consent!==true)return reply({},400);
    const key=name.toLowerCase(), fresh=crypto.randomUUID();
    const [,user]=await db.batch([
      db.prepare('INSERT OR IGNORE INTO users (id,nickname,nickname_key) VALUES (?,?,?)').bind(crypto.randomUUID(),name,key),
      db.prepare('SELECT id,nickname FROM users WHERE nickname_key=? AND pin_hash IS NULL').bind(key)
    ]);
    const {id,nickname}=user.results[0];
    const [,,progress]=await db.batch([
      db.prepare('DELETE FROM sessions WHERE token_hash=? OR (user_id=? AND expires_at<=unixepoch())').bind(hash,id),
      db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,?,unixepoch()+?)').bind(await digest(fresh),id,ttl),
      db.prepare('SELECT * FROM progress WHERE user_id=?').bind(id)
    ]);
    const row=progress.results[0];
    return reply({nickname,id,progress:row?{...row,answers:JSON.parse(row.answers_json),answers_json:undefined}:null},200,fresh);
  }
  if(path==='/api/logout'){
    await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash).run();
    return reply({},200,'');
  }
  if(path!=='/api/save'||!valid(p))return reply({},400);
  const session=await db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>unixepoch()').bind(hash).first();
  if(!session||session.user_id!==p.user_id)return reply({},401);
  // Compare-and-swap prevents a stale tab from overwriting newer answers.
  const values=[p.tier,p.mode,p.question_id,JSON.stringify(p.answers),p.user_id];
  const saved=p.revision===0?
    await db.prepare(`INSERT OR IGNORE INTO progress
      (tier,mode,question_id,answers_json,user_id,revision,bank_version,scoring_version,axis_id)
      VALUES (?,?,?,?,?,1,'ib-v1','1','religiao') RETURNING revision`).bind(...values).first():
    await db.prepare(`UPDATE progress SET tier=?,mode=?,question_id=?,answers_json=?,
      revision=revision+1,updated_at=unixepoch() WHERE user_id=? AND revision=?
      AND bank_version='ib-v1' AND scoring_version='1' RETURNING revision`).bind(...values,p.revision).first();
  return saved?reply(saved):reply({},409);
}
export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname;
    if(!path.startsWith('/api/'))return env.ASSETS.fetch(req);
    try{return await api(req,env.DB,path)}
    catch{return reply({},503)}
  }
};
