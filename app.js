/* 日常英語片語 500
   依常用英文 5000 字整理的日常對話片語 App（純 JavaScript，可離線）。
   段落：1 版本與工具 2 學習紀錄 3 發音與跟讀 4 今日 5 學習卡片 6 片語清單 7 測驗 8 進度與設定 9 啟動 */
'use strict';
/* ---------- 1 版本與工具 ---------- */
const APP_VERSION='1.1.0';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>dstr(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return dstr(d)};
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2200)}
/* 資料：PH 每筆 [id, 情境, 級別, 片語, 中文, 例句, 例句中文, 5000 字以外的字] */
const P=window.PH.map(r=>({id:r[0],c:r[1],lv:r[2],p:r[3],zh:r[4],ex:r[5],exz:r[6],o:r[7]}));
const BYID=Object.fromEntries(P.map(x=>[x.id,x]));
const LV=window.LEVELS,CAT=Object.fromEntries(window.CATS.map(c=>[c.id,c]));
const lvTag=n=>`<span class="lv lv${n}">${LV[n-1].zh}</span>`;
/* ---------- 2 學習紀錄（只存在這支手機的瀏覽器） ---------- */
const KEY='phrases500v1';
const IV=[0,1,2,4,7,15,30,60,120];  /* 級數 0–8 的複習間隔（天） */
const KNOWN_STAGE=5;                /* 級數 5 以上＝已會 */
let store=load();
function blank(){return{v:1,s:{},fav:[],days:{},quiz:[],set:{lv:1,newN:10,rate:0.9,fs:17,theme:'auto'}}}
function load(){try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&o.v===1){const b=blank();o.set=Object.assign(b.set,o.set||{});return Object.assign(b,o)}}catch(e){}return blank()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){toast('⚠️ 無法儲存學習紀錄')}}
const rec=id=>store.s[id];
function status(id){const r=rec(id);if(!r)return'new';return r.st>=KNOWN_STAGE?'known':'learn'}
const isDue=id=>{const r=rec(id);return!!r&&r.due<=today()};
function grade(id,ok){
  const r=store.s[id]||(store.s[id]={st:0,due:today(),n:0,ok:0,ng:0});
  r.n++;if(ok){r.ok++;r.st=Math.min(8,r.st+1)}else{r.ng++;r.st=0}
  r.due=addDays(today(),IV[r.st]);
  store.days[today()]=(store.days[today()]||0)+1;save();
}
function markKnown(id,on){if(on){store.s[id]=Object.assign(rec(id)||{n:0,ok:0,ng:0},{st:KNOWN_STAGE+1,due:addDays(today(),IV[KNOWN_STAGE+1])})}else delete store.s[id];save()}
function toggleFav(id){const i=store.fav.indexOf(id);i<0?store.fav.push(id):store.fav.splice(i,1);save()}
function streak(){let n=0,d=today();if(!store.days[d])d=addDays(d,-1);while(store.days[d]){n++;d=addDays(d,-1)}return n}
/* ---------- 3 發音與跟讀 ---------- */
let voice=null;
function pickVoice(){const v=speechSynthesis.getVoices();voice=v.find(x=>/en[-_]US/i.test(x.lang)&&/natural|google|samantha|aria|jenny/i.test(x.name))||v.find(x=>/en[-_]US/i.test(x.lang))||v.find(x=>/^en/i.test(x.lang))||null}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function speak(text,slow){
  if(!('speechSynthesis' in window)){toast('這個瀏覽器不支援朗讀');return}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.replace(/…/g,''));
  u.lang='en-US';if(voice)u.voice=voice;u.rate=slow?0.65:store.set.rate;try{speechSynthesis.speak(u)}catch(e){}
}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const words=s=>s.toLowerCase().replace(/[’]/g,"'").match(/[a-z']+/g)||[];
function listen(target,box){
  if(!SR){box.innerHTML='這個瀏覽器不支援語音辨識（可用 Chrome 或 Safari）。';return}
  const r=new SR();r.lang='en-US';r.interimResults=false;r.maxAlternatives=3;
  box.textContent='🎤 請說：'+target;
  r.onresult=e=>{
    const alts=[...e.results[0]].map(a=>a.transcript);const heard=new Set(alts.flatMap(words));
    const tw=target.split(/\s+/);let hit=0;
    const html=tw.map(w=>{const k=words(w)[0];if(!k)return esc(w);const ok=heard.has(k);if(ok)hit++;return`<span class="${ok?'hit':'miss'}">${esc(w)}</span>`}).join(' ');
    const sc=Math.round(hit/Math.max(1,tw.filter(w=>words(w)[0]).length)*100);
    box.innerHTML=`${sc>=80?'👍':'💪'} ${sc} 分：${html}<br><small class="muted">聽到：${esc(alts[0])}</small>`;
  };
  r.onerror=e=>{box.textContent=e.error==='not-allowed'?'請允許使用麥克風。':'沒有聽清楚，請再試一次。'};
  try{r.start()}catch(e){box.textContent='請再按一次 🎤'}
}
/* 片語卡的字：每個字在 5000 字的排名 */
function wordChips(x,text){
  const seen=new Set();
  return words(text).map(t=>{
    const k=t.replace(/'s$/,'');if(seen.has(k))return'';seen.add(k);
    const w=window.WD[k]||window.WD[t];
    if(w)return`<span title="${esc(w[2])}"><b>${esc(w[1])}</b> #${w[0]}</span>`;
    const g=window.GLOSS[k];return g?`<span class="out" title="5000 字以外"><b>${esc(k)}</b> ${esc(g)}</span>`:'';
  }).join('');
}
/* ---------- 4 今日 ---------- */
function newQueue(lv){
  /* 未學的片語：先選定的級別，各情境輪流 */
  const pick=l=>{const by={};P.filter(x=>x.lv===l&&!rec(x.id)).forEach(x=>(by[x.c]=by[x.c]||[]).push(x));const lists=Object.values(by),out=[];let i=0;while(lists.some(a=>i<a.length)){lists.forEach(a=>{if(i<a.length)out.push(a[i])});i++}return out};
  let out=pick(lv);for(let l=lv+1;out.length<store.set.newN&&l<=5;l++)out=out.concat(pick(l));
  return out;
}
const dueList=()=>P.filter(x=>isDue(x.id)).sort((a,b)=>rec(a.id).due.localeCompare(rec(b.id).due)||a.lv-b.lv);
function lvStats(l){const a=P.filter(x=>!l||x.lv===l);return{all:a.length,learn:a.filter(x=>rec(x.id)).length,known:a.filter(x=>status(x.id)==='known').length}}
function renderToday(){
  const lv=store.set.lv,due=dueList(),nq=newQueue(lv).slice(0,store.set.newN),done=store.days[today()]||0;
  const tot=lvStats(0);
  /* 目標數量依字庫計算（入門＋基礎、＋實用、＋進階、＋熟練的累計數） */
  const cum=l=>P.filter(x=>x.lv<=l).length;
  const goal=[[cum(2),'入門＋基礎','能打招呼、點餐、問路，應付基本對話'],[cum(3),'＋實用','日常生活大部分情境都能開口'],[cum(4),'＋進階','說得自然，能聊天表達意見'],[cum(5),'＋熟練','聽得懂道地口語，對話更自在']];
  const next=goal.find(g=>tot.learn<g[0])||goal[3];
  $('#pg-today').innerHTML=`
  <div class="card"><h2>我的級別</h2><div class="chips" id="lvPick">${LV.map(l=>`<button class="chip ${l.n===lv?'on':''}" data-lv="${l.n}">${l.n}. ${l.zh}</button>`).join('')}</div>
   <p class="muted">${lvTag(lv)} ${LV[lv-1].d}（${lvStats(lv).all} 個）</p></div>
  <div class="card"><h2>今天的學習</h2>
   <div class="kpis"><div><b>${due.length}</b><span>待複習</span></div><div><b>${nq.length}</b><span>新片語</span></div><div><b>${done}</b><span>今天已練</span></div></div>
   <p></p><button class="btn pri big" id="goStudy" ${due.length+nq.length?'':'disabled'}>▶ 開始今天的學習</button>
   ${due.length+nq.length?'':'<p class="muted">🎉 今天的份都完成了！可以去「🎯 測驗」再練練。</p>'}
   ${nq.length===0&&lvStats(0).learn<P.length?'':''}
  </div>
  <div class="card"><h2>你的片語進度：${tot.learn} / ${P.length}</h2>
   <div class="bar"><i style="width:${tot.learn/P.length*100}%"></i></div>
   <p class="muted">下一個目標：學完 ${next[0]} 個（${next[1]}）→ ${next[2]}。</p>
   ${LV.map(l=>{const s=lvStats(l.n);return`<div class="lvrow">${lvTag(l.n)}<div class="bar"><i style="width:${s.learn/s.all*100}%"></i></div><span class="muted">${s.learn}/${s.all}</span></div>`}).join('')}
  </div>
  <div class="card"><h2>🔥 連續學習 ${streak()} 天</h2><p class="muted">每天 ${store.set.newN} 個新片語，約 ${Math.ceil(P.length/store.set.newN)} 天學完 ${P.length} 個；複習會依記憶情況自動排程（最長 120 天）。</p></div>`;
  $$('#lvPick .chip').forEach(b=>b.onclick=()=>{store.set.lv=+b.dataset.lv;save();renderToday()});
  $('#goStudy').onclick=()=>startStudy([...due.map(x=>x.id),...nq.map(x=>x.id)],nq.map(x=>x.id));
}
/* ---------- 5 學習卡片 ---------- */
let S=null;
function startStudy(ids,newIds){
  if(!ids.length)return;
  S={q:ids.slice(),nw:new Set(newIds||[]),again:{},done:0,ok:0,total:ids.length,flip:false};
  $('#study').hidden=false;document.body.style.overflow='hidden';drawCard();
}
function endStudy(){speechSynthesis&&speechSynthesis.cancel();$('#study').hidden=true;document.body.style.overflow='';S=null;render()}
function drawCard(){
  const el=$('#study');
  if(!S.q.length){el.innerHTML=`<div class="in"><div class="card" style="text-align:center"><h2>🎉 完成！</h2><p>這次練了 ${S.done} 張卡片，記住 ${S.ok} 個。</p><button class="btn pri big" id="stEnd">回到今日</button></div></div>`;$('#stEnd').onclick=endStudy;return}
  const x=BYID[S.q[0]],isNew=S.nw.has(x.id);
  el.innerHTML=`<div class="in">
   <div class="qhead"><button class="btn sm" id="stX">✕ 結束</button><span class="muted">剩 ${S.q.length} 張</span></div>
   <div class="fc" id="fc">
    <div>${lvTag(x.lv)} <span class="muted">${CAT[x.c].icon} ${CAT[x.c].zh}${isNew?'・🆕 新片語':'・🔁 複習'}</span></div>
    <div class="en">${esc(x.p)}</div>
    <div><button class="ib" data-a="say" aria-label="發音">🔊</button><button class="ib" data-a="slow" aria-label="慢速">🐢</button></div>
    ${S.flip?`<div class="zh">${esc(x.zh)}</div>
     <div class="ex" style="text-align:left">${esc(x.ex)} <button class="ib" data-a="ex" aria-label="念例句">💬</button><button class="ib" data-a="exs" aria-label="慢速例句">🐢</button><br><small>${esc(x.exz)}</small></div>
     <div class="wd">${wordChips(x,x.p)}</div>
     <div><button class="btn sm" data-a="mic">🎤 跟著說</button><div class="say" id="say"></div></div>`
     :`<div class="tap">先想想中文意思，再按「看答案」</div>`}
   </div>
   ${S.flip?`<div class="grid2"><button class="btn big" id="stNo">✗ 還不熟</button><button class="btn pri big" id="stOk">✓ 記住了</button></div>`
     :`<div style="margin-top:12px"><button class="btn pri big" id="stFlip">看答案</button></div>`}
  </div>`;
  $('#stX').onclick=endStudy;
  $$('#fc [data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a;
    if(a==='say')speak(x.p);else if(a==='slow')speak(x.p,1);else if(a==='ex')speak(x.ex);else if(a==='exs')speak(x.ex,1);else if(a==='mic')listen(x.ex,$('#say'))});
  if(!S.flip){$('#stFlip').onclick=()=>{S.flip=true;drawCard();speak(x.p)};if(isNew)speak(x.p)}
  else{
    $('#stOk').onclick=()=>answer(true);$('#stNo').onclick=()=>answer(false);
  }
}
function answer(ok){
  const id=S.q.shift();S.flip=false;S.done++;
  if(ok){S.ok++;grade(id,true)}
  else{grade(id,false);S.again[id]=(S.again[id]||0)+1;if(S.again[id]<=2)S.q.splice(Math.min(S.q.length,3),0,id)}
  drawCard();
}
/* ---------- 6 片語清單 ---------- */
const F={lv:0,c:'',st:'',q:'',shown:40};
function filtered(){
  const q=F.q.trim().toLowerCase();
  return P.filter(x=>(!F.lv||x.lv===F.lv)&&(!F.c||x.c===F.c)&&
   (!F.st||(F.st==='fav'?store.fav.includes(x.id):F.st==='due'?isDue(x.id):status(x.id)===F.st))&&
   (!q||x.p.toLowerCase().includes(q)||x.zh.includes(q)||x.ex.toLowerCase().includes(q)));
}
function renderList(){
  const pg=$('#pg-list');
  if(!pg.dataset.init){
    pg.dataset.init=1;
    pg.innerHTML=`<div class="card">
     <input type="search" id="fq" placeholder="搜尋英文或中文…" aria-label="搜尋">
     <div class="chips" id="flv"><button class="chip on" data-lv="0">全部</button>${LV.map(l=>`<button class="chip" data-lv="${l.n}">${l.zh}</button>`).join('')}</div>
     <div class="row"><select id="fc_" aria-label="情境"><option value="">全部情境</option>${window.CATS.map(c=>`<option value="${c.id}">${c.icon} ${c.zh}</option>`).join('')}</select>
     <select id="fst" aria-label="狀態"><option value="">全部狀態</option><option value="new">未學</option><option value="learn">學習中</option><option value="known">已會</option><option value="due">待複習</option><option value="fav">⭐ 收藏</option></select></div>
     <div class="row" style="margin-top:8px"><span class="muted" id="fcount"></span><button class="btn sm" id="fstudy" style="margin-left:auto">▶ 練習這些</button></div></div>
     <div id="phRows"></div>`;
    $('#fq').oninput=e=>{F.q=e.target.value;F.shown=40;drawRows()};
    $$('#flv .chip').forEach(b=>b.onclick=()=>{F.lv=+b.dataset.lv;F.shown=40;$$('#flv .chip').forEach(c=>c.classList.toggle('on',c===b));drawRows()});
    $('#fc_').onchange=e=>{F.c=e.target.value;F.shown=40;drawRows()};
    $('#fst').onchange=e=>{F.st=e.target.value;F.shown=40;drawRows()};
    $('#fstudy').onclick=()=>{const a=filtered();if(!a.length)return toast('這個範圍沒有片語');const ids=shuffle(a).slice(0,20).map(x=>x.id);startStudy(ids,ids.filter(i=>!rec(i)))};
    $('#phRows').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;const id=+b.closest('.ph').dataset.id,x=BYID[id],a=b.dataset.a;
      if(a==='say')speak(x.p);else if(a==='ex')speak(x.ex);else if(a==='slow')speak(x.ex,1);
      else if(a==='fav'){toggleFav(id);drawRows()}
      else if(a==='known'){markKnown(id,status(id)!=='known');drawRows();toast(status(id)==='known'?'✓ 標成已會':'已改回未學')}
      else if(a==='more'){F.shown+=40;drawRows()}};
  }
  drawRows();
}
function drawRows(){
  const a=filtered();$('#fcount').textContent=`共 ${a.length} 個`;
  const stTxt={new:'',learn:'學習中',known:'✓ 已會'};
  $('#phRows').innerHTML=a.length?a.slice(0,F.shown).map(x=>{const s=status(x.id);return`<div class="ph s-${s}" data-id="${x.id}">
   <div class="hd">${lvTag(x.lv)}<strong>${esc(x.p)}</strong><span class="acts"><button data-a="say" aria-label="發音">🔊</button><button data-a="fav" aria-label="收藏">${store.fav.includes(x.id)?'⭐':'☆'}</button><button data-a="known" aria-label="標記已會">${s==='known'?'✅':'○'}</button></span></div>
   <div class="zh">${esc(x.zh)} <small class="muted">${CAT[x.c].icon} ${CAT[x.c].zh}${stTxt[s]?'・'+stTxt[s]:''}${isDue(x.id)?'・待複習':''}</small></div>
   <div class="ex">${esc(x.ex)} <button class="ib" data-a="ex" aria-label="念例句">💬</button><button class="ib" data-a="slow" aria-label="慢速例句">🐢</button><br><small>${esc(x.exz)}</small></div>
   <div class="wd">${wordChips(x,x.p)}</div></div>`}).join('')+(a.length>F.shown?`<button class="btn big" data-a="more">顯示更多（還有 ${a.length-F.shown} 個）</button>`:'')
   :`<p class="empty">找不到符合的片語。</p>`;
  /* data-a="more" 不在 .ph 裡 */
  const m=$('#phRows > button[data-a="more"]');if(m)m.onclick=e=>{e.stopPropagation();F.shown+=40;drawRows()};
}
/* ---------- 7 測驗 ---------- */
const QT={en:'看英文選中文',zh:'看中文選英文',cloze:'例句填空',listen:'聽發音選片語'};
const IRRV={get:'got|gotten',take:'took|taken',run:'ran',come:'came',make:'made',go:'went|gone',give:'gave|given',break:'broke|broken',grow:'grew|grown',eat:'ate|eaten',find:'found',hang:'hung',stand:'stood',think:'thought',bring:'brought',catch:'caught',hold:'held',keep:'kept',leave:'left',put:'put',set:'set',cut:'cut',hit:'hit',see:'saw|seen',sleep:'slept',pay:'paid',tell:'told',say:'said',be:"am|is|are|was|were|been|'m|'re|'s",feel:'felt',fall:'fell',drive:'drove',wake:'woke'};
function clozeOf(x){
  const tw=words(x.p).filter(w=>!['someone','something','someone\'s'].includes(w));
  if(!tw.length)return null;
  const pat=tw.map((w,i)=>{const b=w.replace(/'/g,"['’]");const alt=IRRV[w]?'|'+IRRV[w]:'';return`(?:${b}(?:s|es|ed|d|ing)?${alt})`}).join("[\\s,]+(?:[A-Za-z']+[\\s,]+){0,2}?");
  const m=new RegExp(`(^|[^A-Za-z'])(${pat})(?![A-Za-z])`,'i').exec(x.ex);
  if(!m)return null;const start=m.index+m[1].length,len=m[2].length;
  if(len/x.ex.length>0.8)return null;
  return x.ex.slice(0,start)+'＿＿＿＿'+x.ex.slice(start+len);
}
let Q=null;const QSET={lvs:[1],type:'mix',n:10};
function renderQuiz(){
  if(!QSET.init){QSET.lvs=[store.set.lv];QSET.init=1}
  const hist=store.quiz.slice(-5).reverse();
  $('#pg-quiz').innerHTML=`<div class="card"><h2>🎯 片語測驗</h2>
   <p class="muted">選級別（可複選）</p><div class="chips" id="qlv">${LV.map(l=>`<button class="chip ${QSET.lvs.includes(l.n)?'on':''}" data-lv="${l.n}">${l.zh}</button>`).join('')}</div>
   <p class="muted">題型</p><div class="chips" id="qtp">${[['mix','🔀 混合'],...Object.entries(QT)].map(([k,v])=>`<button class="chip ${QSET.type===k?'on':''}" data-t="${k}">${v}</button>`).join('')}</div>
   <p class="muted">題數</p><div class="chips" id="qn">${[10,20,30].map(n=>`<button class="chip ${QSET.n===n?'on':''}" data-n="${n}">${n} 題</button>`).join('')}</div>
   <p></p><button class="btn pri big" id="qGo">開始測驗</button>
   <p class="muted">答錯的片語會排進今天的複習。</p></div>
   ${hist.length?`<div class="card"><h2>最近的成績</h2>${hist.map(h=>`<div class="row"><span>${h.d}</span><span class="muted">${h.lv.map(n=>LV[n-1].zh).join('、')}</span><b style="margin-left:auto">${h.ok}/${h.n}</b></div>`).join('')}</div>`:''}`;
  $$('#qlv .chip').forEach(b=>b.onclick=()=>{const n=+b.dataset.lv,i=QSET.lvs.indexOf(n);if(i<0)QSET.lvs.push(n);else if(QSET.lvs.length>1)QSET.lvs.splice(i,1);renderQuiz()});
  $$('#qtp .chip').forEach(b=>b.onclick=()=>{QSET.type=b.dataset.t;renderQuiz()});
  $$('#qn .chip').forEach(b=>b.onclick=()=>{QSET.n=+b.dataset.n;renderQuiz()});
  $('#qGo').onclick=startQuiz;
}
function startQuiz(){
  const pool=P.filter(x=>QSET.lvs.includes(x.lv));
  /* 先出學過的，再補未學的 */
  const learned=shuffle(pool.filter(x=>rec(x.id))),fresh=shuffle(pool.filter(x=>!rec(x.id)));
  const items=learned.concat(fresh).slice(0,QSET.n);
  const types=Object.keys(QT);
  Q={items:shuffle(items).map((x,i)=>{let t=QSET.type==='mix'?types[i%types.length]:QSET.type;const cz=t==='cloze'?clozeOf(x):null;if(t==='cloze'&&!cz)t='zh';return{x,t,cz}}),i:0,ok:0,wrong:[]};
  drawQ();
}
function opts(x){
  const same=P.filter(y=>y.id!==x.id&&y.lv===x.lv&&y.zh!==x.zh&&y.p.toLowerCase()!==x.p.toLowerCase());
  const near=same.filter(y=>y.c===x.c);
  const pick=shuffle(near).slice(0,2);shuffle(same).forEach(y=>{if(pick.length<3&&!pick.includes(y))pick.push(y)});
  return shuffle([x,...pick]);
}
function drawQ(){
  const el=$('#study');el.hidden=false;document.body.style.overflow='hidden';
  if(Q.i>=Q.items.length){
    store.quiz.push({d:today(),lv:QSET.lvs.slice().sort(),n:Q.items.length,ok:Q.ok});store.quiz=store.quiz.slice(-50);save();
    el.innerHTML=`<div class="in"><div class="card" style="text-align:center"><h2>測驗結果：${Q.ok} / ${Q.items.length}</h2>
     ${Q.wrong.length?`<p class="muted">答錯的片語已排進今天的複習：</p>${Q.wrong.map(x=>`<p>${lvTag(x.lv)} <b>${esc(x.p)}</b> ${esc(x.zh)}</p>`).join('')}`:'<p>💯 全部答對！</p>'}
     <button class="btn pri big" id="qEnd">完成</button></div></div>`;
    $('#qEnd').onclick=()=>{el.hidden=true;document.body.style.overflow='';Q=null;render()};return}
  const it=Q.items[Q.i],x=it.x,o=opts(x);
  let ask='',lab=y=>esc(y.p);
  if(it.t==='en'){ask=`<div class="qtext">${esc(x.p)} <button class="ib" id="qSay">🔊</button></div>`;lab=y=>esc(y.zh)}
  else if(it.t==='zh'){ask=`<div class="qtext">${esc(x.zh)}</div>`}
  else if(it.t==='cloze'){ask=`<div class="qtext" style="font-size:1.1rem">${esc(it.cz)}</div><p class="muted">${esc(x.exz)}</p>`}
  else{ask=`<div class="qtext"><button class="btn" id="qSay">🔊 再聽一次</button></div>`}
  el.innerHTML=`<div class="in"><div class="qhead"><button class="btn sm" id="qX">✕ 結束</button><span class="muted">第 ${Q.i+1} / ${Q.items.length} 題・${QT[it.t]}</span></div>
   <div class="card">${lvTag(x.lv)}${ask}</div><div id="qOpts">${o.map(y=>`<button class="opt" data-id="${y.id}">${lab(y)}</button>`).join('')}</div><div id="qNext"></div></div>`;
  $('#qX').onclick=()=>{el.hidden=true;document.body.style.overflow='';Q=null;render()};
  const sb=$('#qSay');if(sb)sb.onclick=()=>speak(x.p);
  if(it.t==='listen'||it.t==='en')speak(x.p);
  $$('#qOpts .opt').forEach(b=>b.onclick=()=>{
    if(Q.done)return;Q.done=1;const ok=+b.dataset.id===x.id;
    b.classList.add(ok?'ok':'no');$$('#qOpts .opt').forEach(c=>{if(+c.dataset.id===x.id)c.classList.add('ok')});
    if(ok)Q.ok++;else Q.wrong.push(x);
    if(rec(x.id)||!ok)grade(x.id,ok);
    $('#qNext').innerHTML=`<div class="ex">${esc(x.p)}：${esc(x.zh)}<br>${esc(x.ex)}<br><small>${esc(x.exz)}</small></div><p></p><button class="btn pri big" id="qN">下一題</button>`;
    $('#qN').onclick=()=>{Q.i++;Q.done=0;drawQ()};
    if(it.t!=='listen')speak(x.p);
  });
}
/* ---------- 8 進度與設定 ---------- */
function renderStats(){
  const t=lvStats(0),days=[];for(let i=6;i>=0;i--){const d=addDays(today(),-i);days.push([d.slice(5),store.days[d]||0])}
  const mx=Math.max(1,...days.map(d=>d[1]));
  $('#pg-stats').innerHTML=`<div class="card"><h2>📊 學習進度</h2>
   <div class="kpis"><div><b>${t.learn}</b><span>學過</span></div><div><b>${t.known}</b><span>已會</span></div><div><b>${streak()}</b><span>連續天數</span></div></div></div>
   <div class="card"><h2>各級別（學過／已會）</h2>${LV.map(l=>{const s=lvStats(l.n);return`<div class="lvrow">${lvTag(l.n)}<div class="bar"><i style="width:${s.known/s.all*100}%"></i></div><span class="muted">${s.learn}／${s.known}／${s.all}</span></div>`}).join('')}
   <p class="muted">已會＝連續答對、複習間隔到 15 天以上。</p></div>
   <div class="card"><h2>各情境</h2>${window.CATS.map(c=>{const a=P.filter(x=>x.c===c.id),n=a.filter(x=>rec(x.id)).length;return`<div class="lvrow"><span>${c.icon} ${c.zh}</span><div class="bar"><i style="width:${n/a.length*100}%"></i></div><span class="muted">${n}/${a.length}</span></div>`}).join('')}</div>
   <div class="card"><h2>最近 7 天</h2><div style="display:flex;gap:6px;align-items:flex-end;height:90px">${days.map(d=>`<div style="flex:1;text-align:center"><div style="background:var(--pri);height:${d[1]/mx*64}px;border-radius:4px 4px 0 0"></div><small class="muted">${d[0]}<br>${d[1]}</small></div>`).join('')}</div></div>
   <div class="card"><h2>⚙️ 設定</h2>
    <div class="row"><span>每天新片語</span><select id="sNew">${[5,10,15,20].map(n=>`<option ${store.set.newN===n?'selected':''}>${n}</option>`).join('')}</select></div><p></p>
    <div class="row"><span>朗讀速度</span><select id="sRate">${[[0.75,'慢'],[0.9,'標準'],[1,'正常語速']].map(([v,t])=>`<option value="${v}" ${store.set.rate===v?'selected':''}>${t}</option>`).join('')}</select></div><p></p>
    <div class="row"><span>字體大小</span><select id="sFs">${[[15,'小'],[17,'中'],[19,'大'],[21,'特大']].map(([v,t])=>`<option value="${v}" ${store.set.fs===v?'selected':''}>${t}</option>`).join('')}</select></div><p></p>
    <div class="row"><span>外觀</span><select id="sTh">${[['auto','跟手機一樣'],['light','淺色'],['dark','深色']].map(([v,t])=>`<option value="${v}" ${store.set.theme===v?'selected':''}>${t}</option>`).join('')}</select></div></div>
   <div class="card"><h2>💾 備份與還原</h2><p class="muted">學習紀錄只存在這支手機的瀏覽器，不會上傳。換手機前請先匯出備份。</p>
    <div class="row"><button class="btn" id="bExp">💾 匯出備份</button><label class="btn">📂 匯入備份<input type="file" id="bImp" accept=".json,application/json" hidden></label><button class="btn" id="bReset">🗑 清除紀錄</button></div></div>
   <div class="card"><h2>ℹ️ 關於</h2><p class="muted">日常英語片語 500 V${APP_VERSION}<br>${P.length} 個日常對話片語，分 ${LV.map(l=>l.zh).join('、')}五級、${window.CATS.length} 種情境；${P.filter(x=>!x.o.length).length} 個只用常用英文 5000 字裡的字，其餘的字在片語卡上用虛線標出並附中文。</p></div>`;
  $('#sNew').onchange=e=>{store.set.newN=+e.target.value;save()};
  $('#sRate').onchange=e=>{store.set.rate=+e.target.value;save();speak('Nice to meet you.')};
  $('#sFs').onchange=e=>{store.set.fs=+e.target.value;save();applySet()};
  $('#sTh').onchange=e=>{store.set.theme=e.target.value;save();applySet()};
  $('#bExp').onclick=()=>{const b=new Blob([JSON.stringify({app:'phrases500',ver:APP_VERSION,at:new Date().toISOString(),data:store})],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`phrases500_backup_${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('已匯出備份')};
  $('#bImp').onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{const o=JSON.parse(t);if(o.app!=='phrases500'||!o.data||o.data.v!==1)throw 0;if(!confirm('用備份檔取代目前的學習紀錄？'))return;store=Object.assign(blank(),o.data);store.set=Object.assign(blank().set,o.data.set||{});save();applySet();render();toast('✓ 已還原備份')}).catch(()=>toast('⚠️ 這不是本 App 的備份檔'))};
  $('#bReset').onclick=()=>{if(confirm('確定清除全部學習紀錄？建議先匯出備份。')){store=blank();save();applySet();render();toast('已清除')}};
}
function applySet(){
  document.documentElement.style.setProperty('--fs',store.set.fs+'px');
  document.documentElement.classList.toggle('dark',store.set.theme==='dark');
  document.documentElement.classList.toggle('light',store.set.theme==='light');
}
/* ---------- 9 啟動 ---------- */
let cur='today';
function render(){({today:renderToday,list:renderList,quiz:renderQuiz,stats:renderStats})[cur]()}
function go(pg){cur=pg;$$('.page').forEach(p=>p.classList.toggle('on',p.id==='pg-'+pg));$$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.pg===pg));render();scrollTo(0,0)}
$$('.tabs button').forEach(b=>b.onclick=()=>go(b.dataset.pg));
$('#appVer').textContent='V'+APP_VERSION;
applySet();render();
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('sw.js').then(r=>{r.onupdatefound=()=>{const w=r.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)toast('🔄 有新版本，重新開啟 App 就會更新')})}}).catch(()=>{});
}
