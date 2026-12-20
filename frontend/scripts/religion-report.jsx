import {useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Logo} from '../src/components/editorial/primitives';
import {AxesSection} from '../src/components/results/AxesSection';
import {PersonalitiesSection} from '../src/components/results/PersonalitiesSection';
import {CountriesSection} from '../src/components/results/CountriesSection';
import tokens from '../src/styles/tokens.css?inline';
import editorial from '../src/styles/editorial.css?inline';
import overrides from './religion-report.css?inline';
import '@fontsource/sora/latin-700.css';
import '@fontsource/sora/latin-800.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';

const oneDecimal=n=>Math.round(n*10)/10;
const host=document.getElementById('report');
const shell=document.getElementById('quizShell');
const shadow=host.attachShadow({mode:'open'});
const style=document.createElement('style');
style.textContent=tokens.replaceAll(':root',':host')+editorial+overrides;
const container=document.createElement('div');
shadow.append(style,container);
const root=createRoot(container);

function Ranking({rows,label}){
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const ties=rows.filter(x=>x.match===rows[0].match).length;
  return <details className="e-more" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>查看全部 {rows.length} {label}{ties>1?' · '+ties+' 项并列第一':''}</summary>
    {open && <div className="ranking">
      <input type="search" placeholder="搜索名称" aria-label={'搜索'+label} value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="rows">
        {rows.filter(x=>x.name.includes(query.trim())).map(x=>
          <details key={x.id}>
            <summary><img loading="lazy" src={x.imagePath||x.flagPath} alt="" className={x.imagePath?'face':'flag'}/>
              <span>{x.name}</span><b>{x.match}%</b></summary>
            <p>{x.role||x.category} · 宗教轴 {x.score} 分</p><p>{x.description}</p>
          </details>)}
        {!rows.some(x=>x.name.includes(query.trim())) && <p>没有找到对应名称</p>}
      </div>
    </div>}
  </details>;
}
function Report({size,home,score,axis,level,analysis,groups:[countries,people],review,reset,how,download}){
  const title=useRef(null), rules=useRef(null);
  useLayoutEffect(()=>{
    // Reuse the question-by-question breakdown, including the selected cells.
    const copy=how.cloneNode(true);
    copy.querySelector('#export').onclick=download;
    rules.current.replaceChildren(copy);
    shell.hidden=true;
    host.hidden=false;
    title.current.focus({preventScroll:true});
    window.scrollTo(0,0);
  },[how,download]);
  const value={...axis,axisId:axis.id,leftPercent:score,rightPercent:oneDecimal(100-score),
    dominantPole:score>=50?axis.leftPole:axis.rightPole,intensity:'均衡'};
  const common={axes:[axis],results:new Map([[axis.id,value]])};
  const go=id=>shadow.getElementById(id).scrollIntoView({block:'start'});
  return <main className="ed e-res" id="resultados">
    <div className="e-wrap e-res-grid">
      <div className="e-res-main">
        <header className="e-res-head">
          <Logo/><button className="e-btn e-btn-ghost" onClick={home}>返回版本选择</button><h1 tabIndex={-1} ref={title}>你的宗教与政治<span>画像</span></h1>
          <p className="e-lead">仅根据 {size} 道题的宗教轴得分匹配，不代表完整政治立场或个人信仰。</p>
        </header>
        <article className="e-panel e-top">
          <div className="e-top-head"><div><span className="e-tag e-tag-solid">世俗 {score}%　宗教 {oneDecimal(100-score)}%</span>
            <h2>{level.title}</h2></div></div>
          <div className="e-top-body">{analysis[level.key]}
            {level.prefix && <details className="e-about"><summary>支持与批评</summary>
              <p>{analysis[level.prefix+'.pros']}</p><p>{analysis[level.prefix+'.cons']}</p></details>}
          </div>
        </article>
        <PersonalitiesSection {...common} dimensions={[]} top={people[0]} distant={people.slice(-3).reverse()}
          footer={<Ranking rows={people} label="位人物"/>}/>
        <CountriesSection {...common} title="最接近你的国家与地区" dimensions={[]} current={countries.find(x=>!x.historical)}
          historical={countries.find(x=>x.historical)} distant={countries.slice(-3).reverse()}
          footer={<Ranking rows={countries} label="个国家与地区"/>}/>
        <AxesSection title="宗教与政治" formatPercent={oneDecimal} {...common} onEditAnswers={review}/>
        <div className="e-panel" ref={rules}/>
        <div className="e-actions"><button className="e-btn e-btn-primary" onClick={review}>回看与修改</button>
          <button className="e-btn e-btn-ghost" onClick={reset}>重新作答</button></div>
      </div>
      <aside className="e-side"><nav className="e-panel e-toc" aria-label="结果导航">
        {['人物匹配','国家与地区','宗教轴'].map((name,i)=>
          <button key={name} onClick={()=>go(['personalidades','paises','eixos-resultado'][i])}>0{i+1}　{name}</button>)}
        <button onClick={review}>回看与修改</button>
      </nav></aside>
    </div>
  </main>;
}
let revision=0;
window.showReport=props=>root.render(<Report key={++revision} {...props}/>);
window.reportReady();
