/* 하람 퀘스트 · 🎮 "어디로 갈까?" 메뉴 + 🎁 등급 상자 + 🐉 황소 이벤트  (coach.js 다음에 읽음)
   - 상자는 잘했을 때만 생기고(코인으로 못 삼), 등급 뽑기와 지급은 서버(hq_box_open)가 한다. 화면은 연출만 한다
   - 새 상자 확인은 문제를 맞힌 뒤·미션을 끝낸 뒤·앱을 열 때만 한다 (30초마다 읽지 않음) */
const BX = { data:null, open:null, clearN:null };
const BX_R = [
  {n:'일반',coins:0,hints:1,c:['#dfe8ef','#a9bccb','#8398a9','#5f7486'],bg:'#a9bccb,#4d6375 30%,#17222c 68%,#070c11'},
  {n:'희귀',coins:20,hints:1,c:['#a8deff','#45b4ff','#2790e0','#1767ab'],bg:'#45b4ff,#1262a8 30%,#062747 68%,#020c18'},
  {n:'영웅',coins:60,hints:1,c:['#dfc2ff','#b57bff','#8f4fe6','#6630ad'],bg:'#b57bff,#6428b8 30%,#270a55 68%,#0b0219'},
  {n:'신화',coins:150,hints:2,c:['#ff9ab2','#ff2e63','#e0184f','#a80d39'],bg:'#ff5f86,#b0123f 30%,#3a0418 68%,#140108'},
  {n:'전설',coins:400,hints:2,c:['#ffeaa3','#ffc93c','#eda50f','#b97500'],bg:'#ffd75e,#c77f00 30%,#4a2a00 68%,#160b00'},
  {n:'울트라',coins:1000,hints:3,c:['#fff6b8','#ff7ad9','#6d8bff','#28cfd6'],bg:'#fff3a8,#e052c4 26%,#3a35b8 56%,#06303f'} ];
const BX_EV = { boss:{e:'🐉',n:'보스전',d:'L3 이상 어려운 문제 2개를 힌트 없이 격파!'}, combo:{e:'⚡',n:'연속 정답',d:'힌트 없이 5문제를 연달아 맞히기!'}, hunt:{e:'🎯',n:'오답 사냥',d:'오늘 틀린 문제 2개를 스스로 다시 맞히기!'} };
const BX_WHY = { start:['새 선물 상자가 생긴 기념이야!'], mission:['황소 미션을 끝까지 해냈어!','황소 미션을 잘 풀었어!','황소 미션 대성공! 정말 잘했어'],
  mock:['모의고사를 끝까지 풀었어!','모의고사를 잘 풀었어!','모의고사 대성공! 정말 잘했어'], clear:['올클리어를 세 번이나 했어!'], level:['레벨이 올랐어!'], event:['이벤트 성공! 멋지다'] };
const bxWhy = b => { const w = BX_WHY[b.kind]||['잘했어!']; return w[Math.min(b.q, w.length-1)]; };
const bxSolving = () => (S.tab==='bull' && B.run) || (S.tab==='exam' && EX.view==='solve');

async function bxLoad(){
  if (!S.code || S.role==='bom' || DEMO) return;
  try{
    const old = BX.data?.event, d = await rpc('hq_box_get',{p_code:S.code}); BX.data = d;
    if (S.role==='kid' && old && d.event && old.type===d.event.type && old.n<old.goal && d.event.n>=d.event.goal){ beep([523,659,784,1047],.1); toast(`${BX_EV[d.event.type].e} 이벤트 성공! 선물 상자를 얻었어 🎁`); }
    const el = $('#bxRun'); if (el) el.outerHTML = bxRunHtml();          // 푸는 중에는 이 줄만 바꿈
    if (S.tab==='home') render();
    celebrate();
  }catch{}
}
/* 올클리어·레벨 업으로 생긴 상자: 값이 바뀌었을 때만 서버에 물어봄 */
function bxAfterSync(){
  const k = S.data.clears.length+'_'+S.data.family.level, was = BX.clearN; BX.clearN = k;
  if (was!==null && was!==k) bxLoad();
}
/* 새 상자가 생기면 한 번만 알려 줌 (문제 푸는 중에는 안 함) */
function bxCelebrate(){
  const bs = BX.data?.boxes||[]; if (!bs.length || bxSolving() || S.tab==='chat') return false;
  const top = Math.max(...bs.map(b=>b.id)); if (top<=ls.get('boxSeen',0)) return false;
  ls.set('boxSeen', top); bxOpen(); return true;
}

/* ── 상자 여는 화면 ── */
function bxCube(r){ const c = BX_R[r].c;
  return `<svg viewBox="0 0 230 250" aria-hidden="true"><path d="M115 8 212 62l-97 56L18 62z" fill="${c[0]}"/><path d="M115 118v120l-97-60V62z" fill="${c[1]}"/><path d="M115 118v120l97-60V62z" fill="${c[3]}"/><path d="M115 8 212 62l-97 56L18 62z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><path d="M115 78l12 26 28 3-21 19 6 28-25-15-25 15 6-28-21-19 28-3z" fill="#fff3c4"/></svg>`; }
