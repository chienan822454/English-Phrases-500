/* 日常英語片語 500
   依常用英文 5000 字整理的日常對話片語 App（純 JavaScript，可離線）。
   段落：1 版本與工具 2 學習紀錄 3 發音、語音辨識與評分 4 今日 5 學習卡片（看英文想中文、看中文說英文）
         6 片語清單 7 測驗 8 日常對話 Role Play 8b 開口說 8c 追問模式 9 聽力自動播放 10 進度與設定 11 啟動與更新 */
'use strict';
/* ---------- 1 版本與工具 ---------- */
const APP_VERSION='1.6.2';
const WHATSNEW='🎙️ 修正錄音測試（進度 › 設定 › 麥克風）：按「允許」麥克風時畫面暫時被擋住，不會再取消錄音；錄好後按「▶ 播放錄音」聽自己的聲音（不上傳、不保存）';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>dstr(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return dstr(d)};
function toast(m,ms){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),ms||2200)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* 資料：PH 每筆 [id, 情境, 級別, 片語, 中文, 例句, 例句中文, 5000 字以外的字] */
const P=window.PH.map(r=>({id:r[0],c:r[1],lv:r[2],p:r[3],zh:r[4],ex:r[5],exz:r[6],o:r[7]}));
const BYID=Object.fromEntries(P.map(x=>[x.id,x]));
const LV=window.LEVELS,CAT=Object.fromEntries(window.CATS.map(c=>[c.id,c]));
const lvTag=n=>`<span class="lv lv${n}">${LV[n-1].zh}</span>`;
/* 日常對話：{id, c 情境, lv 級別, t 中文標題, te 英文標題, r 角色名[A,B], l 台詞[[0=A／1=B, 英文, 中文]], ph 用到的片語編號} */
const DLG=window.DIALOGS||[],DBYID=Object.fromEntries(DLG.map(d=>[d.id,d]));
/* 共用的全螢幕畫面（學習卡片、測驗、對話、聽力播放）：開新的之前先停掉朗讀和錄音 */
function openOverlay(){stopAll();$('#study').hidden=false;document.body.style.overflow='hidden';$('#study').scrollTop=0}
function closeOverlay(){stopAll();$('#study').hidden=true;document.body.style.overflow='';render()}
/* ---------- 2 學習紀錄（只存在這支手機的瀏覽器） ---------- */
const KEY='phrases500v1';
const IV=[0,1,2,4,7,15,30,60,120];  /* 級數 0–8 的複習間隔（天） */
const KNOWN_STAGE=5;                /* 級數 5 以上＝已會 */
let store=load();
function blank(){return{v:1,s:{},fav:[],days:{},quiz:[],dlg:{},talk:{},talkLog:[],lastVer:'',lastBackup:'',plan:null,set:{lv:1,newN:10,rate:0.9,fs:17,theme:'auto',speakReview:true,dlgDiff:'en',dlgAuto:true,lsZh:true,lsEx:true,lsRep:1,lsGap:false,talkSec:60}}}
function load(){try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&o.v===1){const b=blank();o.set=Object.assign(b.set,o.set||{});return Object.assign(b,o)}}catch(e){}return blank()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){toast('⚠️ 無法儲存學習紀錄')}}
const rec=id=>store.s[id];
function status(id){const r=rec(id);if(!r)return'new';return r.st>=KNOWN_STAGE?'known':'learn'}
const isDue=id=>{const r=rec(id);return!!r&&r.due<=today()};
function grade(id,ok){
  const r=store.s[id]||(store.s[id]={st:0,due:today(),n:0,ok:0,ng:0,f:today()});  /* f＝第一次學的日期（📝 本週小考用） */
  r.n++;if(ok){r.ok++;r.st=Math.min(8,r.st+1)}else{r.ng++;r.st=0}
  r.due=addDays(today(),IV[r.st]);
  store.days[today()]=(store.days[today()]||0)+1;save();
}
function markKnown(id,on){if(on){store.s[id]=Object.assign(rec(id)||{n:0,ok:0,ng:0,f:today()},{st:KNOWN_STAGE+1,due:addDays(today(),IV[KNOWN_STAGE+1])})}else delete store.s[id];save()}
function toggleFav(id){const i=store.fav.indexOf(id);i<0?store.fav.push(id):store.fav.splice(i,1);save()}
const daysSince=d=>Math.round((new Date(today()+'T12:00:00')-new Date(d+'T12:00:00'))/864e5);
/* 常忘的片語：答錯過的，先排答錯次數多的、再排級數低的 */
function weakList(n){return P.filter(x=>{const r=rec(x.id);return r&&r.ng>0}).sort((a,b)=>(rec(b.id).ng-rec(a.id).ng)||(rec(a.id).st-rec(b.id).st)).slice(0,n)}
function addPractice(n){store.days[today()]=(store.days[today()]||0)+n;save()}
function streak(){let n=0,d=today();if(!store.days[d])d=addDays(d,-1);while(store.days[d]){n++;d=addDays(d,-1)}return n}
/* ---------- 3 發音、語音辨識與評分 ---------- */
let voice=null,voice2=null,zhVoice=null;
function pickVoice(){
  const v=speechSynthesis.getVoices(),en=v.filter(x=>/^en[-_]US/i.test(x.lang));
  voice=en.find(x=>/natural|google|samantha|aria|jenny/i.test(x.name))||en[0]||v.find(x=>/^en/i.test(x.lang))||null;
  /* 對話的另一個角色：換一個英文聲音（沒有的話用同一個聲音、音調高一點） */
  voice2=en.find(x=>x!==voice&&/guy|davis|daniel|alex|fred|male|google us english/i.test(x.name))||en.find(x=>x!==voice)||null;
  zhVoice=v.find(x=>/^zh[-_]TW/i.test(x.lang))||v.find(x=>/^(zh[-_]HK|yue)/i.test(x.lang))||v.find(x=>/^(zh|cmn)/i.test(x.lang))||null;
}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function speak(text,slow){
  if(!('speechSynthesis' in window)){toast('這個瀏覽器不支援朗讀');return}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.replace(/…/g,''));
  u.lang='en-US';if(voice)u.voice=voice;u.rate=slow?0.65:store.set.rate;try{speechSynthesis.speak(u)}catch(e){}
}
/* 念完才繼續（對話、聽力播放用）；有些瀏覽器不會通知念完，所以也用時間上限 */
function speakP(text,o={}){return new Promise(res=>{
  if(!('speechSynthesis' in window)){res();return}
  const zh=o.lang==='zh',txt=String(text).replace(/…/g,'');
  const u=new SpeechSynthesisUtterance(txt);u.lang=zh?'zh-TW':'en-US';
  const vv=zh?zhVoice:(o.voice||voice);if(vv)u.voice=vv;
  u.rate=o.rate||(zh?1:store.set.rate);if(o.pitch)u.pitch=o.pitch;
  let done=false;const fin=()=>{if(!done){done=true;clearTimeout(t);res()}};
  const t=setTimeout(fin,1500+txt.length*(zh?280:110)/u.rate);
  u.onend=fin;u.onerror=fin;
  try{speechSynthesis.speak(u)}catch(e){fin()}
})}
function stopSpeak(){try{speechSynthesis.cancel()}catch(e){}}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let recNow=null,recCtl=null;
/* 一次辨識的時間上限（毫秒）：start＝等麥克風權限、等辨識服務開始；listen＝開始聽以後（到了就當成按「說完了」）；fin＝說完了以後等結果 */
const REC_MS={start:30000,listen:20000,fin:8000};
/* 聽一次（共用）：回傳 {done：Promise（辨識出的幾種可能，最多 3 種）, finish(), cancel(), phase}
   phase：starting 等權限／服務 → listening 正在聽 → finishing 說完了、等瀏覽器把剛才的話轉成文字 → off 結束
   finish()＝說完了：用 stop() 讓瀏覽器交回剛才聽到的內容（不丟掉）；cancel()＝取消：abort()，結果不要（Promise 以 'cancelled' 結束，畫面不用顯示錯誤）
   每一次都有時間上限；結束（取消、逾時、出錯、換下一次）以後才回來的結果、錯誤和通知一律不理 */
function recOnce(onPhase){
  const c={phase:'starting',finish(){},cancel(){}};
  c.done=new Promise((res,rej)=>{
    if(!SR){c.phase='off';rej('unsupported');return}
    stopSpeak();stopRec();
    let r;try{r=new SR()}catch(e){c.phase='off';rej('unsupported');return}
    r.lang='en-US';r.interimResults=false;r.maxAlternatives=3;recNow=r;recCtl=c;
    let timer=0;
    const live=()=>c.phase!=='off';
    const set=ph=>{c.phase=ph;if(onPhase)try{onPhase(ph)}catch(e){}};
    const end=(ok,v,abort)=>{if(!live())return;clearTimeout(timer);c.phase='off';if(recCtl===c)recCtl=null;if(recNow===r)recNow=null;if(abort)try{r.abort()}catch(e){}if(ok)res(v);else rej(v)};
    const wait=(ms,f)=>{clearTimeout(timer);timer=setTimeout(()=>{if(live())f()},ms)};
    c.cancel=()=>end(false,'cancelled',true);
    c.finish=()=>{if(!live()||c.phase==='finishing')return;if(c.phase==='starting')return c.cancel();
      set('finishing');wait(REC_MS.fin,()=>end(false,'timeout',true));try{r.stop()}catch(e){end(false,'error',true)}};
    const ready=()=>{if(live()&&c.phase==='starting'){set('listening');wait(REC_MS.listen,c.finish)}};
    r.onstart=r.onaudiostart=r.onsoundstart=r.onspeechstart=ready;
    r.onresult=e=>{if(!live())return;const x=e&&e.results&&e.results[0],alts=x?[...x].map(a=>String((a&&a.transcript)||'').trim()):[];end(true,alts.length?alts:[''])};
    r.onnomatch=()=>end(false,'no-speech');
    r.onerror=e=>end(false,(e&&e.error)||'error');
    r.onend=()=>end(false,'no-speech');
    wait(REC_MS.start,()=>end(false,'timeout',true));
    try{r.start()}catch(e){end(false,'busy')}
  });
  return c;
}
/* 錄一次音，回傳辨識出的幾種可能（最多 3 種）；被取消時以 'cancelled' 結束 */
function recognize(){return recOnce().done}
function stopRec(){const c=recCtl;recCtl=null;if(c)c.cancel();const r=recNow;recNow=null;try{r&&r.abort()}catch(e){}}
/* iPhone／iPad：朗讀在靜音模式下沒有聲音（瀏覽器自己的音訊設定，網頁改不了，只能提醒）；語音辨識要打開「聽寫」 */
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const IOS_MUTE='🔇 iPhone 開著靜音模式時聽不到朗讀：請關掉靜音（側邊開關或控制中心的鈴聲按鈕），再調大音量。';
const recErr=e=>e==='not-allowed'?(IOS?'請允許這個網站使用麥克風：Safari 網址列的 aA 按鈕 › 網站設定 › 麥克風 › 允許。':'請允許這個網站使用麥克風（網址列左邊的圖示 › 網站設定 › 麥克風 › 允許）。')
  :e==='service-not-allowed'?(IOS?'iPhone 的語音辨識要先打開「聽寫」：設定 › 一般 › 鍵盤 › 啟用聽寫（或打開 Siri），再試一次。':'這個瀏覽器不能用語音辨識，請改用 Chrome 或 Safari。')
  :e==='unsupported'?'這個瀏覽器不支援語音辨識（可用 Chrome 或 Safari）。'
  :e==='network'?'語音辨識需要網路，請確認網路連線（這不代表麥克風壞了）。'
  :e==='audio-capture'?'找不到麥克風，請確認沒有其他 App 正在用麥克風（可以到 進度 › 設定 › 麥克風 做錄音測試）。'
  :e==='timeout'?'等不到語音辨識的回應（可能還在等麥克風權限，或辨識服務沒有回應），請再試一次。'
  :e==='language-not-supported'?'這個瀏覽器的語音辨識不支援英文。'
  :'沒有聽清楚，請再按一次 🎤';
