const tiers={
 short:{name:'简略版',ids:[0,3,6],detail:'三个时期，各选一道核心题'},
 standard:{name:'标准版',ids:[0,2,3,4,6,7],detail:'加入传教、结盟与文化习俗'},
 full:{name:'完整版',ids:[0,1,2,3,4,5,6,7,8],detail:'进一步权衡税收、主权与安全'}
};
let tier='standard',route='axis',user=null,revision=0,dirty=0,timer,pending,blocked=false;
const ids=()=>tiers[tier].ids;
const completed=t=>tiers[t].ids.filter(i=>answers[i]!==null).length;
const finished=t=>completed(t)===tiers[t].ids.length;
const count=()=>completed(tier);
const best=()=>Object.keys(tiers).reverse().find(finished);
const firstOpen=()=>ids().find(i=>answers[i]===null);
function nextOpen(){
 const list=ids(),pos=list.indexOf(index);
 return [...list.slice(pos+1),...list].find(i=>answers[i]===null);
}
async function request(action,data){
 const response=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(data),keepalive:true,signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw response.status;
 return response.json();
}
function snapshot(){
 return {user_id:user.id,tier,mode:route,revision,bank_version:'ib-v1',scoring_version:'1',
  question_id:'Q'+(((ids().includes(index)&&answers[index]===null?index:nextOpen())??ids()[0])+1),
  answers:Object.fromEntries(answers.flatMap((a,i)=>a===null?[]:[['Q'+(i+1),a]]))};
}
const cacheKey=()=> '12axes:pending:'+user.id;
function cache(){
 try{localStorage.setItem(cacheKey(),JSON.stringify(snapshot()));return true}catch{return false}
}
function syncLabel(message){
 $('sync').textContent=message;
 if($('saveNote'))$('saveNote').textContent=message;
}
function changed(force=false){
 if(!user)return;
 dirty++;
 const local=cache();
 if(blocked)return;
 syncLabel(local?'本机已暂存 · 待同步':'待同步 · 请勿关闭');
 clearTimeout(timer);
 if(force||dirty>=3)void flush();
 else timer=setTimeout(flush,15000);
}
async function flush(){
 if(pending)return pending;
 if(!user||!dirty||blocked)return;
 clearTimeout(timer);
 const sent=dirty, payload=snapshot();
 syncLabel('正在同步…');
 pending=request('save',payload).then(r=>{
   revision=r.revision;
   dirty-=sent;
   if(dirty)cache();
   else{try{localStorage.removeItem(cacheKey())}catch{} syncLabel('已同步至云端')}
 }).catch(err=>{
   blocked=err===409||err===401;
   syncLabel(blocked?'存档已更新或登录失效，请重新登录':'同步失败 · 将自动重试');
   if(!blocked)timer=setTimeout(flush,15000);
 }).finally(()=>{pending=null});
 await pending;
 if(dirty&&!blocked&&revision!==payload.revision)await flush();
}
function showLobby(html){
 cancelAdvance();
 $('quizShell').hidden=$('report').hidden=$('results').hidden=$('dock').hidden=true;
 $('lobby').hidden=false;
 $('lobby').innerHTML='<div class="mast"><div class="brand">'+document.querySelector('.brand svg').outerHTML+
 '12Axes</div>'+(user||guest?'<span>'+esc(user?.nickname||'访客')+'　<button id="logout">退出</button></span>':'<span>伊比利亚半岛　/　内测版</span>')+'</div>'+html+
 '<small id="saveNote" role="status"></small>';
 if($('logout'))$('logout').onclick=logout;
 syncLabel(user?$('sync').textContent:guest?'访客模式 · 退出或刷新后不保留答案':'');
 window.scrollTo(0,0);
}
let guest=false;
function login(){
 showLobby(`<div class="cover"><div class="art" aria-hidden="true">${landscape(0)}</div>
 <form id="enter"><div class="tag">12 AXES　/　01</div><h1>宗教与政治</h1>
 <p>从科尔多瓦到格拉纳达，走进三个历史时期，做出你的选择。</p>
 <label for="nickname">你的昵称</label><input id="nickname" required maxlength="32" placeholder="输入化名，创建或继续存档" autocomplete="off">
 <label><input type="checkbox" required> 同意云端保存昵称、答题进度和可能反映政治观点的答案。</label>
 <small class="warn">内测仅凭昵称访问。知道这个昵称的人可查看或修改答案，请使用独特化名。</small>
 <button class="solid" type="submit">进入测试 →</button>
 <button class="plain" id="guest" type="button">不保存，直接体验</button>
 <small id="warning" role="alert"></small></form></div>`);
 $('guest').onclick=()=>{guest=true;home()};
 $('enter').onsubmit=async e=>{
   e.preventDefault();
   const form=e.currentTarget;
   form.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
    const r=await request('login',{name:$('nickname').value,consent:true});
    if(!r.id||r.progress&&r.progress.bank_version!=='ib-v1')throw Error();
    user={id:r.id,nickname:r.nickname};
    let p=r.progress;
    revision=p?.revision||0;
    let local;
    try{local=JSON.parse(localStorage.getItem(cacheKey()))}catch{}
    const restore=local?.revision===revision&&local.user_id===user.id&&local.bank_version==='ib-v1';
    if(restore)p=local;
    if(p){
     tier=p.tier;route=p.mode;index=Number(p.question_id.slice(1))-1;
     answers=questions.map((q,i)=>p.answers['Q'+(i+1)]??null);
    }
    syncLabel('已连接云端');
    home();
    if(restore)changed(true);
    else if(local)syncLabel('云端已有更新，已加载云端版本。');
   }catch(err){
    $('warning').textContent=err===400?'请检查昵称的长度与字符。':'暂时无法读取云存档，请重试或以访客体验。';
    form.querySelectorAll('button').forEach(b=>b.disabled=false);
   }
 };
}
async function logout(){
 await flush();
 if(dirty&&!confirm('还有答案未同步，退出后可能丢失。确定退出？'))return;
 if(user)try{await request('logout',{})}catch{syncLabel('退出失败，请联网重试');return}
 location.replace(location.pathname);
}
function meter(t){
 const n=completed(t),total=tiers[t].ids.length;
 return `<progress value="${n}" max="${total}" aria-label="已答 ${n} / ${total}"></progress><small>${n} / ${total} 题　·　${Math.round(n/total*100)}%</small>`;
}
function home(){
 void flush();
 showLobby(`<div class="tag">01　/　测试版本</div><h1>选择答题量</h1><p>当前开放宗教与政治。三个版本共享答案，切换后只需补答。</p>
 <div class="grid">${Object.entries(tiers).map(([k,t])=>`<button data-tier="${k}" class="card ${k===tier?'selected':''}">
 <div class="lineup"><b>${t.name}</b><span>${t.ids.length} 题</span></div><small>${t.detail}</small>${meter(k)}
 <strong>${finished(k)?'已完成':completed(k)?'继续答题':'选择维度'} →</strong></button>`).join('')}</div>
 <div class="lineup"><button id="check" class="plain">${best()?'查看结果 · '+tiers[best()].name:'🔒 查看结果'}</button>
 <span id="guide" role="status"></span></div>`);
 document.querySelectorAll('[data-tier]').forEach(b=>b.onclick=()=>{tier=b.dataset.tier;axesPage()});
 $('check').onclick=()=>{
  if(best()){tier=best();result();return}
  $('guide').innerHTML=(answers.some(a=>a!==null)?'完成任一版本即可查看。':'你还没答过题。')+' <button class="solid" id="go">去答题</button>';
  $('go').onclick=axesPage;
 };
}
function axesPage(){
 void flush();
 const done=finished(tier);
 showLobby(`<button class="plain" id="back">← 选择答题量</button>
 <h1>${tiers[tier].name} · 选择维度</h1>
 <div class="lineup"><span>已开放 1 / 12 个维度　·　已答 ${count()} / ${ids().length} 题</span>
 <button id="all" class="solid">${done?'查看结果':'一次答完剩余 '+(ids().length-count())+' 题 →'}</button></div>
 <div class="grid axes"><button class="card selected" id="single"><b>宗教与政治</b>${meter(tier)}
 <strong>${done?'已完成 · 查看结果':count()?'继续答题':'开始答题'} →</strong></button>
 ${axes.filter(a=>a.id!=='religiao').map(a=>`<button class="card" disabled><b>${esc(a.label)}</b><small>${esc(a.leftPole)} / ${esc(a.rightPole)}</small><small>🔒 开发中</small></button>`).join('')}</div>`);
 $('back').onclick=home;
 function start(which){
   route=which;
   if(done)return result();
   draw(ids().includes(index)&&answers[index]===null?index:firstOpen());
 }
 $('all').onclick=()=>start('all');
 $('single').onclick=()=>start('axis');
}
function boot(){
 $('leave').onclick=axesPage;
 $('fallbackHome').onclick=home;
 window.addEventListener('online',flush);
 window.addEventListener('pagehide',()=>void flush());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()});
 login();
}