const bxLadder = r => `<div class="bx-lad">${BX_R.map((x,i)=>`<span class="r${i} ${i===r?'on':''}">${x.n}</span>`).join('')}</div>`;
function bxOpen(){
  const bs = BX.data?.boxes||[]; if (!bs.length) return bxInfo();
  if (S.role!=='kid') return bxInfo();
  closeModal(true);
  BX.open = { box:bs[0], left:bs.length-1, shown:0, step:0, path:null, res:null, busy:false };
  const m = document.createElement('div'); m.className = 'modal bx'; m.setAttribute('role','dialog'); m.setAttribute('aria-label','선물 상자'); document.body.appendChild(m); bxDraw();
}
function bxDraw(hit){
  const o = BX.open, m = $('.modal.bx'); if (!o || !m) return;
  const R = BX_R[o.shown], done = o.step>5;
  m.style.setProperty('--bxbg', `radial-gradient(circle at 50% 43%,${R.bg})`);
  m.innerHTML = `<div class="bx-in"><div class="bx-name">${done?R.n:'선물 상자'}</div>
    <button class="bx-cube ${hit?'hit':''}" id="bxTap" ${done?'disabled':''} aria-label="상자 누르기">${bxCube(o.shown)}</button>
    ${done?`<div class="bx-rw">${o.res.coins?`<div>+${rkN(o.res.coins)}<small>코인</small></div>`:''}<div>+${o.res.hints}<small>힌트권</small></div></div><div class="bx-why">${bxWhy(o.box)}</div>
      <button class="btn gold bx-ok" id="bxOk">${o.left?`다음 상자 열기 (${o.left}개)`:'좋았어!'}</button>`
    :`<div class="bx-why">${o.step?`${6-o.step}번 더 눌러 봐! 등급이 오를 수도 있어`:`${bxWhy(o.box)}<br>상자를 눌러서 열어 봐`}</div>${o.step?'':`<button class="btn gray sm bx-ok" id="bxLater">나중에 열기</button>`}`}
    ${bxLadder(o.shown)}</div>`;
  if ($('#bxTap')) $('#bxTap').onclick = bxTap;
  if ($('#bxLater')) $('#bxLater').onclick = ()=>closeModal();
  if ($('#bxOk')) $('#bxOk').onclick = ()=>{ if (o.left) bxOpen(); else closeModal(); };
}
async function bxTap(){
  const o = BX.open; if (!o || o.busy || o.step>5) return;
  if (!o.res){
    o.busy = true;
    try{ o.res = await rpc('hq_box_open',{p_code:S.code,p_id:o.box.id}); }
    catch(e){ toast('😥 '+e.message); closeModal(true); await bxLoad(); return; }
    o.busy = false; BX.data.boxes = BX.data.boxes.filter(b=>b.id!==o.box.id);
    BX.data.got = {...BX.data.got, [o.res.rarity]:(BX.data.got[o.res.rarity]||0)+1};
    o.path = Array.from({length:5},(_,i)=>i<o.res.rarity?1:0).sort(()=>Math.random()-.5);   // 다섯 번 누르는 동안 언제 등급이 오를지
  }
  const up = o.step<5 && o.path[o.step]; o.step++; if (up) o.shown++;
  if (o.step>5){ beep([523,659,784,1047,1319].slice(0,2+Math.min(3,o.shown)),.12); if (o.shown) confetti(60+o.shown*50); sync(); cLoadTickets(); }
  else beep(up?[440+o.shown*110,660+o.shown*110]:[260],.07);
  bxDraw(up?'up':'hit');
}

/* ── 상자 안내 ── */
function bxInfo(){
  const got = BX.data?.got||{}, n = (BX.data?.boxes||[]).length;
  modal(`<h3>선물 상자</h3>${n?`<p class="j">안 연 상자가 ${n}개 있어요. 하람이 기기에서 열 수 있어요.</p>`:''}
    <div class="bx-tbl">${BX_R.map((x,i)=>`<div><span class="r${i}">${x.n}</span><b>${x.coins?rkN(x.coins)+'코인 · ':''}힌트권 ${x.hints}장</b><small>${got[i]||0}번 나옴</small></div>`).join('')}</div>
    <div class="bx-how"><b>상자를 받는 방법</b><br>황소 미션 완료 · 모의고사 보기 · 레벨 업 · 올클리어 3번 · 이벤트 성공<br>많이 맞힐수록 높은 등급이 잘 나와요. 코인으로는 살 수 없어요.</div>
    ${bxNextText()?`<p class="muted">${bxNextText()}</p>`:''}<div class="row"><button class="btn" onclick="closeModal()">알겠어!</button></div>`);
}