/* 不能用網頁語音辨識時的替代方式（不保證每支手機的鍵盤都有聽寫鍵） */
const KB_ALT='也可以直接打字；如果手機鍵盤有 🎤 聽寫鍵，可以用它說英文。';
const words=s=>s.toLowerCase().replace(/[’]/g,"'").match(/[a-z']+/g)||[];
/* 評分用：縮寫展開、數字轉成英文字（I'm＝I am、7＝seven），辨識結果和原句寫法不同也算對 */
const CONTR={"i'm":"i am","you're":"you are","we're":"we are","they're":"they are","he's":"he is","she's":"she is","it's":"it is","that's":"that is","what's":"what is","how's":"how is","who's":"who is","where's":"where is","there's":"there is","here's":"here is","let's":"let us","i'll":"i will","you'll":"you will","we'll":"we will","it'll":"it will","he'll":"he will","she'll":"she will","they'll":"they will","i'd":"i would","you'd":"you would","we'd":"we would","i've":"i have","you've":"you have","we've":"we have","they've":"they have","don't":"do not","doesn't":"does not","didn't":"did not","can't":"can not","cannot":"can not","won't":"will not","isn't":"is not","aren't":"are not","wasn't":"was not","weren't":"were not","couldn't":"could not","shouldn't":"should not","wouldn't":"would not","haven't":"have not","hasn't":"has not","ok":"okay"};
const NUMW={0:'zero',1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',10:'ten',11:'eleven',12:'twelve',15:'fifteen',20:'twenty',30:'thirty',50:'fifty',100:'hundred'};
function normWords(s){
  s=String(s).toLowerCase().replace(/[’‘]/g,"'").replace(/\$(\d+)/g,'$1 dollars').replace(/%/g,' percent').replace(/(\d+):00/g,"$1 o'clock").replace(/\d+/g,n=>NUMW[+n]||n);
  const out=[];(s.match(/[a-z0-9']+/g)||[]).forEach(w=>{w=w.replace(/^'+|'+$/g,'');if(!w)return;const c=CONTR[w];if(c)out.push(...c.split(' '));else if(/'s$/.test(w))out.push(w.slice(0,-2));else out.push(w)});
  return out;
}
/* 語音辨識常把同音字聽成另一個（too／two、here／hear），當成同一個字 */
const HOMO={too:'to',two:'to',four:'for',their:'there',write:'right',here:'hear',no:'know',buy:'by',bye:'by',sea:'see',won:'one',ate:'eight',knew:'new',weak:'week',meat:'meet',hour:'our',wood:'would',weight:'wait',sun:'son',eye:'i',bee:'be',sail:'sale',sum:'some',pear:'pair',flour:'flower',whole:'hole'};
/* 人名、地名辨識常拼成別的寫法（Amy → Aimee、Taichung → tai chung），不算分 */
const NAMESKIP=new Set(['amy','ben','kevin','lisa','tina','jack','mark','sam','lin','chen','mr','taichung','tainan','taipei']);
/* 比對用的字：同音字換成同一個，4 個字母以上去掉字尾（minutes＝minute、liked＝like、coming＝come） */
const wkey=w=>{w=HOMO[w]||w;return w.length>=4?w.replace(/(ing|ed|es|s|e)$/,''):w};
/* 分數＝原句的字有幾成被聽到（不管順序）；html：綠色＝聽到、紅色＝沒聽到、灰色＝人名地名不算分 */
function scoreSpeech(target,alts,skip){
  const sk=new Set([...NAMESKIP,...(skip||[]).map(x=>String(x).toLowerCase())]);
  const tw=normWords(target).filter(w=>w!=='someone'&&w!=='something'&&!sk.has(w));
  const heard=new Set(alts.flatMap(normWords).map(wkey));
  const hit=tw.filter(w=>heard.has(wkey(w))).length,score=tw.length?Math.round(hit/tw.length*100):100;
  const html=String(target).split(/\s+/).map(w=>{const ks=normWords(w).filter(k=>!sk.has(k));if(!normWords(w).length)return esc(w);if(!ks.length)return`<span class="skip">${esc(w)}</span>`;return`<span class="${ks.every(k=>heard.has(wkey(k)))?'hit':'miss'}">${esc(w)}</span>`}).join(' ');
  return{score,html,heard:alts[0]||''};
}
const scoreLine=r=>`${r.score>=80?'👍':'💪'} ${r.score} 分：${r.html}<br><small class="muted">聽到：${esc(r.heard)}</small>`;
/* 🎤 跟著說（看著句子念） */
function listen(target,box,cb){
  if(!SR){box.textContent=recErr('unsupported');return}
  box.textContent='🎤 請說：'+target;
  recognize().then(alts=>{const r=scoreSpeech(target,alts);box.innerHTML=scoreLine(r);cb&&cb(r)}).catch(e=>{if(e!=='cancelled')box.textContent=recErr(e)});
}
/* 提示：每個字只留第一個字母（by the way → b_ t__ w__） */
const hintOf=t=>String(t).replace(/[A-Za-z]+/g,w=>w[0]+'_'.repeat(w.length-1));
/* 🎙️ 找出一段話用到哪些 App 裡的片語（開口說用）：每個字先換成原形再比對（went＝go、making＝make、tried＝try），
   片語片段裡的 someone／something 可以換成 1–3 個字（gives me a ride），「動詞＋副詞」中間可以插代名詞或「冠詞＋一個字」（look it up），
   重疊的只算比較長的片語（I'm sorry to hear that 不另外算 I'm sorry）。build.py 標範例回答的片語用同樣的規則。 */
const IRRJ={went:'go',gone:'go',got:'get',gotten:'get',took:'take',taken:'take',ran:'run',came:'come',made:'make',gave:'give',given:'give',broke:'break',broken:'break',grew:'grow',grown:'grow',ate:'eat',eaten:'eat',found:'find',hung:'hang',stood:'stand',thought:'think',brought:'bring',caught:'catch',held:'hold',kept:'keep',left:'leave',saw:'see',seen:'see',slept:'sleep',paid:'pay',told:'tell',said:'say',felt:'feel',fell:'fall',drove:'drive',woke:'wake',has:'have',had:'have',does:'do',did:'do',am:'be',is:'be',are:'be',was:'be',were:'be',been:'be',met:'meet',bought:'buy',sent:'send',spent:'spend',lost:'lose',sat:'sit',spoke:'speak',wrote:'write',knew:'know',began:'begin',forgot:'forget',understood:'understand',taught:'teach',chose:'choose',built:'build',sold:'sell',wore:'wear',meant:'mean',heard:'hear',won:'win',rode:'ride',flew:'fly',drank:'drink',threw:'throw'};
const NOING=new Set(['thing','something','nothing','anything','everything','morning','evening','during','bring','spring','string','sing','ring','king','wing','swing','ceiling']);
function pkey(w){
  w=IRRJ[w]||w;  /* 不用同音字表：me to 不能算成 Me too */
  if(!NOING.has(w)){
    if(w.length>4&&/ie[sd]$/.test(w))w=w.slice(0,-3)+'y';
    else if(w.length>4&&/ing$/.test(w))w=w.slice(0,-3);
    else if(w.length>4&&/[^e]ed$/.test(w))w=w.slice(0,-2);
    else if(w.length>4&&/(s|x|z|ch|sh)es$/.test(w))w=w.slice(0,-2);
  }
  if(w.length>3&&/([bdfgkmnprtv])\1$/.test(w))w=w.slice(0,-1);
  if(w.length>3&&/[^s]s$/.test(w))w=w.slice(0,-1);
  if(w.length>3&&/e$/.test(w))w=w.slice(0,-1);
  return w;
}
const PARTS=new Set(['up','down','on','off','in','out','away','back','over','around','through','along']);
const GAP1=new Set(['it','me','you','him','her','us','them','this','that','these','those']),GAPD=new Set(['the','my','your','his','her','our','their','a','an']);
let PHK=null;
function phKeys(){
  if(!PHK)PHK=P.map(x=>{const frag=!/[.!?]$/.test(x.p),ws=normWords(x.p),k=ws.map(w=>frag&&(w==='someone'||w==='something')?'*':pkey(w));
    return{id:x.id,k,n:k.filter(w=>w!=='*').length,sep:ws.length===2&&PARTS.has(ws[1])}}).filter(o=>o.n>=2);
  return PHK;
}
function matchAt(t,raw,i,k,sep){
  let j=i;
  for(let m=0;m<k.length;m++){
    const w=k[m];
    if(w==='*'){for(let g=1;g<=3&&j+g<=t.length;g++){const e=matchAt(t,raw,j+g,k.slice(m+1),false);if(e>0)return e}return -1}
    if(m===1&&sep&&t[j]!==w){
      if(GAP1.has(raw[j])&&t[j+1]===w){j+=2;continue}
      if(GAPD.has(raw[j])&&t[j+2]===w){j+=3;continue}
      return -1;
    }
    if(t[j]!==w)return -1;
    j++;
  }
  return j;
}
function findPhrases(text){
  const raw=normWords(text),t=raw.map(pkey),hits=[];
  phKeys().forEach(o=>{for(let i=0;i<t.length;i++){const e=matchAt(t,raw,i,o.k,o.sep);if(e>0){hits.push({id:o.id,s:i,e,len:BYID[o.id].p.length});break}}});
  hits.sort((a,b)=>(b.e-b.s)-(a.e-a.s)||b.len-a.len||a.s-b.s);
  const keep=[];hits.forEach(h=>{if(!keep.some(k=>h.s<k.e&&k.s<h.e))keep.push(h)});
  return keep.sort((a,b)=>a.s-b.s).map(h=>h.id);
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
  const lvCard=`<div class="card"><h2>我的級別</h2><div class="chips" id="lvPick">${LV.map(l=>`<button class="chip ${l.n===lv?'on':''}" data-lv="${l.n}">${l.n}. ${l.zh}</button>`).join('')}</div>
   <p class="muted">${lvTag(lv)} ${LV[lv-1].d}（${lvStats(lv).all} 個）</p></div>`;
  /* 第一次用：先選級別；之後：今天的學習放最上面，級別放到進度下面 */
  $('#pg-today').innerHTML=`${tot.learn?'':lvCard}
  <div class="card"><h2>今天的學習</h2>
   <div class="kpis"><div><b>${due.length}</b><span>待複習</span></div><div><b>${nq.length}</b><span>新片語</span></div><div><b>${done}</b><span>今天已練</span></div></div>
   <p></p><button class="btn pri big" id="goStudy" ${due.length+nq.length?'':'disabled'}>▶ 開始今天的學習</button>
   ${due.length+nq.length?'':'<p class="muted">🎉 今天的份都完成了！可以做口說練習、對話練習，或去「🎯 測驗」再練練。</p>'}
   ${store.set.speakReview?'<p class="muted">複習的片語會先給你看中文，請用 🎤 說出英文。</p>':''}
   <div class="grid2"><button class="btn big" id="goSpeak" ${tot.learn?'':'disabled'}>🎤 口說練習</button><button class="btn big" id="goListen">🎧 聽力播放</button></div>
   ${tot.learn?'':'<p class="muted">學過片語之後，就能做「看中文說英文」的口說練習。</p>'}
  </div>
  ${planCard(tot.learn)}
  ${dlgCard()}
  <div class="card"><h2>你的片語進度：${tot.learn} / ${P.length}</h2>
   <div class="bar"><i style="width:${tot.learn/P.length*100}%"></i></div>
   <p class="muted">下一個目標：學完 ${next[0]} 個（${next[1]}）→ ${next[2]}。</p>
   ${LV.map(l=>{const s=lvStats(l.n);return`<div class="lvrow">${lvTag(l.n)}<div class="bar"><i style="width:${s.learn/s.all*100}%"></i></div><span class="muted">${s.learn}/${s.all}</span></div>`}).join('')}
  </div>
  ${tot.learn?lvCard:''}
  ${tot.learn>=30&&(!store.lastBackup||daysSince(store.lastBackup)>=14)?`<div class="card warnbox"><h2>💾 記得備份</h2><p class="muted">學習紀錄只存在這支手機的瀏覽器。上次匯出備份：${store.lastBackup?daysSince(store.lastBackup)+' 天前':'還沒匯出過'}。換手機或清除瀏覽器資料前，一定要先匯出。</p><button class="btn" id="goBackup">去備份 ▶</button></div>`:''}
  <div class="card"><h2>🔥 連續學習 ${streak()} 天</h2><p class="muted">每天 ${store.set.newN} 個新片語，約 ${Math.ceil(P.length/store.set.newN)} 天學完 ${P.length} 個；複習會依記憶情況自動排程（最長 120 天）。</p></div>`;
  $$('#lvPick .chip').forEach(b=>b.onclick=()=>{store.set.lv=+b.dataset.lv;save();renderToday()});
  $('#goStudy').onclick=()=>startStudy([...due.map(x=>x.id),...nq.map(x=>x.id)],nq.map(x=>x.id));
  $('#goSpeak').onclick=()=>startStudy(speakIds(20),[],{speak:true});
  $('#goListen').onclick=()=>startListen(todayListenIds(),'今天的片語');
  const dg=$('#goDlg');if(dg)dg.onclick=()=>openDlg(dg.dataset.id);
  const on=(id,f)=>{const b=$('#'+id);if(b)b.onclick=f};
  on('planMon',()=>{store.plan={start:$('#planMon').dataset.d,rate:10};save();renderToday()});
  on('planToday',()=>{store.plan={start:today(),rate:10};save();renderToday()});
  on('planReset',()=>{store.plan=null;save();renderToday()});
  on('planPh',()=>topicPractice($('#planPh').dataset.c));
  on('planWeak',()=>{const w=weakList(20);w.length?startStudy(w.map(x=>x.id),[],{speak:true}):toast('目前沒有常忘的片語 👍')});
  on('planTalk',()=>{const b=$('#planTalk');openTalk(planTalkIds(b.dataset.c),'本週開口說：'+b.dataset.t)});
  on('planQuiz',()=>{const ids=planQuizIds();if(ids.length<4)return toast('先學幾個片語再來考 📝');runQuiz(ids.map(id=>BYID[id]),'mix','本週小考')});
  on('planIntro',()=>openTalk(['t-intro-1'],'自我介紹'));
  on('goTalk',()=>{const [ids,tt]=nextTalk();openTalk(ids,tt)});
  on('planDlg',()=>{const c=$('#planDlg').dataset.c,ds=DLG.filter(d=>d.c===c),d=ds.find(d=>!dlgOk(d))||ds[0];if(d)openDlg(d.id);else go('dlg')});
  const gb=$('#goBackup');if(gb)gb.onclick=()=>{go('stats');const c=$('#bkCard');if(c)c.scrollIntoView({block:'start'})};
}
/* 🎯 3 個月聊天計畫：store.plan={start 開始日, rate 每天新片語}；週一到週六學新片語，週日休息或只複習。
   每週一個聊天主題（前 11 週＝11 種情境，第 12 週總複習，第 13 週自由聊天），第 4、8、13 週是檢查點。 */
const PLAN_WEEKS=13;
const PLAN_TOPICS=[['greet','打招呼與自我介紹'],['polite','請求、道謝與道歉'],['feel','心情與關心'],['food','吃飯與購物'],['plan','約時間、聊週末計畫'],['travel','交通、問路與旅行'],['phone','電話、訊息與視訊'],['opinion','表達意見'],['work','工作與學習'],['verbs','說說一天的生活'],['chat','聊天的接話與轉折'],['weak','總複習：常忘的片語和對話'],['free','自由聊天：對話改成「只看中文說」']];
const PLAN_GOALS=[[4,'不看稿講 1 分鐘自我介紹'],[8,'同一個主題來回聊 5 分鐘'],[13,'跟同事輕鬆聊 10 分鐘']];
const md=d=>{const x=new Date(d+'T12:00:00');return`${x.getMonth()+1}/${x.getDate()}`};
const wd=d=>'日一二三四五六'[new Date(d+'T12:00:00').getDay()];
function studyDays(a,b){let n=0;for(let d=a;d<=b;d=addDays(d,1))if(new Date(d+'T12:00:00').getDay()!==0)n++;return n}
const planTarget=d=>Math.min(P.length,store.plan.rate*studyDays(store.plan.start,d));
function nextMonday(){let d=today();while(new Date(d+'T12:00:00').getDay()!==1)d=addDays(d,1);return d}
const inDays=d=>{const n=-daysSince(d);return n===0?'今天':`還有 ${n} 天`};
function planCard(learned){
  const p=store.plan,t=today();
  if(!p){const nm=nextMonday();return`<div class="card"><h2>🎯 3 個月聊天計畫</h2><p class="muted">目標：3 個月能用英語日常聊天。週一到週六每天 10 個新片語，大約 ${Math.ceil(P.length/60)} 週學完 ${P.length} 個，之後專心練對話；每週一個聊天主題，第 4、8、13 週檢查進度。</p><div class="row">${nm!==t?`<button class="btn pri" id="planMon" data-d="${nm}">從 ${md(nm)}（一）開始</button>`:''}<button class="btn ${nm!==t?'':'pri'}" id="planToday">從今天開始</button></div></div>`}
  const end=addDays(p.start,PLAN_WEEKS*7-1);
  if(t<p.start){const it=store.talkLog.filter(x=>x.id==='t-intro-1');return`<div class="card plan"><h2>🎯 3 個月聊天計畫</h2><p>${md(p.start)}（${wd(p.start)}）開始，${inDays(p.start)}。</p><p class="muted">開始前先做一次 1 分鐘的英文自我介紹當起點，App 會記下你說了什麼；第 4、8、13 週再說一次比比看。</p>${it.length?`<p class="ahead">✅ 起點：${md(it[0].d)} 說了 ${it[0].w} 個字</p>`:''}<button class="btn ${it.length?'':'pri'}" id="planIntro">🎙️ ${it.length?'再做一次自我介紹':'1 分鐘自我介紹'}</button></div>`}
  if(t>end)return`<div class="card plan"><h2>🎉 3 個月計畫完成！</h2><p class="muted">${md(p.start)}–${md(end)}：學過 ${learned} 個片語、對話練好 ${DLG.filter(dlgOk).length} 段。</p><button class="btn" id="planReset">重新開始一個計畫</button></div>`;
  const day=daysSince(p.start),wk=Math.floor(day/7)+1,exp=planTarget(t),diff=learned-exp,[tc,tz]=PLAN_TOPICS[wk-1];
  const g=PLAN_GOALS.find(([w])=>w>=wk),gd=addDays(p.start,g[0]*7-1),gn=planTarget(gd);
  /* 本週：學了幾天、開口說幾題、本週小考最好的成績 */
  const ws=addDays(p.start,(wk-1)*7);let sd=0;for(let i=0;i<7;i++){const d=addDays(ws,i);if(d>t)break;if(store.days[d])sd++}
  const tk=store.talkLog.filter(x=>x.d>=ws).length,qz=store.quiz.filter(q=>q.t==='本週小考'&&q.d>=ws),qb=qz.length?qz.reduce((a,q)=>q.ok/q.n>a.ok/a.n?q:a):null;
  const status=diff<0?`<p class="behind">⏰ 今天應該學到 ${exp} 個，你學了 ${learned} 個，落後 ${-diff} 個。做完今天的學習後，再按一次「▶ 開始今天的學習」可以多學 ${store.set.newN} 個。</p>`
    :`<p class="ahead">✅ 今天應該學到 ${exp} 個，你學了 ${learned} 個${diff>0?`，超前 ${diff} 個`:''}。</p>`;
  return`<div class="card plan"><h2>🎯 第 ${wk} 週（共 ${PLAN_WEEKS} 週）</h2>
   <div class="bar"><i style="width:${(day+1)/(PLAN_WEEKS*7)*100}%"></i></div>
   <p>本週主題：${CAT[tc]?CAT[tc].icon+' ':''}<b>${tz}</b></p>${status}
   <p class="muted small">本週學了 ${sd} 天（目標 6 天）・🎙️ 開口說 ${tk} 題・📝 本週小考：${qb?`最好 ${qb.ok}/${qb.n}${qb.ok/qb.n>=0.8?' ✅':'（目標 80% 以上）'}`:'還沒考（目標 80% 以上）'}</p>
   ${new Date().getDay()===0?'<p class="muted small">今天週日：不用學新片語，可以做 📝 本週小考、🎙️ 本週開口說，或休息一天。</p>':''}
   <p class="muted">下一個檢查點：${md(gd)}（${wd(gd)}，${inDays(gd)}）學過 ${gn} 個、${g[1]}。</p>
   <div class="row">${CAT[tc]?`<button class="btn" id="planPh" data-c="${tc}">▶ 練本週主題片語</button>`:tc==='weak'?'<button class="btn" id="planWeak">🔁 練常忘的片語</button>':''}<button class="btn" id="planDlg" data-c="${tc}">🎭 本週對話</button><button class="btn" id="planTalk" data-c="${tc}" data-t="${esc(tz)}">🎙️ 本週開口說</button><button class="btn" id="planQuiz">📝 本週小考</button>${wk===4?'<button class="btn pri" id="planIntro">🎙️ 檢查點：1 分鐘自我介紹</button>':''}</div></div>`;
}
/* 🎙️ 本週開口說：本週主題的 5 題；第 12 週總複習＝說得最少的 5 題；第 13 週自由聊天＝自我介紹＋隨機 9 題（大約 10 分鐘） */
function planTalkIds(tc){
  if(CAT[tc])return TALK.filter(t=>t.c===tc).map(t=>t.id);
  const pool=TALK.filter(t=>t.c!=='intro');
  if(tc==='weak'){const done=pool.filter(t=>store.talk[t.id]).sort((a,b)=>store.talk[a.id].best-store.talk[b.id].best);return[...done,...shuffle(pool.filter(t=>!store.talk[t.id]))].slice(0,5).map(t=>t.id)}
  return['t-intro-1',...shuffle(pool).slice(0,9).map(t=>t.id)];
}
/* 📝 本週小考：這週第一次學的片語（最多 20 題）；不到 10 個就用到期的、常忘的、學過的補到 10 題 */
function planQuizIds(){
  const p=store.plan,ws=addDays(p.start,Math.floor(Math.max(0,daysSince(p.start))/7)*7);
  const wk=P.filter(x=>{const r=rec(x.id);return r&&r.f&&r.f>=ws}).map(x=>x.id);
  if(wk.length>=10)return shuffle(wk).slice(0,20);
  const more=[...dueList(),...weakList(20),...shuffle(P.filter(x=>rec(x.id)))].map(x=>x.id);
  return[...new Set([...wk,...more])].slice(0,10);
}
/* 本週主題片語：學過的用「看中文說英文」（最不熟的先），再加幾個還沒學的 */
function topicPractice(c){
  const a=P.filter(x=>x.c===c),learned=a.filter(x=>rec(x.id)).sort((x,y)=>rec(x.id).st-rec(y.id).st).slice(0,15),fresh=a.filter(x=>!rec(x.id)).slice(0,learned.length?5:10);
  const ids=[...learned,...fresh].map(x=>x.id);
  if(!ids.length)return toast('這個主題的片語都練過了');
  startStudy(ids,fresh.map(x=>x.id));
}
/* 口說練習：先練到期的，再練最不熟的（級數低、答錯多） */
function speakIds(n){
  const learned=P.filter(x=>rec(x.id)),due=learned.filter(x=>isDue(x.id));
  const rest=learned.filter(x=>!isDue(x.id)).sort((a,b)=>(rec(a.id).st-rec(b.id).st)||(rec(b.id).ng-rec(a.id).ng));
  return [...due,...rest].slice(0,n).map(x=>x.id);
}
/* 聽力播放：今天要複習和要學的；都做完了就播學過的（隨機 30 個）；還沒學過就播目前級別的前 20 個 */
function todayListenIds(){
  const ids=[...dueList().map(x=>x.id),...newQueue(store.set.lv).slice(0,store.set.newN).map(x=>x.id)];
  if(ids.length)return ids;
  const learned=P.filter(x=>rec(x.id));
  return learned.length?shuffle(learned).slice(0,30).map(x=>x.id):newQueue(store.set.lv).slice(0,20).map(x=>x.id);
}
/* 今日頁的對話推薦：還沒練過（或還沒到 80 分）的對話，先挑目前級別以內、級別低的 */
const dlgOk=d=>(store.dlg[d.id]||{}).best>=80;
function nextDlg(){return DLG.filter(d=>!dlgOk(d)).sort((a,b)=>((a.lv>store.set.lv)-(b.lv>store.set.lv))||a.lv-b.lv)[0]||null}
function dlgCard(){
  if(!DLG.length)return'';
  const done=DLG.filter(dlgOk).length,d=nextDlg();
  return`<div class="card"><h2>🎭 對話練習</h2><p class="muted">已經練好 ${done} / ${DLG.length} 段（80 分以上）。</p>${d?`<button class="dl" id="goDlg" data-id="${d.id}">${lvTag(d.lv)} ${CAT[d.c].icon} <b>${esc(d.t)}</b> <span class="muted">${esc(d.te)}</span><span class="dlst">去練習 ▶</span></button>`:'<p>🎉 全部的對話都練到 80 分以上了！</p>'}${TALK.length?`<button class="btn" id="goTalk">🎙️ 開口說：${esc(nextTalk()[1])}</button>`:''}</div>`;
}
/* ---------- 5 學習卡片 ----------
   新片語：先看英文想中文。複習：設定「看中文說英文」時先看中文，用 🎤 說出英文（口說練習一律這樣）。 */
let S=null;
function startStudy(ids,newIds,opt={}){
  if(!ids.length)return toast('沒有可以練習的片語');
  openOverlay();
  S={q:ids.slice(),nw:new Set(newIds||[]),again:{},done:0,ok:0,total:ids.length,flip:false,speak:opt.speak||null,res:null,hint:false};
  drawCard();
}
function endStudy(){S=null;closeOverlay()}
const speakMode=id=>!!S&&!S.nw.has(id)&&(S.speak===true||(S.speak===null&&store.set.speakReview));
function drawCard(){
  const el=$('#study');
  if(!S.q.length){
    /* 做完了：建議下一步（口說練習、對話、聽力播放） */
    const learned=P.some(x=>rec(x.id)),nd=nextDlg(),wasSpeak=S.speak===true,weak=weakList(20);
    el.innerHTML=`<div class="in"><div class="card center"><h2>🎉 完成！</h2><p>這次練了 ${S.done} 張卡片，記住 ${S.ok} 個。</p>
     <p class="muted">接下來可以：</p>
     <div class="nexts">${weak.length>=3?`<button class="btn big" id="nxWeak">🔁 練常忘的片語（${weak.length}）</button>`:''}${!wasSpeak&&learned?'<button class="btn big" id="nxSpeak">🎤 口說練習</button>':''}${nd?`<button class="btn big" id="nxDlg">🎭 對話：${esc(nd.t)}</button>`:''}<button class="btn big" id="nxListen">🎧 聽力播放</button></div>
     <p></p><button class="btn pri big" id="stEnd">回到今日</button></div></div>`;
    $('#stEnd').onclick=endStudy;
    const on=(id,f)=>{const b=$('#'+id);if(b)b.onclick=f};
    on('nxSpeak',()=>startStudy(speakIds(20),[],{speak:true}));on('nxWeak',()=>startStudy(weak.map(x=>x.id),[],{speak:true}));on('nxDlg',()=>openDlg(nd.id));on('nxListen',()=>startListen(todayListenIds(),'今天的片語'));
    return}
  const x=BYID[S.q[0]],isNew=S.nw.has(x.id),sp=speakMode(x.id);
  const head=`<div>${lvTag(x.lv)} <span class="muted">${CAT[x.c].icon} ${CAT[x.c].zh}${isNew?'・🆕 新片語':sp?'・🎤 看中文說英文':'・🔁 複習'}</span></div>`;
  let front;
  if(sp&&!S.flip){
    front=`${head}<div class="zh big">${esc(x.zh)}</div><div class="muted">例：${esc(x.exz)}</div>
     <div class="hintline">${S.hint?esc(hintOf(x.p)):'&nbsp;'}</div>
     <div class="row center">${SR?'<button class="btn pri" data-a="sayen">🎤 說出英文</button>':''}<button class="btn sm" data-a="hint">💡 提示</button></div>
     <div class="say" id="say">${SR?(S.tryMsg||''):'這個瀏覽器不支援語音辨識：先在心裡說出英文，再按「看答案」。'}</div>
     <button class="btn sm quiet" data-a="quiet">🤫 現在不方便說話（這次改看英文）</button>`;
  }else{
    front=`${head}<div class="en">${esc(x.p)}</div>
    <div><button class="ib" data-a="say" aria-label="發音">🔊</button><button class="ib" data-a="slow" aria-label="慢速">🐢</button></div>
    ${S.flip?`<div class="zh">${esc(x.zh)}</div>
     ${S.res?`<div class="say">🎤 你說的：${scoreLine(S.res)}</div>`:''}
     <div class="ex" style="text-align:left">${esc(x.ex)} <button class="ib" data-a="ex" aria-label="念例句">💬</button><button class="ib" data-a="exs" aria-label="慢速例句">🐢</button><br><small>${esc(x.exz)}</small></div>
     <div class="wd">${wordChips(x,x.p)}</div>
     <div><button class="btn sm" data-a="mic">🎤 跟著說</button><div class="say" id="say"></div></div>`
     :`<div class="tap">先想想中文意思，再按「看答案」</div>`}`;
  }
  const sug=S.res?(S.res.score>=80?'ok':'no'):'';
  el.innerHTML=`<div class="in">
   <div class="qhead"><button class="btn sm" id="stX">✕ 結束</button><span class="muted">剩 ${S.q.length} 張</span></div>
   <div class="fc" id="fc">${front}</div>
   ${S.flip?`<div class="grid2"><button class="btn big ${sug==='no'?'warn':''}" id="stNo">✗ 還不熟</button><button class="btn big ${sug==='no'?'':'pri'}" id="stOk">✓ 記住了</button></div>
     ${S.res?`<p class="muted center">${S.res.score>=80?'說得很好，建議按「✓ 記住了」。':'還不太熟，建議按「✗ 還不熟」，等一下會再出現。'}</p>`:''}`
     :`<div style="margin-top:12px"><button class="btn ${sp?'':'pri'} big" id="stFlip">看答案</button></div>`}
  </div>`;
  $('#stX').onclick=endStudy;
  $$('#fc [data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a;
    if(a==='say')speak(x.p);else if(a==='slow')speak(x.p,1);else if(a==='ex')speak(x.ex);else if(a==='exs')speak(x.ex,1);
    else if(a==='mic')listen(x.ex,$('#say'));
    else if(a==='hint'){S.hint=true;drawCard()}
    else if(a==='quiet'){stopRec();S.speak=false;S.hint=false;S.tryMsg='';S.res=null;drawCard();toast('這次先看英文想中文；下次複習還是會看中文說英文')}
    else if(a==='sayen'){const box=$('#say');box.textContent='🎤 請用英文說出來…';
      recognize().then(alts=>{if(!S||S.q[0]!==x.id)return;const r=scoreSpeech(x.p,alts);S.res=r;
        /* 80 分以上翻到答案；沒說對先不給答案：顯示聽到什麼、自動給提示，讓你再試一次 */
        if(r.score>=80){S.flip=true;S.tryMsg='';drawCard();speak(x.p)}
        else{S.hint=true;S.tryMsg=`💪 ${r.score} 分　聽到：${esc(r.heard||'（沒聽到）')}<br><small class="muted">看提示再說一次，或按「看答案」。</small>`;drawCard()}}).catch(e=>{if(e!=='cancelled')box.textContent=recErr(e)})}});
  if(!S.flip){$('#stFlip').onclick=()=>{S.flip=true;drawCard();speak(x.p)};if(isNew)speak(x.p)}
  else{$('#stOk').onclick=()=>answer(true);$('#stNo').onclick=()=>answer(false)}
}
function answer(ok){
  stopRec();
  const id=S.q.shift();S.flip=false;S.res=null;S.hint=false;S.tryMsg='';S.done++;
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
     <div class="row" style="margin-top:8px"><span class="muted" id="fcount"></span><button class="btn sm" id="flisten" style="margin-left:auto">🎧 播放這些</button><button class="btn sm" id="fstudy">▶ 練習這些</button></div></div>
     <div id="phRows"></div>`;
    $('#fq').oninput=e=>{F.q=e.target.value;F.shown=40;drawRows()};
    $$('#flv .chip').forEach(b=>b.onclick=()=>{F.lv=+b.dataset.lv;F.shown=40;$$('#flv .chip').forEach(c=>c.classList.toggle('on',c===b));drawRows()});
    $('#fc_').onchange=e=>{F.c=e.target.value;F.shown=40;drawRows()};
    $('#fst').onchange=e=>{F.st=e.target.value;F.shown=40;drawRows()};
    $('#flisten').onclick=()=>{const a=filtered();if(!a.length)return toast('這個範圍沒有片語');startListen(a.slice(0,100).map(x=>x.id),'片語清單')};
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
   ${hist.length?`<div class="card"><h2>最近的成績</h2>${hist.map(h=>`<div class="row"><span>${h.d}</span><span class="muted">${h.t?esc(h.t):h.lv.map(n=>LV[n-1].zh).join('、')}</span><b style="margin-left:auto">${h.ok}/${h.n}</b></div>`).join('')}</div>`:''}`;
  $$('#qlv .chip').forEach(b=>b.onclick=()=>{const n=+b.dataset.lv,i=QSET.lvs.indexOf(n);if(i<0)QSET.lvs.push(n);else if(QSET.lvs.length>1)QSET.lvs.splice(i,1);renderQuiz()});
  $$('#qtp .chip').forEach(b=>b.onclick=()=>{QSET.type=b.dataset.t;renderQuiz()});
  $$('#qn .chip').forEach(b=>b.onclick=()=>{QSET.n=+b.dataset.n;renderQuiz()});
  $('#qGo').onclick=startQuiz;
}
function startQuiz(){
  const pool=P.filter(x=>QSET.lvs.includes(x.lv));
  /* 先出學過的，再補未學的 */
  const learned=shuffle(pool.filter(x=>rec(x.id))),fresh=shuffle(pool.filter(x=>!rec(x.id)));
  runQuiz(learned.concat(fresh).slice(0,QSET.n),QSET.type,'');
}
/* 出題（測驗頁、📝 本週小考共用）：label＝成績紀錄顯示的名稱（例如「本週小考」） */
function runQuiz(items,type,label){
  const types=Object.keys(QT);
  openOverlay();
  Q={label,lvs:label?[...new Set(items.map(x=>x.lv))].sort():QSET.lvs.slice().sort(),items:shuffle(items).map((x,i)=>{let t=type==='mix'?types[i%types.length]:type;const cz=t==='cloze'?clozeOf(x):null;if(t==='cloze'&&!cz)t='zh';return{x,t,cz}}),i:0,ok:0,wrong:[]};
  drawQ();
}
function opts(x){
  const same=P.filter(y=>y.id!==x.id&&y.lv===x.lv&&y.zh!==x.zh&&y.p.toLowerCase()!==x.p.toLowerCase());
  const near=same.filter(y=>y.c===x.c);
  const pick=shuffle(near).slice(0,2);shuffle(same).forEach(y=>{if(pick.length<3&&!pick.includes(y))pick.push(y)});
  return shuffle([x,...pick]);
}
function drawQ(){
  const el=$('#study');
  if(Q.i>=Q.items.length){
    store.quiz.push(Object.assign({d:today(),lv:Q.lvs,n:Q.items.length,ok:Q.ok},Q.label?{t:Q.label}:{}));store.quiz=store.quiz.slice(-50);save();
    el.innerHTML=`<div class="in"><div class="card" style="text-align:center"><h2>${Q.label?esc(Q.label)+'結果':'測驗結果'}：${Q.ok} / ${Q.items.length}</h2>${Q.label?`<p>${Q.ok/Q.items.length>=0.8?'✅ 達到 80% 以上，這週的片語記得不錯！':'💪 還沒到 80%，把答錯的複習一下，週末再考一次。'}</p>`:''}
     ${Q.wrong.length?`<p class="muted">答錯的片語已排進今天的複習：</p>${Q.wrong.map(x=>`<p>${lvTag(x.lv)} <b>${esc(x.p)}</b> ${esc(x.zh)}</p>`).join('')}`:'<p>💯 全部答對！</p>'}
     <button class="btn pri big" id="qEnd">完成</button></div></div>`;
    $('#qEnd').onclick=()=>{Q=null;closeOverlay()};return}
  const it=Q.items[Q.i],x=it.x,o=opts(x);
  let ask='',lab=y=>esc(y.p);
  if(it.t==='en'){ask=`<div class="qtext">${esc(x.p)} <button class="ib" id="qSay">🔊</button></div>`;lab=y=>esc(y.zh)}
  else if(it.t==='zh'){ask=`<div class="qtext">${esc(x.zh)}</div>`}
  else if(it.t==='cloze'){ask=`<div class="qtext" style="font-size:1.1rem">${esc(it.cz)}</div><p class="muted">${esc(x.exz)}</p>`}
  else{ask=`<div class="qtext"><button class="btn" id="qSay">🔊 再聽一次</button></div>`}
  el.innerHTML=`<div class="in"><div class="qhead"><button class="btn sm" id="qX">✕ 結束</button><span class="muted">第 ${Q.i+1} / ${Q.items.length} 題・${QT[it.t]}</span></div>
   <div class="card">${lvTag(x.lv)}${ask}</div><div id="qOpts">${o.map(y=>`<button class="opt" data-id="${y.id}">${lab(y)}</button>`).join('')}</div><div id="qNext"></div></div>`;
  $('#qX').onclick=()=>{Q=null;closeOverlay()};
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
/* ---------- 8 日常對話 Role Play ----------
   🎧 聽整段：兩個角色輪流念。🎭 Role Play：選一個角色，對方的台詞 App 念，輪到你時按 🎤 說出來（看英文念／看提示說／只看中文說）。
   store.dlg[對話編號]={best 最佳平均分數, last 最後練習日, n 次數} */
let D=null;
const DIFF={en:'看英文念',hint:'看提示說',zh:'只看中文說'};
function renderDlg(){
  const pg=$('#pg-dlg'),best=id=>(store.dlg[id]||{}).best;
  pg.innerHTML=`<div class="card"><h2>🎭 日常對話</h2><p class="muted">${DLG.length} 段短對話。先「🎧 聽整段」，再選一個角色 Role Play：對方的台詞 App 會念，輪到你時按 🎤 說出來。平均 80 分以上算練好。</p></div>`+
   talkCard()+fuCard()+
   window.CATS.map(c=>{const ds=DLG.filter(d=>d.c===c.id);return ds.length?`<div class="card"><h2>${c.icon} ${c.zh}</h2>${ds.map(d=>{const b=best(d.id);return`<button class="dl" data-id="${d.id}">${lvTag(d.lv)} <b>${esc(d.t)}</b> <span class="muted">${esc(d.te)}</span><span class="dlst">${b==null?'未練習':(b>=80?'✅ ':'')+'最佳 '+b+' 分'}</span></button>`}).join('')}</div>`:''}).join('');
  $$('#pg-dlg .dl').forEach(b=>b.onclick=()=>openDlg(b.dataset.id));
  $$('#pg-dlg .tp').forEach(b=>b.onclick=()=>{const c=b.dataset.tc;openTalk(TALK.filter(t=>t.c===c).map(t=>t.id),talkTopic(c)[2])});
  $$('#pg-dlg .fut').forEach(b=>b.onclick=()=>openFu(+b.dataset.fi));
}
function openDlg(id){const d=DBYID[id];if(!d)return;openOverlay();D={d,mode:'view',me:0,i:-1,sc:[],tok:0,zh:true,res:null};drawDlg()}
const lineVoice=who=>who===0?{voice}:{voice:voice2||voice,pitch:voice2?1:1.25};
function drawDlg(){
  const d=D.d,el=$('#study'),role=D.mode==='role',diff=store.set.dlgDiff;
  const lines=d.l.map(([who,en,zh],i)=>{
    const mine=role&&who===D.me,cur=i===D.i,pending=role&&i>=D.i;
    let txt=esc(en);
    if(mine&&pending)txt=diff==='en'?esc(en):diff==='hint'?esc(hintOf(en)):'<span class="muted">（用英文說出來）</span>';
    else if(role&&who!==D.me&&i>D.i)txt='…';
    const sc=role&&D.sc[i]!=null?`<span class="badge ${D.sc[i]>=80?'good':''}">${D.sc[i]} 分</span>`:'';
    const hidden=role&&who!==D.me&&i>D.i;  /* 對方還沒說的台詞：英文和中文都先不顯示 */
    const showZh=!hidden&&(D.zh||(mine&&pending&&diff==='zh'));
    return`<div class="bub ${who?'br':'bl'} ${cur?'cur':''}" data-i="${i}"><small class="who">${esc(d.r[who])}${mine?'（你）':''}</small> ${sc}<div class="en">${txt} ${!pending||!role?`<button class="ib" data-a="line" data-i="${i}" aria-label="念這句">🔊</button>`:''}</div>${showZh?`<div class="zh">${esc(zh)}</div>`:''}</div>`}).join('');
  let panel='';
  if(role&&D.i>=0&&D.i<d.l.length&&d.l[D.i][0]===D.me){
    const [,pen,pzh]=d.l[D.i];
    panel=`<div class="turn"><b>輪到你（${esc(d.r[D.me])}）</b> <span class="muted">${DIFF[diff]}</span>
      <div class="prompt">${D.res?'':diff==='en'?esc(pen):diff==='hint'?esc(hintOf(pen)):esc(pzh)}</div>
      <div class="say" id="dSay">${D.res?scoreLine(D.res):''}</div>
      <div class="row center">${SR?`<button class="btn pri" id="dMic">🎤 ${D.res?'再說一次':'說出來'}</button>`:''}<button class="btn" id="dNext">${D.res||!SR?'下一句 ▶':'跳過'}</button></div>
      ${SR?'':'<p class="muted">這個瀏覽器不支援語音辨識：自己念出來，再按「下一句」。</p>'}</div>`;
  }
  const end=D.mode==='done'?(()=>{const v=D.sc.filter(x=>x!=null),avg=v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null;return`<div class="card center" id="dEnd"><h2>${avg==null?'練完了！':`🎉 完成！平均 ${avg} 分`}</h2><p class="muted">${avg==null?'':avg>=80?'說得很好！可以換角色再練一次。':'再練一次，或先「🎧 聽整段」跟著念。'}</p>${(()=>{const nd=avg!=null&&avg>=80?nextDlg():null;return nd&&nd.id!==d.id?`<p><button class="btn pri big" id="dNextDlg" data-id="${nd.id}">▶ 下一段：${esc(nd.t)}</button></p>`:''})()}<div class="row center"><button class="btn ${avg!=null&&avg>=80?'':'pri'}" id="dAgain">🔁 再練一次</button><button class="btn" id="dSwap">🔄 換角色</button><button class="btn" id="dBack">回列表</button></div></div>`})():'';
  el.innerHTML=`<div class="in">
   <div class="qhead"><button class="btn sm" id="dX">✕ 返回</button><span class="muted">${lvTag(d.lv)} ${CAT[d.c].icon} ${esc(CAT[d.c].zh)}</span></div>
   <div class="card"><h2>${esc(d.t)} <small class="muted">${esc(d.te)}</small></h2>
    <div class="row">${D.mode==='listen'||role?`<button class="btn" id="dStop">⏹ 停止</button>`:`<button class="btn" id="dListen">🎧 聽整段</button><button class="btn pri" id="dRole0">🎭 我演 ${esc(d.r[0])}</button><button class="btn pri" id="dRole1">🎭 我演 ${esc(d.r[1])}</button>`}</div>
    <div class="row" style="margin-top:8px"><label>輪到我時 <select id="dDiff">${Object.entries(DIFF).map(([k,v])=>`<option value="${k}" ${diff===k?'selected':''}>${v}</option>`).join('')}</select></label><label><input type="checkbox" id="dZh" ${D.zh?'checked':''}> 顯示中文</label><label><input type="checkbox" id="dAuto" ${store.set.dlgAuto?'checked':''}> 說對自動下一句</label></div></div>
   ${end}
   ${IOS&&D.mode==='view'?`<p class="muted small">${IOS_MUTE}</p>`:''}
   <div class="lines">${lines}</div>
   ${panel}
   ${d.ph.length?`<div class="card"><h2>本段用到的片語</h2><div class="chips">${d.ph.map(id=>`<button class="chip" data-ph="${id}">${esc(BYID[id].p)}</button>`).join('')}</div></div>`:''}
  </div>`;
  $('#dX').onclick=()=>{D=null;closeOverlay()};
  const on=(id,f)=>{const b=$('#'+id);if(b)b.onclick=f};
  on('dListen',playDlg);on('dRole0',()=>startRole(0));on('dRole1',()=>startRole(1));
  on('dStop',()=>{D.tok++;stopSpeak();stopRec();D.mode='view';D.i=-1;D.res=null;drawDlg()});
  on('dMic',dlgMic);on('dNext',dlgNext);
  on('dAgain',()=>startRole(D.me));on('dNextDlg',()=>openDlg($('#dNextDlg').dataset.id));on('dSwap',()=>startRole(1-D.me));on('dBack',()=>{D=null;closeOverlay();go('dlg')});
  $('#dDiff').onchange=e=>{store.set.dlgDiff=e.target.value;save();drawDlg()};
  $('#dZh').onchange=e=>{D.zh=e.target.checked;drawDlg()};
  $('#dAuto').onchange=e=>{store.set.dlgAuto=e.target.checked;save()};
  $$('#study [data-a="line"]').forEach(b=>b.onclick=()=>{const [who,en]=d.l[+b.dataset.i];stopSpeak();speakP(en,lineVoice(who))});
  $$('#study [data-ph]').forEach(b=>b.onclick=()=>{const x=BYID[+b.dataset.ph];speak(x.p);toast(`${x.p}：${x.zh}`,3000)});
  const c=$('#study .bub.cur');if(c&&c.scrollIntoView)c.scrollIntoView({block:'center',behavior:'smooth'});
}
async function playDlg(){
  const tok=++D.tok;D.mode='listen';
  for(let i=0;i<D.d.l.length;i++){if(!D||tok!==D.tok)return;D.i=i;drawDlg();const [who,en]=D.d.l[i];await speakP(en,lineVoice(who));await sleep(350)}
  if(D&&tok===D.tok){D.mode='view';D.i=-1;drawDlg();addPractice(1)}
}
function startRole(me){D.tok++;stopSpeak();stopRec();Object.assign(D,{mode:'role',me,i:0,sc:[],res:null});roleStep()}
/* 對方的台詞自動念，念完換下一句；輪到你時停下來等 🎤 */
async function roleStep(){
  const tok=D.tok;
  while(D&&tok===D.tok&&D.i<D.d.l.length&&D.d.l[D.i][0]!==D.me){drawDlg();const [who,en]=D.d.l[D.i];await speakP(en,lineVoice(who));if(!D||tok!==D.tok)return;await sleep(300);D.i++}
  if(!D||tok!==D.tok)return;
  if(D.i>=D.d.l.length)return finishRole();
  D.res=null;drawDlg();
}
function dlgMic(){
  const [,en]=D.d.l[D.i],i=D.i,tok=D.tok,box=$('#dSay');box.textContent='🎤 請說…';
  recognize().then(alts=>{if(!D||tok!==D.tok||D.i!==i)return;D.res=scoreSpeech(en,alts,D.d.r);D.sc[i]=D.res.score;drawDlg();
    /* 80 分以上：1.2 秒後自動換下一句（像真的對話一樣接下去） */
    if(D.res.score>=80&&store.set.dlgAuto)setTimeout(()=>{if(D&&tok===D.tok&&D.i===i&&D.res)dlgNext()},1200)}).catch(e=>{const b=$('#dSay');if(e!=='cancelled'&&b&&D&&tok===D.tok&&D.i===i)b.textContent=recErr(e)});
}
function dlgNext(){stopRec();D.res=null;D.i++;roleStep()}
function finishRole(){
  const v=D.sc.filter(x=>x!=null),id=D.d.id;D.mode='done';D.i=-1;
  if(v.length){const avg=Math.round(v.reduce((a,b)=>a+b,0)/v.length),r=store.dlg[id]||{best:0,n:0};store.dlg[id]={best:Math.max(r.best||0,avg),last:today(),n:(r.n||0)+1}}
  addPractice(Math.max(1,v.length));drawDlg();
}
/* ---------- 8b 🎙️ 開口說 ----------
   用自己的話回答常見問題（每題最多 1 分鐘，可以改 30 秒–2 分鐘）。語音辨識連續聽寫，中途停了會自動接著聽；
   iPhone 有時不能自動接上，會停下來讓你按「🎤 繼續說」。說完顯示：說了幾秒、幾個字、用到哪些 App 裡的片語、範例回答。
   題目資料（data.js 的 TALK）：ph 提示片語、nx 這題不算的片語（同字不同義）、x 補充說法（不是片語卡）、tip 小提醒。
   store.talk[題目編號]={n 次數, best 最多字數, last 最後練習日}
   store.talkLog=[{d 日期, id 題目, sec 秒, w 字數, ph 用到的片語, tx 說的內容（只存自我介紹，檢查點比較用）}]（最多 80 筆，自我介紹全部保留） */
const TALK=window.TALK||[],TBYID=Object.fromEntries(TALK.map(t=>[t.id,t]));
const TALK_TOPICS=[['intro','🙋','自我介紹'],...['greet','polite','feel','food','plan','travel','phone','opinion','work','verbs','chat'].filter(c=>CAT[c]).map(c=>[c,CAT[c].icon,CAT[c].zh])];
const talkTopic=c=>TALK_TOPICS.find(x=>x[0]===c)||[c,'🎙️',''];
const mmss=s=>`${Math.floor(s/60)}:${pad(Math.floor(s%60))}`;
let T=null;
function talkCard(){
  if(!TALK.length)return'';
  const done=TALK.filter(t=>store.talk[t.id]).length;
  return`<div class="card" id="talkCard"><h2>🎙️ 開口說</h2><p class="muted">用自己的話回答常見問題，每題最多 1 分鐘。說完會告訴你說了幾個字、用到哪些 App 裡的片語；不知道怎麼說時，先看範例回答。（練過 ${done} / ${TALK.length} 題）</p>
   <div class="tgrid">${TALK_TOPICS.map(([c,ic,zh])=>{const ts=TALK.filter(t=>t.c===c);if(!ts.length)return'';const n=ts.filter(t=>store.talk[t.id]).length;return`<button class="tp" data-tc="${c}"><span>${ic} ${esc(zh)}</span><small class="muted">${n===ts.length?'✅ ':''}${n}/${ts.length}</small></button>`}).join('')}</div></div>`;
}
/* 今日頁建議：還沒練過的題目（自我介紹優先），都練過就隨機 5 題 */
function nextTalk(){
  for(const [c,,zh] of TALK_TOPICS){const ts=TALK.filter(t=>t.c===c&&!store.talk[t.id]);if(ts.length)return[ts.slice(0,5).map(t=>t.id),zh]}
  return[shuffle(TALK).slice(0,5).map(t=>t.id),'隨機 5 題'];
}
function openTalk(ids,title){
  ids=ids.filter(id=>TBYID[id]);if(!ids.length)return toast('沒有可以練的題目');
  openOverlay();T={ids,i:0,title,tok:0,st:'ready',sum:[],msg:''};drawTalk();speakP(TBYID[ids[0]].q);
}
const talkText=()=>[T.pf,T.sf,T.si].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
const talkNow=()=>T.el+(T.st==='rec'?(Date.now()-T.t0)/1000:0);
const talkLive=()=>{const a=[T.pf,T.sf].filter(Boolean).join(' ');return a||T.si?`${esc(a)} <span class="muted">${esc(T.si||'')}</span>`:'<span class="muted">（開始說吧，說的話會出現在這裡）</span>'};
function drawTalk(){
  const el=$('#study');
  if(T.st==='end')return drawTalkEnd();
  const t=TBYID[T.ids[T.i]],[,ic,tz]=talkTopic(t.c),lim=store.set.talkSec,st=T.st;
  const chips=(ids,cls)=>ids.map(id=>`<button class="chip ${cls||''}" data-ph="${id}">${esc(BYID[id].p)}</button>`).join('');
  /* 補充說法：範例回答裡不是 540 個片語卡的說法，只顯示文字，不連到片語卡 */
  const extra=()=>t.x&&t.x.length?`<p class="muted small">範例回答裡的補充說法（不是片語卡）：</p><div class="tkx">${t.x.map(([e,z])=>`<span class="xp"><b>${esc(e)}</b> ${esc(z)}</span>`).join('')}</div>`:'';
  const model=open=>`<details class="tkm"${open?' open':''}><summary>💡 範例回答</summary><p>${esc(t.a)} <button class="ib" data-a="sayA" aria-label="念範例回答">🔊</button></p><p class="muted">${esc(t.az)}</p>${t.tip?`<p class="tktip small">📝 ${esc(t.tip)}</p>`:''}</details>`;
  let body='';
  if(st==='ready'){
    body=`${T.msg?`<p class="tkmsg">${esc(T.msg)}</p>`:''}
     <div class="row center"><button class="btn pri big" id="tkGo">${SR?'🎤 開始說':'⏱ 開始計時'}</button></div>
     <div class="row center small"><label>最多 <select id="tkSec">${[30,60,90,120].map(v=>`<option value="${v}" ${lim===v?'selected':''}>${v<60?v+' 秒':v/60+' 分鐘'}</option>`).join('')}</select></label></div>
     <p class="muted small">${SR?'想到什麼就說，不用停下來等；說不出來時，先看下面的範例回答。':'這個瀏覽器不支援語音辨識：可以自己計時說一說，再看範例回答對照。'}</p>${IOS&&SR?'<p class="muted small">iPhone 如果沒有反應：設定 › 一般 › 鍵盤 › 打開「啟用聽寫」。</p>':''}
     <h2>可以用的片語</h2><div class="chips">${chips(t.ph)}</div>${extra()}${model(false)}`;
  }else if(st==='rec'||st==='paused'||st==='finishing'){
    const sec=talkNow();
    body=`<div class="tktime"><b id="tkClock">${mmss(sec)}</b> / ${mmss(lim)}</div><div class="bar"><i id="tkBar" style="width:${Math.min(100,sec/lim*100)}%"></i></div>
     ${SR?`<div class="tklive" id="tkLive">${talkLive()}</div>`:'<p class="muted">自己說說看，說完按「說完了」。</p>'}
     ${st==='paused'?`<p class="tkmsg">⏸ 語音辨識停了${T.err&&T.fresh?`：${esc(recErr(T.err))}`:T.err==='network'?'（網路不穩）':''}。按「🎤 繼續說」接著說，或按「說完了」看結果。</p>`:''}
     <div class="row center">${st==='paused'?'<button class="btn pri" id="tkResume">🎤 繼續說</button>':''}<button class="btn big ${st==='paused'?'':'pri'}" id="tkStop" ${st==='finishing'?'disabled':''}>■ 說完了</button></div>
     <h2 class="tkh">可以用的片語</h2><div class="chips">${chips(t.ph)}</div>${extra()}`;
  }else{
    const r=T.res,sug=t.ph.filter(id=>!r.ph.includes(id)),last=T.i>=T.ids.length-1;
    body=(SR&&!r.w?`<h2>🤔 沒有聽到你說話</h2><p class="muted">靠近手機、說大聲一點，再按「🔁 再說一次」。${IOS?'iPhone 請確認已經打開「啟用聽寫」。':''}</p>`
     :`<h2>👏 說完了！</h2><div class="kpis"><div><b>${r.sec}</b><span>秒</span></div>${SR?`<div><b id="tkW">${r.w}</b><span>個字</span></div><div><b>${r.ph.length}</b><span>用到的片語</span></div>`:''}</div>
      ${r.wpm?`<p class="muted small">大約每分鐘 ${r.wpm} 個字。</p>`:''}
      ${r.prev?`<p class="muted small">上次（${md(r.prev.d)}）說了 ${r.prev.w} 個字${r.w>r.prev.w?`，這次多了 ${r.w-r.prev.w} 個 👍`:''}。</p>`:''}
      ${r.ph.length?`<p>用到的片語：</p><div class="chips">${chips(r.ph,'on')}</div>`:''}
      ${sug.length?`<p class="muted">下次可以試著用：</p><div class="chips">${chips(sug)}</div>`:''}${extra()}
      ${r.tx?`<details><summary>你說的內容</summary><p class="tklive">${esc(r.tx)}</p></details>`:''}`)
     +model(true)
     +`<div class="row center"><button class="btn" id="tkAgain">🔁 再說一次</button>${last?'<button class="btn pri" id="tkFin">完成</button>':'<button class="btn pri" id="tkNext">下一題 ▶</button>'}</div>`;
  }
  el.innerHTML=`<div class="in">
   <div class="qhead"><button class="btn sm" id="tkX">✕ 結束</button><span class="muted">🎙️ ${esc(T.title)}${T.ids.length>1?`・第 ${T.i+1} / ${T.ids.length} 題`:''}</span></div>
   <div class="card"><div class="muted small">${ic} ${esc(tz)}</div><div class="qtext tkq">${esc(t.q)} <button class="ib" data-a="sayQ" aria-label="念題目">🔊</button></div><div class="muted">${esc(t.qz)}</div></div>
   <div class="card">${body}</div></div>`;
  const on=(id,f)=>{const b=$('#'+id);if(b)b.onclick=f};
  on('tkX',()=>{closeOverlay();T=null});
  on('tkGo',talkStart);on('tkStop',talkStop);on('tkResume',talkResume);
  on('tkAgain',()=>{T.st='ready';T.res=null;T.msg='';drawTalk()});
  on('tkNext',()=>{T.i++;T.st='ready';T.res=null;T.msg='';drawTalk();speakP(TBYID[T.ids[T.i]].q)});
  on('tkFin',()=>{if(T.ids.length>1){T.st='end';drawTalk()}else{closeOverlay();T=null}});
  const sel=$('#tkSec');if(sel)sel.onchange=e=>{store.set.talkSec=+e.target.value;save()};
  $$('#study [data-a="sayQ"]').forEach(b=>b.onclick=()=>{if(T.st==='rec')return;stopSpeak();speakP(t.q)});
  $$('#study [data-a="sayA"]').forEach(b=>b.onclick=()=>{stopSpeak();speakP(t.a)});
  /* 說話中點片語：只顯示中文，不念出來（免得被麥克風收進去） */
  $$('#study [data-ph]').forEach(b=>b.onclick=()=>{const x=BYID[+b.dataset.ph];if(T.st!=='rec')speak(x.p);toast(`${x.p}：${x.zh}`,3000)});
}
function talkStart(){
  stopSpeak();clearInterval(T.timer);
  Object.assign(T,{st:'rec',pf:'',sf:'',si:'',el:0,t0:Date.now(),err:'',msg:'',res:null,r:null});T.tok++;
  drawTalk();
  if(SR)talkRec();
  if(T.st==='rec')T.timer=setInterval(talkTick,250);
}
function talkTick(){
  if(!T||T.st!=='rec')return;
  const sec=talkNow(),lim=store.set.talkSec,c=$('#tkClock'),b=$('#tkBar');
  if(c)c.textContent=mmss(sec);if(b)b.style.width=Math.min(100,sec/lim*100)+'%';
  if(sec>=lim)talkStop();
}
/* 一次辨識：continuous＝連續聽寫；結束（停頓太久、瀏覽器自己停）時還有時間就自動再開一次（auto）。
   fresh＝你按按鈕開始的這一次還沒聽到任何字：這時出錯才顯示設定說明（自動接上失敗只要按「繼續說」） */
function talkRec(auto){
  const tok=T.tok,r=new SR();r.lang='en-US';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
  T.r=r;recNow=r;T.fresh=!auto;
  const mine=()=>T&&tok===T.tok&&T.r===r;
  r.onresult=e=>{if(!mine())return;let f='',n='';for(let i=0;i<e.results.length;i++){const x=e.results[i],s=((x[0]&&x[0].transcript)||'').trim();if(!s)continue;if(x.isFinal)f+=' '+s;else n+=' '+s}
    T.sf=f.trim();T.si=n.trim();T.fresh=false;const lv=$('#tkLive');if(lv)lv.innerHTML=talkLive()};
  r.onerror=e=>{if(!mine())return;const er=(e&&e.error)||'error';if(er!=='no-speech'&&er!=='aborted')T.err=er};
  r.onend=()=>{if(!mine())return;T.pf=talkText();T.sf=T.si='';T.r=null;if(recNow===r)recNow=null;
    if(T.st==='finishing')return talkShow();
    if(T.st!=='rec')return;
    if(T.err)return T.pf?talkPause():talkFail(T.err);
    if(talkNow()<store.set.talkSec-0.5)talkRec(true);else talkStop();
  };
  try{r.start()}catch(x){T.r=null;if(recNow===r)recNow=null;if(T.pf)talkPause();else talkFail('busy')}
}
function talkPause(){T.el=talkNow();T.st='paused';clearInterval(T.timer);drawTalk()}
function talkResume(){T.err='';T.st='rec';T.t0=Date.now();T.tok++;drawTalk();talkRec();if(T.st==='rec')T.timer=setInterval(talkTick,250)}
function talkFail(e){clearInterval(T.timer);stopRec();T.st='ready';T.msg=recErr(e);drawTalk()}
function talkStop(){
  if(!T||(T.st!=='rec'&&T.st!=='paused'))return;
  if(T.st==='rec')T.el=talkNow();
  clearInterval(T.timer);
  const r=T.r;if(!r)return talkShow();
  T.st='finishing';drawTalk();const tok=T.tok;
  try{r.stop()}catch(x){}
  /* 有些瀏覽器停了不會通知：1.5 秒後直接用目前聽到的內容 */
  setTimeout(()=>{if(!T||T.tok!==tok||T.st!=='finishing')return;if(T.r===r){T.pf=talkText();T.sf=T.si='';T.r=null;try{r.abort()}catch(x){}if(recNow===r)recNow=null}talkShow()},1500);
}
function talkShow(){
  clearInterval(T.timer);
  /* nx：這題同字不同義的片語卡（例如這題的 feel better 是「覺得好多了」，不是 Feel better. 祝早日康復），不算你用到 */
  const t=TBYID[T.ids[T.i]],tx=SR?talkText():'',w=words(tx).length,sec=Math.max(1,Math.round(T.el)),ph=findPhrases(tx).filter(id=>!(t.nx||[]).includes(id));
  const prev=store.talkLog.filter(x=>x.id===t.id).pop();
  T.res={tx,w,sec,ph,wpm:sec>=10&&w?Math.round(w/sec*60):0,prev:prev&&prev.w?prev:null};T.st='done';
  if(w||!SR){
    const o=store.talk[t.id]||{n:0,best:0};store.talk[t.id]={n:o.n+1,best:Math.max(o.best||0,w),last:today()};
    if(w){const e={d:today(),id:t.id,sec,w,ph};if(t.c==='intro')e.tx=tx.slice(0,1500);store.talkLog.push(e);
      const lg=store.talkLog;while(lg.length>80){const i=lg.findIndex(x=>!x.tx);if(i<0)break;lg.splice(i,1)}}
    T.sum.push({sec,w,ph});addPractice(1);save();
  }
  drawTalk();
}
/* 連續好幾題：最後顯示總共說了多久、幾個字、用到哪些片語 */
function drawTalkEnd(){
  const s=T.sum,sec=s.reduce((a,x)=>a+x.sec,0),w=s.reduce((a,x)=>a+x.w,0),ph=[...new Set(s.flatMap(x=>x.ph))];
  $('#study').innerHTML=`<div class="in"><div class="card center"><h2>🎉 ${esc(T.title)}：完成 ${s.length} 題</h2>
   <div class="kpis"><div><b>${mmss(sec)}</b><span>總共說了</span></div><div><b>${w}</b><span>個字</span></div><div><b>${ph.length}</b><span>用到的片語</span></div></div>
   ${ph.length?`<p></p><div class="chips">${ph.map(id=>`<button class="chip on" data-ph="${id}">${esc(BYID[id].p)}</button>`).join('')}</div>`:''}
   <p class="muted">${sec>=240?'差不多是 5 分鐘的聊天了，很棒！':'每題都說滿 1 分鐘，5 題就是 5 分鐘的聊天。'}</p>
   <div class="row center"><button class="btn" id="tkRe">🔁 再練一次</button><button class="btn pri" id="tkDone">結束</button></div></div></div>`;
  $('#tkRe').onclick=()=>{Object.assign(T,{i:0,sum:[],st:'ready',res:null,msg:''});drawTalk();speakP(TBYID[T.ids[0]].q)};
  $('#tkDone').onclick=()=>{closeOverlay();T=null};
  $$('#study [data-ph]').forEach(b=>b.onclick=()=>{const x=BYID[+b.dataset.ph];speak(x.p);toast(`${x.p}：${x.zh}`,3000)});
}
/* ---------- 8c 💬 追問模式 ----------
   回答一題（🎤 說或直接打字，送出前都能改）→ App 依照你回答裡的關鍵字，用固定規則挑一句英文追問 → 再回答一次，完成這一輪。
   全部在這支手機上用固定規則判斷：不連網、沒有 AI、不打分數；回答不存進學習紀錄或備份（只在畫面上，關掉就沒了）。
   題目用 🎙️ 開口說裡現有的 5 題（編號見 FU_TOPICS），題目文字從 data.js 的 TALK 拿，不另外改。
   規則 [編號, 優先順序, 關鍵字, 英文追問, 中文]（關鍵字比對前先把縮寫展開、轉小寫）：
   - 回答先切成小段（標點、and/but/so/because/then、句中新的 I/we/it 開頭），沒有標點的語音辨識結果也能切開；
   - 同一小段裡，關鍵字前面有 not/never/no 的不算（I didn't go hiking），有 want/plan/going to/maybe 這類「想做但沒做」的也不算；
   - 對到的規則取優先順序最高的：只有一條 → 用它；同時有兩條以上（兩件不同的事）→ 用這題的「哪一個」追問（m）；
   - 只對到否定或沒做的 → 這題的「那你做了什麼」追問（ins）；都沒對到 → Can you tell me a little more?
   - 規則第 6 欄＝本身就帶否定的說法（not feeling well、nothing much），不做否定檢查；第 7 欄＝提到兩樣以上（例如兩種食物）時改問的話。 */
const FU_MAX=300;
const FU_GENERIC=['Can you tell me a little more?','可以多說一點嗎？'];
const FU_W={
  /* watch：照顧人或寵物（watched my little brother）不算看節目 */
  watch:"watch(?:ed|ing|es)?(?! (?:my|his|her|our|their|the|a) (?:little |baby |younger |older |big |new )?(?:brothers?|sisters?|sons?|daughters?|kids?|children|baby|babies|dogs?|cats?|nephews?|nieces?|cousins?)\\b)|saw a movie|saw a film|movies?|films?|netflix|youtube|tv|dramas?|series",
  /* hike：要明確說去爬山（went hiking、hiked、like to hike、only「Hiking.」），只提到山或爬山影片不算 */
  hike:"hike|hiked|hikes|(?:went|go|goes|going|gone) hiking|(?:like|likes|liked|love|loves|loved|enjoy|enjoys|enjoyed) (?:going )?hiking|mountain climbing|(?:climb|climbed|climbing) (?:a |the |some )?mountains?|^hiking(?= with| at| in| on| near| around|$)",
  sport:"gym|work out|worked out|working out|workout|exercise|exercised|exercising|run(?! errands| into)|ran(?! errands| into)|running|jog|jogged|jogging|swim|swam|swimming|yoga|bike|biked|biking|bicycle|cycling|basketball|badminton|baseball|tennis|soccer|football|volleyball|golf|ping pong",
  eat:"ate|eat|eats|eating|dinner|lunch|brunch|breakfast|restaurants?|hot pot|bbq|barbecue|night market|food",
  cook:"cook|cooked|cooking|cooks|bake|baked|baking|made dinner|made lunch|made breakfast",
  shop:"shop|shopped|shopping|mall|bought|buy|department store|costco|ikea",
  game:"video games?|computer games?|mobile games?|phone games?|board games?|online games?|played games|play games|gaming",
  read:"read|reading|books?|novels?|comics?|manga",
  music:"music|songs?|sing|sang|singing|karaoke|ktv|concerts?|guitar|piano",
  clean:"clean|cleaned|cleaning|laundry|housework|chores|did the dishes|tidy|tidied",
  study:"study|studied|studying|homework|class|classes|lessons?|exam",
  work:"work(?! out)|worked(?! out)|working(?! out)|overtime|office|job|shift",
  people:"friends?|family|parents|mom|dad|mother|father|wife|husband|girlfriend|boyfriend|kids|children|son|daughter|brother|sister|grandma|grandmother|grandpa|grandparents|cousins?|classmates?|hung out|hang out|hanging out|met up|meet up",
  outing:"(?:went|go|goes) to (?!work|school|the office|bed|sleep|class|the hospital|the doctor)[a-z]+|went out|go out|went [a-z]+ing|trips?|travel|traveled|travelled|traveling|beach|park|zoo|museum|festival|temple|visit(?:ed)?(?! (?:my|our|his|her|their) )",
  home:"home|stayed in|stay in",
  rest:"sleep|slept|sleeping|nap|napped|rest|rested|resting|relax|relaxed|relaxing|chill|chilled|chilling|took it easy|take it easy|lazy",
  busy:"busy|hectic",
  nothing:"nothing|not much|not do anything|not do much|nothing special|nothing much"
};
const FU_TOPICS=[
 {id:'t-greet-2',ic:'🗓️',zh:'週末過得如何',past:true,back:['How about you? How was your weekend?','那你呢？週末過得怎麼樣？'],
  m:['Which part did you enjoy the most?','你最喜歡哪個部分？'],ins:['Oh, what did you do instead?','喔，那你做了什麼？'],r:[
  ['sick',13,"sick|ill|fever|flu|a cold|headache|stomachache|hospital|doctor|covid|hurt|injured",'Oh no. Are you feeling better now?','喔不，你現在好一點了嗎？',"not feel(?:ing)? (?:well|good|great)"],
  ['cook',12,FU_W.cook,'What did you cook?','你煮了什麼？'],
  ['game',12,FU_W.game,'What game did you play?','你玩了什麼遊戲？'],
  ['watch',11,FU_W.watch,'What did you watch?','你看了什麼？'],
  ['hike',11,FU_W.hike,'Where did you go hiking?','你去哪裡爬山？'],
  ['eat',11,FU_W.eat,'What did you eat?','你吃了什麼？'],
  ['shop',11,FU_W.shop,'What did you buy?','你買了什麼？'],
  ['sport',11,FU_W.sport,'How did you feel afterward?','做完之後感覺怎麼樣？'],
  ['read',11,FU_W.read,'What was it about?','內容是在講什麼？'],
  ['clean',11,FU_W.clean,'Did you get everything done?','你都弄完了嗎？'],
  ['study',10,FU_W.study,'How long did you study?','你讀了多久？'],
  ['outing',9,FU_W.outing,'What was the best part?','最棒的是什麼？'],
  ['people',8,FU_W.people,'What did you do together?','你們一起做了什麼？'],
  ['work',8,FU_W.work,'Did you get any time to relax?','你有時間放鬆一下嗎？'],
  ['home',7,FU_W.home,'What did you do at home?','你在家做了什麼？'],
  ['rest',6,FU_W.rest,'That sounds relaxing. Did you do anything else?','聽起來很放鬆。你還有做別的事嗎？'],
  ['busy',5,FU_W.busy,'What kept you so busy?','你在忙什麼？'],
  ['rain',4,"rain|rained|raining|rainy|typhoon|storm",'Oh no. So what did you do?','喔不，那你做了什麼？'],
  ['nothing',3,null,'Sounds like a quiet weekend. Did you get some rest?','聽起來是個安靜的週末。你有好好休息嗎？',FU_W.nothing],
  ['bad',2,"bad|terrible|boring|bored|awful|tiring|tired|stressful|exhausting|sad",'Oh no. What happened?','喔不，發生什麼事了？',"not (?:good|great|fun|nice|so good|very good)"],
  ['good',1,"good|great|nice|fun|awesome|amazing|wonderful|fantastic|fine|okay|ok|alright|perfect|cool|excellent",'Nice! What did you do?','不錯喔！你做了什麼？',"not bad"]]},
 {id:'t-food-1',ic:'🍜',zh:'最喜歡的食物',intent:false,back:['How about you? What do you like to eat?','那你呢？你喜歡吃什麼？'],
  m:['Which one do you like the most?','你最喜歡哪一個？'],ins:['So what do you like to eat?','那你喜歡吃什麼？'],r:[
  ['family',13,"mom|mother|mum|grandma|grandmother|dad|father",'What makes it so special?','它特別在哪裡？'],
  ['cook',12,"cook|cooking|cooked|homemade|bake|baking",'What do you like to cook?','你喜歡煮什麼？'],
  ['sweet',11,"desserts?|cakes?|ice cream|chocolate|sweets?|bubble tea|boba|cookies|candy|pudding|donuts?",'Do you have a sweet tooth?','你很愛吃甜食嗎？'],
  ['spicy',11,"spicy|mala|chili|chilli|hot sauce",'How spicy do you like it?','你喜歡多辣？'],
  ['healthy',11,"vegetables?|veggies|salads?|fruits?|healthy|vegetarian|vegan",'Do you try to eat healthy?','你會盡量吃得健康嗎？'],
  ['dish',10,"beef noodle soup|braised pork rice|fried chicken|fried rice|stinky tofu|xiao long bao|hot pot|street food|noodles?|ramen|rice|dumplings?|sushi|sashimi|pizza|burgers?|hamburgers?|steak|curry|pasta|spaghetti|sandwich(?:es)?|bento|soup|chicken|beef|pork|fish|seafood|shrimp|eggs?|bread|tacos?|bbq|barbecue|kimchi|pho|dim sum|fries",'How often do you eat it?','你多久吃一次？',null,['Which one do you like the most?','你最喜歡哪一個？']],
  ['cuisine',9,"japanese|korean|thai|italian|chinese|taiwanese|mexican|indian|vietnamese|french|american",'Do you have a favorite restaurant for it?','你有最喜歡的餐廳嗎？'],
  ['any',8,"anything","Is there anything you don't eat?",'有什麼東西是你不吃的嗎？',"everything|not picky|all kinds of food"]]},
 {id:'t-travel-1',ic:'🚌',zh:'怎麼去上班上學',back:['How about you? How do you get to work?','那你呢？你怎麼去上班？'],
  m:['How long does the whole trip take?','整趟要多久？'],ins:['So how do you usually get there?','那你通常怎麼去？'],r:[
  ['wfh',12,"work from home|working from home|work at home|work remotely|remote",'Do you like working from home?','你喜歡在家工作嗎？'],
  ['mrt',10,"mrt|metro|subway|train|trains|hsr|high speed rail",'Is it crowded in the morning?','早上很擠嗎？'],
  ['bus',10,"bus|buses",'Is the bus usually on time?','公車通常準時嗎？'],
  ['scooter',10,"scooter|motorcycle|motorbike|moped",'How long does the ride take?','騎過去要多久？'],
  ['bike',10,"bike|bicycle|cycle|cycling|youbike|ubike",'Do you ride when it rains, too?','下雨天也騎嗎？'],
  ['car',10,"drive|drives|driving|drove|car",'Is there a lot of traffic?','路上車多嗎？'],
  ['walk',10,"walk|walks|walking|on foot",'How long does it take to walk there?','走過去要多久？'],
  ['taxi',10,"taxi|taxis|uber|cab",'Do you take a taxi every day?','你每天都搭計程車嗎？'],
  ['time',2,"minutes?|hours?|far|close|near|nearby",'How do you get there?','你怎麼去？']]},
 {id:'t-verbs-2',ic:'🎮',zh:'週末喜歡做什麼',back:['How about you? What do you like to do on weekends?','那你呢？你週末喜歡做什麼？'],
  m:['Which one do you enjoy the most?','你最喜歡哪一個？'],ins:['So what do you like to do?','那你喜歡做什麼？'],r:[
  ['cook',12,FU_W.cook,'What do you like to cook?','你喜歡煮什麼？'],
  ['game',12,FU_W.game,'What games do you play?','你玩什麼遊戲？'],
  ['watch',11,FU_W.watch,'What do you like to watch?','你喜歡看什麼？'],
  ['hike',11,FU_W.hike,'Where do you like to go hiking?','你喜歡去哪裡爬山？'],
  ['eat',11,FU_W.eat,"What's your favorite place to eat?",'你最喜歡去哪裡吃？'],
  ['shop',11,FU_W.shop,'What do you usually buy?','你通常買什麼？'],
  ['sport',11,FU_W.sport,'How often do you do that?','你多久做一次？'],
  ['read',11,FU_W.read,'What kind of books do you like?','你喜歡哪一類的書？'],
  ['music',11,FU_W.music,'What kind of music do you like?','你喜歡哪一類的音樂？'],
  ['clean',11,FU_W.clean,'Do you do that every weekend?','你每個週末都這樣做嗎？'],
  ['study',10,FU_W.study,'How long do you study each time?','你每次讀多久？'],
  ['outing',9,FU_W.outing,'How often do you go?','你多久去一次？'],
  ['people',8,FU_W.people,'What do you usually do together?','你們通常一起做什麼？'],
  ['work',8,FU_W.work,'Do you still get some time to relax?','你還是有時間放鬆嗎？'],
  ['home',7,FU_W.home,'What do you like to do at home?','你在家喜歡做什麼？'],
  ['rest',6,FU_W.rest,'That sounds relaxing. What else do you like to do?','聽起來很放鬆。你還喜歡做什麼？'],
  ['busy',5,FU_W.busy,'What keeps you so busy?','你在忙什麼？'],
  ['nothing',3,null,"That's okay. What do you do to relax?",'沒關係。你都怎麼放鬆？',FU_W.nothing]]},
 {id:'t-verbs-1',ic:'☀️',zh:'早上做什麼',back:['How about you? What do you do in the morning?','那你呢？你早上都做什麼？'],
  m:['Do you ever feel rushed in the morning?','你早上會覺得很趕嗎？'],ins:['So what do you usually do first?','那你通常先做什麼？'],r:[
  ['sport',11,FU_W.sport,'How long do you exercise?','你運動多久？'],
  ['breakfast',10,"breakfast|eat|eats|ate|eating|toast|eggs?|sandwich|grab a bite|cereal|oatmeal",'Do you eat breakfast at home or on the way?','你在家吃早餐還是在路上吃？'],
  ['coffee',9,"coffee|tea|latte",'Do you make it yourself or buy it?','你自己泡還是用買的？'],
  ['phone',8,"phone|email|emails|messages|news|social media|instagram|facebook",'What do you usually check first?','你通常先看什麼？'],
  ['ready',7,"shower|brush my teeth|brush teeth|wash my face|wash up|get dressed|put on|makeup|get ready",'How long does it take you to get ready?','你準備出門要花多久？'],
  ['late',6,"sleep in|sleep late|stay in bed",'What time do you usually get up?','你通常幾點起床？'],
  ['wake',5,"wake up|woke up|get up|got up|alarm|early|o clock|[0-9]{1,2}|five|six|seven|eight|nine",'Is it hard for you to get up in the morning?','你早上很難起床嗎？'],
  ['leave',4,"go to work|go to school|leave home|leave for work|leave the house|commute",'What time do you leave home?','你幾點出門？']]}
];
/* 否定：同一小段裡出現在關鍵字前面。想做但沒做：過去的事（週末）只有「本來想、本來打算」才問「那你做了什麼」，
   講以後的事（going to、next weekend）只算提到、不當成做過；平常習慣的題目，「想、打算、以前」都算沒做 */
const FU_NEG=/\b(?:not|never|no|nobody|without|skip|skipped|skipping)\b/;
const FU_UNDONE=/\b(?:wanted|planned|hoped|was going to|were going to|supposed|almost|tried to|wish|wished)\b/;
const FU_LATER=/\b(?:want|wanna|plan|planning|hope|hoping|going to|gonna|would|might|maybe|should|will|next|tomorrow|tonight|someday)\b/;
const FU_WISH=/\b(?:want|wanted|wanna|plan|planned|planning|hope|hoped|wish|wished|going to|gonna|will|someday|tomorrow|next|try to|trying to|tried to|used to)\b/;
const FU_FILL=new Set(['um','uh','uhm','umm','hmm','hm','er','erm','ah','oh','huh','mm','eh','well','so','like']);
const FU_CONTR={"n't":' not',"'m":' am',"'re":' are',"'ve":' have',"'ll":' will',"'d":' would'};
function fuNorm(s){
  return String(s).slice(0,FU_MAX).toLowerCase().replace(/[’‘`´]/g,"'").replace(/\bcan't\b/g,'can not').replace(/\bwon't\b/g,'will not')
   .replace(/(n't|'m|'re|'ve|'ll|'d)\b/g,m=>FU_CONTR[m]).replace(/[^a-z0-9.!?;,]+/g,' ').replace(/\s+/g,' ').trim();
}
/* 切成小段：標點、連接詞、句中新的主詞（語音辨識常常沒有標點：i did not go hiking i stayed home） */
function fuClauses(n){
  return n.replace(/\b(not much|not really|not bad|nothing much|nothing special)\b/g,'$1 ,').replace(/ (?=(?:i|we|it|they|he|she) )/g,' ,')
   .split(/[.!?;,]+|\b(?:and|but|so|because|then|though|although)\b/).map(x=>x.trim()).filter(Boolean);
}
/* 回答 → 追問：{k 種類（rule／multi／instead／generic／empty／noEnglish）, id 規則編號, en, zh} */
function fuPick(tid,text){
  const tp=FU_TOPICS.find(t=>t.id===tid);if(!tp)return null;
  const raw=String(text||'').slice(0,FU_MAX);
  if(!/[a-z]/i.test(raw))return{k:/\S/.test(raw)?'noEnglish':'empty'};
  const n=fuNorm(raw),ws=n.replace(/[.!?;,]/g,' ').split(' ').filter(Boolean);
  if(!ws.length||ws.every(w=>FU_FILL.has(w)))return{k:'empty'};
  const cl=fuClauses(n),wish=tp.intent===false?null:tp.past?FU_UNDONE:FU_WISH;
  const hit=[];let missed=false;
  for(const [id,pr,re,en,zh,nre,many] of tp.r){
    const seen=new Set();
    if(nre&&new RegExp('\\b(?:'+nre+')\\b').test(n))seen.add('*');
    const rx=re&&new RegExp('\\b(?:'+re+')\\b','g');
    if(rx)for(const c of cl){
      for(const m of c.matchAll(rx)){const pre=c.slice(0,m.index);if(FU_NEG.test(pre)||(wish&&wish.test(pre)))missed=true;else if(!(tp.past&&FU_LATER.test(pre)))seen.add(m[0])}
    }
    if(seen.size)hit.push({id,pr,en,zh,many,seen});
  }
  if(!hit.length)return missed?{k:'instead',id:'instead',en:tp.ins[0],zh:tp.ins[1]}:{k:'generic',id:'generic',en:FU_GENERIC[0],zh:FU_GENERIC[1]};
  const top=Math.max(...hit.map(h=>h.pr)),best=hit.filter(h=>h.pr===top);
  if(best.length>1)return{k:'multi',id:'multi',en:tp.m[0],zh:tp.m[1]};
  const h=best[0];
  if(h.many&&h.seen.size>1)return{k:'multi',id:h.id,en:h.many[0],zh:h.many[1]};
  return{k:'rule',id:h.id,en:h.en,zh:h.zh};
}
/* 畫面：FU={tl 題目, i 第幾題, st 'a1' 回答／'a2' 回答追問／'done' 完成, d1／d2 回答（打字或 🎤，送出前可改）, fu 追問,
          lis 🎤 狀態（false／'starting' 啟動中、等權限／'listening' 正在聽／'finishing' 說完了、轉成文字中）, mic 這次辨識, tok 這次動作的編號, msg, zh 顯示中文}
   🎤 不會自動開始；正在聽時不朗讀、不能送出；「■ 說完了」＝把剛才說的話放進框裡（不自動送出，框裡打好的字保留）；
   「✕ 取消」、改剛才的回答、換題、結束＝這次不要，還沒回來的辨識結果作廢（tok）；辨識結果只放進開始聽的那一步的框裡 */
let FU=null;
const fuTopics=()=>FU_TOPICS.filter(t=>TBYID[t.id]);
function fuCard(){
  const ts=fuTopics();if(!ts.length)return'';
  return`<div class="card fuc" id="fuCard"><h2>💬 追問模式</h2><p class="muted">回答一個問題，App 會依照你說的內容再追問一句，練習把話接下去（例如你說 I watched a movie.，它會問 What did you watch?）。和 🎙️ 開口說不同：不計時、不算字數，一問一答就好。</p>
   <div class="tgrid">${ts.map((t,i)=>`<button class="fut" data-fi="${i}"><span>${t.ic} ${esc(t.zh)}</span><small class="muted">▶</small></button>`).join('')}</div>
   <p class="muted small">ℹ️ 追問是 App 內建的固定規則（不用網路、不是 AI），只看回答裡的關鍵字挑一句，不是文法評分；聽不懂時會請你多說一點。🎤 語音轉文字由瀏覽器提供，可能要連網路，準確度依手機而不同；隨時可以改用打字。你的回答不會儲存。</p></div>`;
}
function openFu(i){
  const tl=fuTopics();if(!tl[i])return;
  openOverlay();FU={tl,i,tok:0,zh:true};fuReset();drawFu();fuSay(TBYID[tl[i].id].q);
}
function fuReset(){fuStopMic();Object.assign(FU,{st:'a1',d1:'',d2:'',fu:null,lis:false,mic:null,msg:''});FU.tok++}
function fuSay(t){if(FU&&!FU.lis){stopSpeak();speakP(t)}}
function fuStopMic(){if(FU&&(FU.lis||FU.mic)){FU.tok++;FU.lis=false;const c=FU.mic;FU.mic=null;if(c)c.cancel()}}
function fuCancelMic(){if(!FU||!FU.lis)return;fuStopMic();FU.msg='已取消：這次說的不算，框裡的字沒有改。';drawFu()}
function drawFu(){
  const tp=FU.tl[FU.i],t=TBYID[tp.id],st=FU.st,lis=FU.lis,zh=s=>FU.zh?`<div class="zh">${esc(s)}</div>`:'';
  const me=(s,lb)=>`<div class="bub br"><small class="who">${lb}</small><div class="en fume">${esc(s)}</div></div>`;
  const app=(en,z,a)=>`<div class="bub bl"><small class="who">App 追問</small><div class="en"><b>${esc(en)}</b> <button class="ib" data-a="${a}" aria-label="念追問" ${lis?'disabled':''}>🔊</button></div>${zh(z)}</div>`;
  const mic=!SR?'':lis==='listening'?'<button class="btn pri" id="fuMic">■ 說完了</button>':lis==='finishing'?'<button class="btn" id="fuMic" disabled>⏳ 轉成文字中…</button>'
   :lis?'<button class="btn" id="fuMic" disabled>⏳ 啟動麥克風…</button>':'<button class="btn" id="fuMic">🎤 說出來</button>';
  const live=lis==='listening'?'🎤 正在聽，請說英文。說完按「■ 說完了」（停一下也會自動結束）；按「✕ 取消」就不要這次說的。'
   :lis==='finishing'?'⏳ 正在把剛才說的話轉成文字，好了會放進上面的框（不會自動送出）。'
   :lis?'⏳ 正在啟動麥克風…如果瀏覽器問能不能使用麥克風，請按「允許」。':'';
  const box=(v,id,lb)=>`<textarea id="fuIn" maxlength="${FU_MAX}" rows="3" placeholder="按 🎤 用說的，或直接打英文" aria-label="你的回答（英文）" ${lis?'readonly':''}>${esc(v)}</textarea>
   <div class="row center">${mic}${lis?'<button class="btn" id="fuCancel">✕ 取消</button>':''}<button class="btn pri" id="${id}" ${lis?'disabled':''}>${lb}</button></div>
   <p class="muted small" id="fuLive" role="status" aria-live="polite">${live}</p>
   ${FU.msg?`<p class="tkmsg" id="fuMsg" role="status">${esc(FU.msg)}</p>`:''}
   <p class="muted small">${SR?'辨識出來的字會放進上面的框，送出前可以改；辨識不出來時直接打字也可以。':'這個瀏覽器不支援網頁語音辨識：請直接打英文回答。'+KB_ALT}</p>`;
  let body='';
  if(st==='a1')body=`<h2>你的回答</h2>${box(FU.d1,'fuGo','送出，看追問 ▶')}`;
  else if(st==='a2')body=`<div class="lines">${me(FU.d1,'你')}${app(FU.fu.en,FU.fu.zh,'sayF')}</div><button class="btn sm" id="fuEdit">↩ 改剛才的回答</button>
   <h2 class="tkh">回答追問</h2>${box(FU.d2,'fuFin','✓ 這一輪完成')}`;
  else body=`<h2>👏 這一輪完成！</h2><div class="lines">${me(FU.d1,'你')}${app(FU.fu.en,FU.fu.zh,'sayF')}${me(FU.d2,'你')}</div>
   <div class="tktip"><p class="small">💬 真的聊天時，答完可以把問題丟回去：</p><p><b>${esc(tp.back[0])}</b> <button class="ib" data-a="sayB" aria-label="念這句">🔊</button></p>${zh(tp.back[1])}</div>
   <p class="muted small">這裡不打分數、沒有標準答案；想看參考說法，可以到 🎙️ 開口說 看這題的範例回答。</p>
   <div class="row center"><button class="btn" id="fuRe">🔁 再答一次</button><button class="btn pri" id="fuNext">下一題 ▶</button></div>`;
  const fid=document.activeElement&&document.activeElement.id;
  $('#study').innerHTML=`<div class="in">
   <div class="qhead"><button class="btn sm" id="fuX">✕ 結束</button><span class="muted">💬 追問模式・第 ${FU.i+1} / ${FU.tl.length} 題</span></div>
   <div class="card"><div class="muted small">${tp.ic} ${esc(tp.zh)}</div><div class="qtext tkq">${esc(t.q)} <button class="ib" data-a="sayQ" aria-label="念題目" ${lis?'disabled':''}>🔊</button></div>${FU.zh?`<div class="muted">${esc(t.qz)}</div>`:''}
    <div class="row small"><label><input type="checkbox" id="fuZh" ${FU.zh?'checked':''}> 顯示中文</label>${st!=='done'?'<button class="btn sm" id="fuSkip">換下一題 ▶</button>':''}</div></div>
   <div class="card">${body}</div></div>`;
  const on=(id,f)=>{const b=$('#'+id);if(b)b.onclick=f};
  on('fuX',()=>{FU=null;closeOverlay()});
  on('fuMic',fuMic);on('fuCancel',fuCancelMic);on('fuGo',fuGo);on('fuFin',fuFin);on('fuNext',fuNext);on('fuSkip',fuNext);
  on('fuEdit',()=>{if(FU.st!=='a2')return;fuStopMic();FU.st='a1';FU.fu=null;FU.d2='';FU.msg='';drawFu()});
  on('fuRe',()=>{fuReset();drawFu()});
  $('#fuZh').onchange=e=>{FU.zh=e.target.checked;drawFu()};
  const ta=$('#fuIn');if(ta)ta.oninput=()=>{FU[FU.st==='a1'?'d1':'d2']=ta.value};
  $$('#study [data-a="sayQ"]').forEach(b=>b.onclick=()=>fuSay(t.q));
  $$('#study [data-a="sayF"]').forEach(b=>b.onclick=()=>fuSay(FU.fu.en));
  $$('#study [data-a="sayB"]').forEach(b=>b.onclick=()=>fuSay(tp.back[0]));
  /* 重畫後鍵盤焦點留在 🎤／取消按鈕上（按鈕停用或不見了就移到 🎤） */
  if(fid==='fuMic'||fid==='fuCancel'){const e=[$('#'+fid),$('#fuMic'),$('#fuCancel')].find(x=>x&&!x.disabled);if(e)e.focus({preventScroll:true})}
}
/* 🎤：按一下開始；正在聽時同一個按鈕是「■ 說完了」。辨識結果接在框裡現有的字後面（打過的字不會不見），不自動送出；
   空的、聽不到或出錯都不算回答 */
function fuMic(){
  if(!FU||FU.st==='done')return;
  if(FU.lis==='listening'){if(FU.mic)FU.mic.finish();return}
  if(FU.lis)return;
  const ta=$('#fuIn');if(ta)FU[FU.st==='a1'?'d1':'d2']=ta.value;
  /* f＝這一輪的物件：結束後馬上重開同一題時，新一輪的 tok／題目／步驟可能和舊的一樣，所以也要比對是不是同一個物件 */
  const f=FU,tok=++f.tok,st=f.st,i=f.i,k=st==='a1'?'d1':'d2',mine=()=>FU===f&&tok===f.tok&&f.st===st&&f.i===i;
  f.lis='starting';f.msg='';
  const c=recOnce(ph=>{if(mine()&&f.mic===c){f.lis=ph;drawFu()}});f.mic=c;
  drawFu();
  c.done.then(alts=>{
    if(!mine())return;
    f.lis=false;f.mic=null;const s=String(alts[0]||'').trim();
    if(s){f[k]=((f[k].trim()?f[k].trim()+' ':'')+s).slice(0,FU_MAX);f.msg='✅ 已放進框裡：可以先修改，再按送出。'}
    else f.msg='沒有聽到你說話：請再按 🎤，或直接打字。';
    drawFu();
  }).catch(e=>{if(!mine())return;f.lis=false;f.mic=null;if(e!=='cancelled')f.msg=recErr(e)+KB_ALT;drawFu()});
}
const fuEmpty=r=>r.k==='empty'?'還沒有回答：請按 🎤 說，或打一句英文。':r.k==='noEnglish'?'請用英文回答（追問只看英文）。':'';
function fuGo(){
  if(!FU||FU.st!=='a1'||FU.lis)return;
  const ta=$('#fuIn');if(ta)FU.d1=ta.value;
  const r=fuPick(FU.tl[FU.i].id,FU.d1);
  if(fuEmpty(r)){FU.msg=fuEmpty(r);drawFu();return}
  fuStopMic();Object.assign(FU,{st:'a2',fu:r,d1:FU.d1.trim().slice(0,FU_MAX),d2:'',msg:''});drawFu();fuSay(r.en);
}
function fuFin(){
  if(!FU||FU.st!=='a2'||FU.lis)return;
  const ta=$('#fuIn');if(ta)FU.d2=ta.value;
  const r=fuPick(FU.tl[FU.i].id,FU.d2);
  if(fuEmpty(r)){FU.msg=fuEmpty(r);drawFu();return}
  fuStopMic();Object.assign(FU,{st:'done',d2:FU.d2.trim().slice(0,FU_MAX),msg:''});addPractice(1);drawFu();
}
function fuNext(){if(!FU)return;fuStopMic();stopSpeak();FU.i=(FU.i+1)%FU.tl.length;fuReset();drawFu();fuSay(TBYID[FU.tl[FU.i].id].q)}
/* ---------- 9 聽力自動播放 ----------
   每個片語：英文 → 中文（手機有中文語音時）→ 例句，可以設定念 1 或 2 次。播放時讓螢幕保持開著（支援的手機會自動做）。 */
let L=null,wakeLock=null;
async function lockScreen(on){try{if(on&&!wakeLock&&'wakeLock' in navigator){wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null})}else if(!on&&wakeLock){const w=wakeLock;wakeLock=null;await w.release()}}catch(e){wakeLock=null}}
function stopAll(){stopSpeak();stopRec();mtClose();if(D)D.tok++;if(L)L.tok++;if(T){T.tok++;clearInterval(T.timer)}if(FU){FU.tok++;FU.lis=false;FU.mic=null}lockScreen(false)}
function startListen(ids,title){
  if(!ids.length)return toast('沒有可以播放的片語');
  openOverlay();L={ids:ids.slice(),i:0,tok:0,paused:false,done:false,title};drawListen();playListen();
}
const zhSay=x=>x.zh.replace(/（[^）]*）/g,'').split('；')[0];
function drawListen(){
  const el=$('#study');
  if(L.done){el.innerHTML=`<div class="in"><div class="card center"><h2>🎧 播完了</h2><p>聽了 ${L.ids.length} 個片語。</p><div class="row center"><button class="btn pri" id="lsAgain">🔁 再聽一次</button><button class="btn" id="lsEnd">結束</button></div></div></div>`;
    $('#lsAgain').onclick=()=>{Object.assign(L,{i:0,done:false,paused:false});drawListen();playListen()};$('#lsEnd').onclick=()=>{L=null;closeOverlay()};return}
  const x=BYID[L.ids[L.i]];
  el.innerHTML=`<div class="in">
   <div class="qhead"><button class="btn sm" id="lsX">⏹ 結束</button><span class="muted">🎧 ${esc(L.title)}・${L.i+1} / ${L.ids.length}</span></div>
   <div class="fc"><div>${lvTag(x.lv)} <span class="muted">${CAT[x.c].icon} ${CAT[x.c].zh}</span></div><div class="en">${esc(x.p)}</div><div class="zh">${esc(x.zh)}</div><div class="ex" style="text-align:left">${esc(x.ex)}<br><small>${esc(x.exz)}</small></div></div>
   <div class="grid3"><button class="btn big" id="lsPrev" aria-label="上一個">⏮</button><button class="btn pri big" id="lsPause">${L.paused?'▶ 繼續':'⏸ 暫停'}</button><button class="btn big" id="lsNext" aria-label="下一個">⏭</button></div>
   <div class="card"><div class="row"><label><input type="checkbox" id="lsZh" ${store.set.lsZh?'checked':''} ${zhVoice?'':'disabled'}> 念中文</label><label><input type="checkbox" id="lsEx" ${store.set.lsEx?'checked':''}> 念例句</label><label><input type="checkbox" id="lsGap" ${store.set.lsGap?'checked':''}> 🗣 留時間跟著說</label><label>每個念 <select id="lsRep">${[1,2].map(n=>`<option value="${n}" ${store.set.lsRep===n?'selected':''}>${n} 次</option>`).join('')}</select></label></div>
   <p class="muted">播放時請讓螢幕保持開著${zhVoice?'':'；這支手機沒有中文語音，只念英文'}。</p>${IOS?`<p class="muted">${IOS_MUTE}</p>`:''}</div></div>`;
  $('#lsX').onclick=()=>{L=null;closeOverlay()};
  const jump=n=>{L.tok++;stopSpeak();L.i=Math.max(0,Math.min(L.ids.length-1,L.i+n));drawListen();if(!L.paused)playListen()};
  $('#lsPrev').onclick=()=>jump(-1);$('#lsNext').onclick=()=>jump(1);
  $('#lsPause').onclick=()=>{if(L.paused){L.paused=false;drawListen();playListen()}else{L.paused=true;L.tok++;stopSpeak();lockScreen(false);drawListen()}};
  $('#lsZh').onchange=e=>{store.set.lsZh=e.target.checked;save()};
  $('#lsEx').onchange=e=>{store.set.lsEx=e.target.checked;save()};
  $('#lsRep').onchange=e=>{store.set.lsRep=+e.target.value;save()};
  $('#lsGap').onchange=e=>{store.set.lsGap=e.target.checked;save()};
}
/* 跟讀模式：每念完一句英文，停一段時間讓你跟著說（句子越長停越久） */
const gapFor=t=>store.set.lsGap?900+String(t).split(/\s+/).length*450:0;
async function playListen(){
  const tok=++L.tok;lockScreen(true);
  while(L&&tok===L.tok&&L.i<L.ids.length){
    const x=BYID[L.ids[L.i]];drawListen();
    for(let k=0;k<store.set.lsRep;k++){
      await speakP(x.p);if(!L||tok!==L.tok)return;await sleep(700+gapFor(x.p));
      if(store.set.lsZh&&zhVoice){await speakP(zhSay(x),{lang:'zh'});if(!L||tok!==L.tok)return;await sleep(500)}
      if(store.set.lsEx){await speakP(x.ex);if(!L||tok!==L.tok)return;await sleep(500+gapFor(x.ex))}
    }
    await sleep(800);if(!L||tok!==L.tok)return;
    if(L.i<L.ids.length-1)L.i++;else{L.done=true;lockScreen(false);addPractice(1);drawListen();return}
  }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&L&&!L.paused&&!L.done)lockScreen(true)});
/* ---------- 10 進度與設定 ---------- */
function renderStats(){
  const t=lvStats(0),days=[];for(let i=6;i>=0;i--){const d=addDays(today(),-i);days.push([d.slice(5),store.days[d]||0])}
  const mx=Math.max(1,...days.map(d=>d[1]));
  $('#pg-stats').innerHTML=`<div class="card"><h2>📊 學習進度</h2>
   <div class="kpis"><div><b>${t.learn}</b><span>學過</span></div><div><b>${t.known}</b><span>已會</span></div><div><b>${streak()}</b><span>連續天數</span></div></div></div>
   <div class="card"><h2>各級別（學過／已會）</h2>${LV.map(l=>{const s=lvStats(l.n);return`<div class="lvrow">${lvTag(l.n)}<div class="bar"><i style="width:${s.known/s.all*100}%"></i></div><span class="muted">${s.learn}／${s.known}／${s.all}</span></div>`}).join('')}
   <p class="muted">已會＝連續答對、複習間隔到 15 天以上。</p></div>
   <div class="card"><h2>各情境</h2>${window.CATS.map(c=>{const a=P.filter(x=>x.c===c.id),n=a.filter(x=>rec(x.id)).length;return`<div class="lvrow"><span>${c.icon} ${c.zh}</span><div class="bar"><i style="width:${n/a.length*100}%"></i></div><span class="muted">${n}/${a.length}</span></div>`}).join('')}</div>
   <div class="card"><h2>🔁 常忘的片語</h2>${(()=>{const w=weakList(10);return w.length?`<p class="muted">答錯過最多次的 ${w.length} 個，多練幾次就會記住。</p>${w.map(x=>`<div class="wk">${lvTag(x.lv)} <b>${esc(x.p)}</b> <span class="muted">${esc(x.zh)}</span><span class="wkn">✗ ${rec(x.id).ng}</span></div>`).join('')}<div class="row" style="margin-top:8px"><button class="btn pri" id="wkSpeak">🎤 口說練這些</button><button class="btn" id="wkListen">🎧 聽這些</button></div>`:'<p class="muted">目前沒有常忘的片語 👍</p>'})()}</div>
   <div class="card"><h2>🎭 對話練習</h2>${(()=>{const ds=DLG.filter(d=>store.dlg[d.id]),good=ds.filter(d=>store.dlg[d.id].best>=80).length;return`<div class="kpis"><div><b>${ds.length}</b><span>練過</span></div><div><b>${good}</b><span>80 分以上</span></div><div><b>${DLG.length}</b><span>全部</span></div></div>`})()}</div>
   <div class="card" id="tkStats"><h2>🎙️ 開口說</h2>${(()=>{const lg=store.talkLog,n=TALK.filter(t=>store.talk[t.id]).length,it=lg.filter(x=>x.id==='t-intro-1');
     const its=it.length>5?[it[0],...it.slice(-4)]:it;
     return`<div class="kpis"><div><b>${n}</b><span>練過的題目</span></div><div><b>${mmss(lg.reduce((a,x)=>a+x.sec,0))}</b><span>總共說了</span></div><div><b>${lg.reduce((a,x)=>a+x.w,0)}</b><span>個字</span></div></div>
     <p><b>自我介紹紀錄</b>${it.length>5?' <span class="muted small">（第一次和最近 4 次）</span>':''}</p>${its.length?its.map(x=>`<details class="tkr"><summary>${md(x.d)}・${x.sec} 秒・${x.w} 個字・${x.ph.length} 個片語</summary><p class="small">${esc(x.tx||'')}</p></details>`).join(''):'<p class="muted">還沒做過。先做一次 1 分鐘自我介紹當起點（對話頁 › 🎙️ 開口說 › 自我介紹）。</p>'}
     ${lg.length?`<p><b>最近練習</b></p>${lg.slice(-5).reverse().map(x=>{const t=TBYID[x.id];return t?`<div class="wk"><span>${md(x.d)} ${talkTopic(t.c)[1]}</span><span class="muted">${esc(t.q)}</span><b class="tkw">${x.w} 字</b></div>`:''}).join('')}`:''}`})()}</div>
   <div class="card"><h2>最近 7 天</h2><div style="display:flex;gap:6px;align-items:flex-end;height:90px">${days.map(d=>`<div style="flex:1;text-align:center"><div style="background:var(--pri);height:${d[1]/mx*64}px;border-radius:4px 4px 0 0"></div><small class="muted">${d[0]}<br>${d[1]}</small></div>`).join('')}</div></div>
   <div class="card"><h2>⚙️ 設定</h2>
    <div class="row"><span>🎯 3 個月計畫</span>${store.plan?`<span class="muted">${md(store.plan.start)} 開始</span><button class="btn sm" id="sPlanEnd">結束計畫</button>`:'<span class="muted">還沒開始（在今日頁開始）</span>'}</div><p></p>
    <div id="micSet"><div class="row"><span>🎙️ 麥克風</span></div>
     <p class="muted small">兩種測試分開做：<b>① 錄音測試</b>錄 5 秒你的聲音，再在這支手機上播放，確認麥克風收得到聲音（不用網路、不上傳、不保存）；<b>② 辨識測試</b>說 Hello，確認瀏覽器能把英文轉成文字（不錄音、不播放，可能要連網路）。</p>
     <div class="row"><button class="btn sm" id="sRec">🎙️ 錄音測試：錄 5 秒再播放</button><button class="btn sm" id="sRecStop" hidden>■ 停止</button><button class="btn sm pri" id="sRecPlayBtn" hidden>▶ 播放錄音</button><button class="btn sm" id="sRecDel" hidden>🗑 刪掉錄音</button></div>
     <div class="say" id="sRecRes" role="status" aria-live="polite"></div><audio id="sRecPlay" controls hidden style="width:100%;margin-top:6px"></audio>
     <div class="row" style="margin-top:8px"><button class="btn sm" id="sMic">🔤 辨識測試：說 Hello</button></div><div class="say" id="sMicRes" role="status" aria-live="polite"></div>
     <p class="muted small">錄音聽得到自己的聲音、辨識卻不行：麥克風是好的，問題在語音辨識（網路、瀏覽器${IOS?'、iPhone 的「啟用聽寫」':''}）；練習時可以直接打字，或用手機鍵盤的 🎤 聽寫鍵（如果有）。</p></div><p></p>
    <div class="row"><span>複習方式</span><select id="sSpk"><option value="1" ${store.set.speakReview?'selected':''}>🎤 看中文說英文（建議）</option><option value="0" ${store.set.speakReview?'':'selected'}>看英文想中文</option></select></div><p></p>
    <div class="row"><span>每天新片語</span><select id="sNew">${[5,10,15,20].map(n=>`<option ${store.set.newN===n?'selected':''}>${n}</option>`).join('')}</select></div><p></p>
    <div class="row"><span>朗讀速度</span><select id="sRate">${[[0.75,'慢'],[0.9,'標準'],[1,'正常語速']].map(([v,t])=>`<option value="${v}" ${store.set.rate===v?'selected':''}>${t}</option>`).join('')}</select></div>${IOS?`<p class="muted">${IOS_MUTE}</p>`:'<p></p>'}
    <div class="row"><span>字體大小</span><select id="sFs">${[[15,'小'],[17,'中'],[19,'大'],[21,'特大']].map(([v,t])=>`<option value="${v}" ${store.set.fs===v?'selected':''}>${t}</option>`).join('')}</select></div><p></p>
    <div class="row"><span>外觀</span><select id="sTh">${[['auto','跟手機一樣'],['light','淺色'],['dark','深色']].map(([v,t])=>`<option value="${v}" ${store.set.theme===v?'selected':''}>${t}</option>`).join('')}</select></div></div>
   <div class="card" id="bkCard"><h2>💾 備份與還原</h2><p class="muted">學習紀錄只存在這支手機的瀏覽器，不會上傳。換手機前請先匯出備份。</p>
    <p id="bkLast">${store.lastBackup?`上次匯出：${store.lastBackup}（${daysSince(store.lastBackup)} 天前）`:'還沒匯出過備份。'}</p>
    <div class="row"><button class="btn" id="bExp">💾 匯出備份</button><label class="btn">📂 匯入備份<input type="file" id="bImp" accept=".json,application/json" hidden></label><button class="btn" id="bReset">🗑 清除紀錄</button></div></div>
   <div class="card"><h2>ℹ️ 關於</h2><p class="muted">日常英語片語 500 V${APP_VERSION}<br>${P.length} 個日常對話片語，分 ${LV.map(l=>l.zh).join('、')}五級、${window.CATS.length} 種情境，另有 ${DLG.length} 段日常對話；${P.filter(x=>!x.o.length).length} 個只用常用英文 5000 字裡的字，其餘的字在片語卡上用虛線標出並附中文。</p></div>`;
  const ws=$('#wkSpeak');if(ws)ws.onclick=()=>startStudy(weakList(10).map(x=>x.id),[],{speak:true});
  const wl=$('#wkListen');if(wl)wl.onclick=()=>startListen(weakList(10).map(x=>x.id),'常忘的片語');
  const pe=$('#sPlanEnd');if(pe)pe.onclick=()=>{if(confirm('結束 3 個月計畫？（學習紀錄不會刪除）')){store.plan=null;save();renderStats()}};
  $('#sRec').onclick=()=>{const b=$('#sMicRes');if(b)b.textContent='';mtStart()};$('#sRecStop').onclick=mtStop;$('#sRecPlayBtn').onclick=mtPlay;$('#sRecDel').onclick=()=>mtClose('已刪掉錄音。');
  $('#sMic').onclick=()=>{const box=$('#sMicRes');mtClose();if(!SR){box.textContent=recErr('unsupported')+KB_ALT;return}
    box.textContent='⏳ 正在啟動語音辨識…如果瀏覽器問能不能使用麥克風，請按「允許」。';
    recOnce(ph=>{if(ph==='listening')box.textContent='🎤 請說：Hello'}).done.then(alts=>{const r=scoreSpeech('Hello',alts);box.innerHTML=r.score>=80?`✅ 語音辨識可以用！聽到：${esc(r.heard)}`:`聽到：${esc(r.heard||'（沒聽到）')}。再按一次，靠近手機說清楚一點。`}).catch(e=>{if(e!=='cancelled')box.textContent=recErr(e)})};
  $('#sSpk').onchange=e=>{store.set.speakReview=e.target.value==='1';save()};
  $('#sNew').onchange=e=>{store.set.newN=+e.target.value;save()};
  $('#sRate').onchange=e=>{store.set.rate=+e.target.value;save();speak('Nice to meet you.')};
  $('#sFs').onchange=e=>{store.set.fs=+e.target.value;save();applySet()};
  $('#sTh').onchange=e=>{store.set.theme=e.target.value;save();applySet()};
  $('#bExp').onclick=()=>{const b=new Blob([JSON.stringify({app:'phrases500',ver:APP_VERSION,at:new Date().toISOString(),data:store})],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`phrases500_backup_${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);store.lastBackup=today();save();$('#bkLast').textContent=`上次匯出：${store.lastBackup}（0 天前）`;toast('已匯出備份；建議存到 OneDrive')};
  $('#bImp').onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{const o=JSON.parse(t);if(o.app!=='phrases500'||!o.data||o.data.v!==1)throw 0;if(!confirm('用備份檔取代目前的學習紀錄？'))return;store=Object.assign(blank(),o.data);store.set=Object.assign(blank().set,o.data.set||{});save();applySet();render();toast('✓ 已還原備份')}).catch(()=>toast('⚠️ 這不是本 App 的備份檔'))};
  $('#bReset').onclick=()=>{if(confirm('確定清除全部學習紀錄？建議先匯出備份。')){store=blank();save();applySet();render();toast('已清除')}};
}
/* 🎙️ 錄音測試（進度 › 設定 › 麥克風）：你按了才開始，錄最多 5 秒，再在這支手機上播放給你聽。
   不上傳、不保存：錄音只放在這個畫面的記憶體裡；停止、刪掉、重畫設定頁、換頁、開始練習（stopAll）、App 切到背景時，
   馬上關掉麥克風（停止音軌）、刪掉錄音（revokeObjectURL）。權限晚到（已經取消或離開了）也馬上關掉麥克風。
   V1.6.2：有些手機跳出「允許麥克風」提示時，頁面會暫時變成背景（visibilitychange）；等權限時不因此取消，
   等到權限時頁面還在背景：馬上關掉麥克風、不錄音，回到前景請使用者再按一次。錄好後不自動播放，按「▶ 播放錄音」才播。
   和「辨識測試：說 Hello」不同：這裡只確認麥克風收得到聲音，不做語音辨識。 */
const MT_MS={rec:5000,wait:30000,stop:3000};
let MT=null,mtUrl='',mtAudio=null;
const mtCan=()=>!!(navigator.mediaDevices&&typeof navigator.mediaDevices.getUserMedia==='function'&&typeof window.MediaRecorder==='function');
const mtTracks=s=>{try{s&&s.getTracks().forEach(t=>t.stop())}catch(e){}};
const mtSet=m=>{const b=$('#sRecRes');if(b)b.textContent=m};
function mtErr(e){const n=e&&e.name;
  return n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError'?'🚫 沒有拿到麥克風權限：'+(IOS?'Safari 網址列的 aA › 網站設定 › 麥克風 › 允許，再試一次。':'網址列左邊的圖示 › 網站設定 › 麥克風 › 允許，再試一次。')
   :n==='NotFoundError'||n==='OverconstrainedError'||n==='DevicesNotFoundError'?'🎙️ 找不到麥克風：請確認裝置有麥克風（外接或耳機麥克風有接好）。'
   :n==='NotReadableError'||n==='TrackStartError'||n==='AbortError'?'⚠️ 麥克風現在不能用：可能有別的 App（通話、錄音、視訊）正在用，關掉後再試。'
   :'⚠️ 這次沒辦法錄音，請再試一次。'}
function mtDraw(){
  const g=$('#sRec'),s=$('#sRecStop'),d=$('#sRecDel');if(!g)return;
  g.disabled=!!MT;s.hidden=!MT;s.disabled=!!MT&&MT.ph==='stop';s.textContent=MT&&MT.ph==='wait'?'✕ 取消':'■ 停止';d.hidden=!mtUrl||!!MT;
  const pb=$('#sRecPlayBtn');if(pb)pb.hidden=!mtUrl||!!MT;
}
function mtClose(msg){
  const m=MT;MT=null;
  if(m){clearTimeout(m.timer);const r=m.rec;if(r){r.onstart=r.ondataavailable=r.onstop=r.onerror=null;try{if(r.state!=='inactive')r.stop()}catch(e){}}mtTracks(m.stream)}
  if(mtAudio){mtAudio.onplaying=mtAudio.onended=mtAudio.onerror=null;try{mtAudio.pause()}catch(e){}mtAudio.removeAttribute('src');try{mtAudio.load()}catch(e){}mtAudio.hidden=true;mtAudio=null}
  if(mtUrl){URL.revokeObjectURL(mtUrl);mtUrl=''}
  if(msg!==undefined)mtSet(msg);mtDraw();
}
function mtStart(){
  if(MT)return;
  stopSpeak();stopRec();mtClose();
  if(!mtCan())return mtSet((window.isSecureContext===false?'這個網址不能使用麥克風（要用 https 開啟）。':'這個瀏覽器不支援錄音測試。')+'可以用手機內建的錄音 App 確認麥克風；練習時'+KB_ALT);
  const m={ph:'wait',timer:0,chunks:[]};MT=m;mtDraw();
  mtSet('⏳ 正在等麥克風權限…如果瀏覽器問能不能使用麥克風，請按「允許」。');
  m.timer=setTimeout(()=>{if(MT===m)mtClose('⌛ 等不到麥克風權限：請在瀏覽器的提示按「允許」，再按一次錄音測試。')},MT_MS.wait);
  let p;try{p=navigator.mediaDevices.getUserMedia({audio:true})}catch(e){p=Promise.reject(e)}
  Promise.resolve(p).then(stream=>{
    if(MT!==m){mtTracks(stream);return}
    clearTimeout(m.timer);
    if(document.hidden){mtTracks(stream);return mtClose(MT_HID)}
    m.stream=stream;m.ph='start';mtDraw();mtSet('✅ 已允許麥克風，正在開始錄音…');
    let rec;try{rec=new MediaRecorder(stream)}catch(e){mtClose('⚠️ 拿得到麥克風，但這個瀏覽器不能錄音測試。可以改用辨識測試，或用手機內建的錄音 App 確認。');return}
    m.rec=rec;
    const go=()=>{if(MT!==m||m.ph!=='start')return;clearTimeout(m.timer);m.ph='rec';mtDraw();mtSet('🔴 錄音中…請說一句話（最多 5 秒，可以先按「■ 停止」）。');m.timer=setTimeout(()=>{if(MT===m)mtStop()},MT_MS.rec)};
    rec.onstart=go;
    rec.ondataavailable=e=>{if(MT===m&&e.data&&e.data.size)m.chunks.push(e.data)};
    rec.onerror=e=>{if(MT===m)mtClose(mtErr(e&&e.error))};
    rec.onstop=()=>{
      mtTracks(stream);if(MT!==m)return;
      clearTimeout(m.timer);MT=null;
      if(!m.chunks.length)return mtClose('⚠️ 已允許麥克風、也開始錄音了，但沒有錄到聲音資料，請再試一次。');
      const a=$('#sRecPlay');
      const kb=Math.max(1,Math.round(m.chunks.reduce((t,c)=>t+c.size,0)/1024));
      try{mtUrl=URL.createObjectURL(new Blob(m.chunks,{type:rec.mimeType||m.chunks[0].type||''}))}catch(e){return mtClose('⚠️ 錄到聲音了，但這個瀏覽器不能播放這段錄音。')}
      if(a){mtAudio=a;a.onplaying=()=>{if(mtAudio===a)mtSet('🔊 播放中…聽得到自己的聲音＝麥克風收得到聲音。')};a.onended=()=>{if(mtAudio===a)mtSet('播完了。聽得到自己的聲音＝麥克風收得到聲音；完全沒聲音或只有雜音，請檢查麥克風、音量或靜音模式，再錄一次。可以再按「▶ 播放錄音」。')};
        a.onerror=()=>{if(mtAudio===a&&a.getAttribute('src'))mtSet(MT_PLAYERR)};a.src=mtUrl;a.hidden=false}
      mtSet(`✅ 錄好了（${kb} KB）：按「▶ 播放錄音」聽聽看（不會自動播放）。聽得到自己的聲音＝麥克風收得到聲音；完全沒聲音或只有雜音，請檢查麥克風、音量或靜音模式，再錄一次。`);mtDraw();
    };
    try{rec.start()}catch(e){mtClose('⚠️ 已允許麥克風，但錄音沒辦法開始。可以改用辨識測試，或用手機內建的錄音 App 確認。');return}
    /* 少數瀏覽器不送 start 事件：已經在錄就當作開始；都沒開始就說明 */
    m.timer=setTimeout(()=>{if(MT!==m||m.ph!=='start')return;if(rec.state==='recording')go();else mtClose('⚠️ 已允許麥克風，但錄音沒有開始，請再試一次。')},MT_MS.stop);
  }).catch(e=>{if(MT===m)mtClose(mtErr(e))});
}
const MT_HID='✅ 已允許麥克風。剛才 App 不在畫面上，為了隱私沒有開始錄音（麥克風已關掉）：請再按一次「🎙️ 錄音測試」。';
const MT_PLAYERR='⚠️ 這段錄音沒辦法播放：請確認手機不是靜音、音量有開，再按一次「▶ 播放錄音」；還是不行，可以再錄一次，或用手機內建的錄音 App 確認麥克風。';
function mtPlay(){
  const a=mtAudio;if(!a||!mtUrl||MT)return;
  stopSpeak();
  try{a.currentTime=0}catch(e){}
  let p;try{p=a.play()}catch(e){p=Promise.reject(e)}
  Promise.resolve(p).catch(()=>{if(mtAudio===a)mtSet(MT_PLAYERR)});
}
function mtStop(){
  const m=MT;if(!m)return;
  if(m.ph==='wait')return mtClose('已取消，沒有錄音。');
  if(m.ph==='start')return mtClose('已停止，沒有錄音。');
  if(m.ph!=='rec')return;
  m.ph='stop';clearTimeout(m.timer);mtDraw();mtSet('⏳ 準備播放…');
  m.timer=setTimeout(()=>{if(MT===m)mtClose('錄音沒有正常結束，請再試一次。')},MT_MS.stop);
  try{m.rec.stop()}catch(e){mtClose(mtErr(e))}
}
/* App 切到背景或關掉頁面：停止錄音測試、刪掉錄音。
   只有「等權限」時例外：權限提示可能讓頁面暫時變成背景，這時取消就收不到「允許」的結果（等太久照樣逾時） */
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!(MT&&MT.ph==='wait')&&(MT||mtUrl))mtClose('App 切到背景：已停止錄音測試並刪掉錄音。')});
addEventListener('pagehide',()=>mtClose());
function applySet(){
  document.documentElement.style.setProperty('--fs',store.set.fs+'px');
  document.documentElement.classList.toggle('dark',store.set.theme==='dark');
  document.documentElement.classList.toggle('light',store.set.theme==='light');
}
/* ---------- 11 啟動與更新 ---------- */
let cur='today';
function render(){mtClose();({today:renderToday,list:renderList,dlg:renderDlg,quiz:renderQuiz,stats:renderStats})[cur]()}
function go(pg){stopRec();cur=pg;$$('.page').forEach(p=>p.classList.toggle('on',p.id==='pg-'+pg));$$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.pg===pg));render();scrollTo(0,0)}
$$('.tabs button').forEach(b=>b.onclick=()=>go(b.dataset.pg));
$('#appVer').textContent='V'+APP_VERSION;
applySet();render();
/* 更新後第一次開啟：告訴使用者這版的新功能 */
if(store.lastVer!==APP_VERSION){if(store.lastVer||Object.keys(store.s).length)setTimeout(()=>toast(`✨ 已更新到 V${APP_VERSION}：${WHATSNEW}`,6000),600);store.lastVer=APP_VERSION;save()}
/* 有新版本時顯示「立即更新」（不用關掉 App 再開） */
function showUpdate(){
  if($('#upd'))return;const d=document.createElement('div');d.id='upd';d.setAttribute('role','alert');
  d.innerHTML='<span>🔄 有新版本</span><button class="btn sm pri" id="updGo">立即更新</button><button class="ib" id="updX" aria-label="稍後再說">✕</button>';
  document.body.appendChild(d);$('#updGo').onclick=()=>location.reload();$('#updX').onclick=()=>d.remove();
}
let swReg=null,swCheck=Date.now();
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;r.onupdatefound=()=>{const w=r.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='activated'&&had)showUpdate()})}}).catch(()=>{});
  /* 從背景回到 App 時，超過 30 分鐘就檢查一次有沒有新版本 */
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&swReg&&Date.now()-swCheck>30*60*1000){swCheck=Date.now();swReg.update().catch(()=>{})}});
}