/* ── 이벤트 ── */
function bxNextText(){
  const x = BX.data?.next; if (!x) return '';
  const n = Math.round((new Date(x.day+'T00:00:00')-new Date(today()+'T00:00:00'))/86400000), d = new Date(x.day+'T00:00:00');
  return `다음 이벤트: ${n===1?'내일':n===2?'모레':DOW[d.getDay()]+'요일'} ${BX_EV[x.type].e} ${BX_EV[x.type].n}`;
}
function bxEventHtml(cls=''){
  const ev = BX.data?.event;
  if (!ev) return bxNextText() ? `<div class="lb-ev wait ${cls}">${bxNextText()}</div>` : '';
  const x = BX_EV[ev.type], ok = ev.n>=ev.goal;
  return `<button class="lb-ev ${cls}" onclick="if(S.tab!=='bull')openBull()"><span class="lb-eve">${x.e}</span><span class="lb-evt"><b>이벤트 · ${x.n}</b><small>${ok?'성공! 선물 상자를 받았어':x.d}</small><i><u style="width:${ev.n/ev.goal*100}%"></u></i></span><b class="lb-evn">${ok?'✔':`${ev.n}/${ev.goal}`}</b></button>`;
}
function bxRunHtml(){
  const ev = BX.data?.event; if (!ev || !B.run || !['daily','review','free'].includes(B.run.mode)) return '<div id="bxRun"></div>';
  const x = BX_EV[ev.type]; return `<div id="bxRun" class="bx-run">${x.e} ${x.n} ${ev.n>=ev.goal?'성공! 🎁':`${ev.n}/${ev.goal}`}</div>`;
}

/* ── "어디로 갈까?" 메뉴 ── */
function lobbyHtml(td, ap){
  const st = B.data?.state, ready = !!st?.diag, ms = ready ? bMission() : null, wr = ready ? bWrongs() : [], due = wr.filter(w=>w.isDue).length;
  const n = (BX.data?.boxes||[]).length, ph = ready ? bPhase() : null, dd = B.data ? bDday() : null;
  const L = ready ? Math.round(B_AREAS.reduce((a,x)=>a+bLevelFor(x.k),0)/B_AREAS.length) : 0;
  const small = (id,img,t,sub,fn,tag='') => `<button class="lb-c lb-s ${id}" onclick="${fn}"><img class="lb-i" src="art/${img}.webp" alt=""><span class="lb-t">${t}</span>${tag?`<span class="lb-new">${tag}</span>`:''}<span class="lb-f">${sub}</span></button>`;
  return `<div class="lobby">
    <button class="lb-c lb-bull" onclick="openBull()"><span class="lb-t">황소<br>도전</span>${ready&&!ms.rewarded?'<span class="lb-new">미션</span>':''}${L?`<span class="lb-b"><b>L${L}</b></span>`:''}
      <span class="lb-f">${ready?`${ph.n}단계 ${ph.t}`:'황소 레벨테스트 준비'}${dd!==null?` <span style="white-space:nowrap">· D-${Math.max(0,dd)}</span>`:''}<small>${!B.data?'불러오는 중':!ready?'진단평가부터 시작!':ms.rewarded?'오늘 미션 완료 ✔':`오늘의 미션 ${ms.done}/10`}</small></span></button>
    <button class="lb-c lb-mock" onclick="lbMock()"><img class="lb-i" src="art/m4.webp" alt=""><span class="lb-t">실전<br>모의고사</span><span class="lb-b"><b>30</b></span><span class="lb-f">황소 시험 형식<small>30문제 · 80분</small></span></button>
    ${small('lb-q','ticket','오늘의<br>퀘스트', td.length?`${td.length}개 중 ${ap}개 완료`:'퀘스트 짜러 가기', td.length?`document.getElementById('todayQ').scrollIntoView({behavior:'smooth'})`:`S.planDay=today();go('plan')`)}
    ${small('lb-g','win','선물<br>상자', n?(S.role==='kid'?'눌러서 열기':`${n}개 기다리는 중`):'잘하면 받아요', 'bxOpen()', n||'')}
    ${small('lb-p','flag','상점','코인으로 보상 받기',`go('shop')`)}
    ${small('lb-w','guide','오답<br>노트', due?`오늘 복습 ${due}문제`:wr.length?`모은 오답 ${wr.length}문제`:'비어 있어요','lbReview()')}
    ${bxEventHtml()}</div>`;
}
async function lbMock(){ await openBull(); if (B.data?.state?.diag) bStartMock(); else toast('진단평가를 먼저 풀어 줘!'); }
async function lbReview(){ if (!B.data?.state?.diag || !bWrongs().length) return toast('오답노트가 비어 있어요! 👍'); await openBull(); bStartReview(); }
