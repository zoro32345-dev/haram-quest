/* 하람 퀘스트 · 🐂 황소 도전 (황소 수학학원 레벨테스트 3개월 준비)
   6개 영역 × 4개 레벨 문제은행(BULL_BANK, bull-data.js) + Gemini가 만든 새 문제
   - 진단평가 18문제 → 영역별 시작 레벨
   - 매일 미션 10문제: 오답 복습 + 영역마다 1문제(약한 영역 먼저) + 강한 영역 한 단계 위 도전
   - 영역 레벨은 최근 풀이로 자동 조정 / 12주 4단계 / 오답노트 1·3일 반복 / 실전 모의고사 20문제 60분 */
const B_AREAS = [
  {k:'num',n:'수와 연산',e:'🔢'},{k:'pattern',n:'규칙과 수열',e:'🧩'},{k:'geo',n:'도형과 측정',e:'📐'},
  {k:'count',n:'경우의 수',e:'🎲'},{k:'logic',n:'논리와 퍼즐',e:'🧠'},{k:'word',n:'문장제',e:'📖'} ];
const B_LV = {1:'교과 심화',2:'응용 심화',3:'사고력',4:'황소 실전'};
const B_LVC = {1:'#00B894',2:'#0984E3',3:'#6C5CE7',4:'#D63031'};
const B_XP = {1:10,2:15,3:20,4:30};
const B_PHASE = [
  {n:1,t:'심화 다지기',w:[1,3],max:2},{n:2,t:'사고력 확장',w:[4,6],max:3},
  {n:3,t:'고난도 도전',w:[7,9],max:4},{n:4,t:'실전 완성',w:[10,99],max:4} ];
const B = { data:null, run:null, force:false, genBusy:false, view:'home', mockResult:null };
const bArea = k => B_AREAS.find(a=>a.k===k) || {n:k,e:'❓'};

/* ── 문제 모음 ── */
function bAll(){
  const bank = (window.BULL_BANK||[]).map(p=>({...p, pid:p.id}));
  const gen = (B.data?.gen||[]).map(g=>({...g.p, area:g.area, level:g.level, pid:'g'+g.id, gen:g.id}));
  return bank.concat(gen);
}
const bById = pid => bAll().find(p=>p.pid===pid);

/* ── 기록 분석 ── */
function bLogs(){ return (B.data?.logs||[]).map(r=>({pid:r[0],c:!!r[1],day:r[2],mode:r[3],area:r[4],level:r[5],hint:!!r[6],at:r[7]})); }
/* 풀고 있는 진단평가: 마지막으로 진단을 끝낸 시각(diag_at) 뒤의 진단 기록. 칸(영역×레벨)마다 가장 최근 답을 씀 */
function bDiagProgress(){
  const since = B.data?.state?.diag_at ? new Date(B.data.state.diag_at).getTime() : 0, done = {};
  bLogs().filter(l=>l.mode==='diag' && l.level<=3 && (!since || (l.at && new Date(l.at).getTime() > since)))
    .forEach(l=>{ done[l.area+'-'+l.level] = {pid:l.pid, c:l.c}; });
  return { done, n: Object.keys(done).length };
}
function bAttempts(){ const m={}; bLogs().forEach(l=>{ (m[l.pid]=m[l.pid]||[]).push(l); }); return m; }
function bAreaLevel(area){
  const diag = (B.data?.state?.diag||{})[area] || 1;
  let L = diag, win = [];
  bLogs().filter(l=>l.area===area && l.mode!=='diag').forEach(l=>{
    if (l.level!==L) return;
    win.push(l.c && !l.hint); if (win.length>10) win.shift();
    const acc = win.filter(Boolean).length / win.length;
    if (win.length>=8 && acc>=0.8 && L<4){ L++; win=[]; }
    else if (win.length>=6 && acc<=0.34 && L>1){ L--; win=[]; }
  });
  return L;
}
function bAreaWindow(area){ // 다음 레벨까지 진행 (현재 레벨 최근 10문제)
  const L = bAreaLevel(area); const ls_ = bLogs().filter(l=>l.area===area && l.level===L && l.mode!=='diag').slice(-10);
  return { L, n: ls_.length, ok: ls_.filter(l=>l.c && !l.hint).length };
}
function bAcc(area, n=20){ const a = bLogs().filter(l=>l.area===area && l.mode!=='diag').slice(-n); return a.length ? a.filter(l=>l.c).length/a.length : null; }
function bWeek(){ const s = B.data?.state?.started || today(); const d = Math.floor((new Date(today()) - new Date(s))/86400000); return Math.max(1, Math.floor(d/7)+1); }
function bPhase(){ const w = bWeek(); return B_PHASE.find(p=>w>=p.w[0] && w<=p.w[1]) || B_PHASE[3]; }
function bLevelFor(area){ const diag = (B.data?.state?.diag||{})[area]||1; return Math.max(1, Math.min(bAreaLevel(area), Math.max(bPhase().max, diag))); }
function bDday(){ const t = B.data?.state?.target_date; return t ? Math.ceil((new Date(t) - new Date(today()))/86400000) : null; }
/* 오답노트: 틀린 날 W 이후 맞힌 횟수 c → c=0이면 1일 뒤, c=1이면 3일 뒤 다시. 2번 맞히면 졸업 */
function bWrongs(){
  const att = bAttempts(), out = [];
  Object.entries(att).forEach(([pid,arr])=>{
    let wi = -1; arr.forEach((l,i)=>{ if(!l.c) wi=i; });
    if (wi<0) return;
    const after = arr.slice(wi+1).filter(l=>l.c).length;
    if (after>=2) return;
    const due = addDays(arr[wi].day, after===0?1:3);
    out.push({pid, due, isDue: due<=today(), area:arr[wi].area, level:arr[wi].level});
  });
  return out;
}
function bPick(area, level, exclude, numOnly){
  const att = bAttempts(), pool = bAll().filter(p=>p.area===area && p.level===level && !exclude.has(p.pid) && (!numOnly || p.type==='num'));
  const fresh = pool.filter(p=>!att[p.pid]);
  if (fresh.length) return fresh[Math.floor(Math.random()*fresh.length)];
  if (!B.genBusy && S.ai && S.ai.on) bGen(area, level, true);          // 다 풀었으면 AI 새 문제 준비
  const old = pool.slice().sort((a,b)=>(att[a.pid].at(-1).day > att[b.pid].at(-1).day ? 1 : -1));
  return old[0] || null;
}

/* ── 오늘 미션 ── */
function bTodayKey(){ const d=B.data?.state?.diag||{}; return 'bullDay_'+today()+'_'+B_AREAS.map(x=>d[x.k]||0).join(''); } // 진단 결과가 바뀌면 미션도 새로
function bMission(){
  let ids = ls.get(bTodayKey(), null);
  if (!ids || !ids.every(id=>bById(id))){
    const ex = new Set(), list = [];
    bWrongs().filter(w=>w.isDue).sort((a,b)=>a.due<b.due?-1:1).slice(0,2).forEach(w=>{ if(bById(w.pid)){ list.push(w.pid); ex.add(w.pid); } });
    const order = B_AREAS.map(a=>({k:a.k, acc: bAcc(a.k) ?? 0.5})).sort((a,b)=>a.acc-b.acc);
    order.forEach(a=>{ if (list.length>=8) return; const p = bPick(a.k, bLevelFor(a.k), ex); if(p){ list.push(p.pid); ex.add(p.pid); } });
    order.slice().reverse().forEach(a=>{ if (list.length>=10) return; const L = Math.min(4, bLevelFor(a.k)+1); const p = bPick(a.k, L, ex); if(p){ list.push(p.pid); ex.add(p.pid); } });
    let guard = 0; while (list.length<10 && guard++<30){ const a = order[guard%6]; const p = bPick(a.k, bLevelFor(a.k), ex); if(p){ list.push(p.pid); ex.add(p.pid); } }
    ids = list; ls.set(bTodayKey(), ids);
  }
  const doneToday = new Set(bLogs().filter(l=>l.day===today() && (l.mode==='daily'||l.mode==='review')).map(l=>l.pid));
  return { ids, done: ids.filter(id=>doneToday.has(id)).length, rewarded: (B.data?.days||[]).some(d=>d.day===today()) };
}

/* ── 화면 진입 ── */
async function openBull(){
  S.tab='bull'; B.view='home'; B.run=null; render(); scrollTo(0,0);
  await bLoad(); B.force=true; render(); B.force=false;
}
async function bLoad(){ try{ B.data = await rpc('hq_bull_get',{p_code:S.code}); await cLoadTickets(); bxLoad(); }catch(e){ toast('😥 '+e.message); } }
function bRender(){ B.force=true; render(); B.force=false; }

/* ── 황소 홈 ── */
const B_FOE = {1:'숲 젤리',2:'퍼즐 골렘',3:'별자리 여우',4:'룬 드래곤'};
const bFoe = p => `<div class="foe"><img src="art/m${p.level}.webp" alt=""><div><div class="j" style="font-size:18px">${B_FOE[p.level]} 등장!</div><div style="font-size:13px;opacity:.9">문제를 풀어 물리치자</div></div></div>`;
function viewBull(){
  if (!B.data) return `<div class="empty"><div class="big">🐂</div>황소 도전을 불러오는 중…</div>`;
  if (B.run) return viewBullRun();
  if (B.view==='mockres' && B.mockResult) return viewBullMockResult();
  const st = B.data.state, ph = bPhase(), dd = bDday(), wk = bWeek();
  if (!st.diag) return `<div class="bullhero"><div class="bullface">🐂</div><div class="j" style="font-size:26px">황소 도전</div>
      <p>황소 수학학원 레벨테스트를 향한 3개월 여정!<br>먼저 <b>진단평가 18문제</b>로 지금 실력을 알아볼게요.</p>
      <p class="muted" style="color:#fff;opacity:.85">6개 영역 × 3문제 · 약 25분 · 모르면 비워도 괜찮아요</p>
      <button class="btn gold" onclick="bStartDiag()">${bDiagProgress().n?`💾 이어서 풀기 (${bDiagProgress().n}/18 저장됨)`:'진단평가 시작하기'}</button></div>${bParentBox()}`;
  const ms = bMission(), wr = bWrongs(), due = wr.filter(w=>w.isDue).length;
  const mocks = B.data.mocks||[], lastMock = mocks.at(-1), best = mocks.length?Math.max(...mocks.map(m=>Math.round(m.score/m.max*100))):null;
  let h = `<div class="bullhero"><div style="display:flex;align-items:center;gap:12px"><div class="bullface">🐂</div>
    <div style="flex:1"><div class="j" style="font-size:22px">황소 도전 ${dd!==null?`<span class="dday">D-${Math.max(0,dd)}</span>`:''}</div>
    <div style="opacity:.9">${ph.n}단계 · ${ph.t} (${wk}주차)</div></div></div>
    <div class="phases">${B_PHASE.map(p=>`<div class="${p.n<ph.n?'done':p.n===ph.n?'on':''}"><b>${p.n}</b>${p.t}</div>`).join('')}</div></div>`;
  h += bxEventHtml('in');
  h += `<div class="card bullmission"><div style="display:flex;align-items:center;gap:10px"><div class="j" style="font-size:20px;flex:1">⚔️ 오늘의 미션</div>
    <span class="j" style="color:var(--main);font-size:18px">${ms.done}/10</span></div>
    <div class="prog" style="margin:8px 0 12px"><i style="width:${ms.done*10}%"></i></div>
    ${ms.rewarded?`<div class="j" style="color:var(--green)">✅ 오늘 미션 완료! 내일 또 만나요 🐂</div><button class="btn gray block" style="margin-top:10px" onclick="bChooseFree()">더 풀어 보기 (연습)</button>`
      : `<button class="btn block" onclick="bStartMission()">${ms.done?'이어서 풀기':'미션 시작'} · 약 60분</button>
         <div class="muted" style="margin-top:6px">오답 복습 · 영역별 내 레벨 · 한 단계 위 도전 · 다 풀면 보상!</div>
         <div class="bonusbox" style="justify-content:flex-start;margin-top:8px"><span class="bd">💪 어려운 문제 정답마다 +5~30코인</span><span class="bp">🌟 7개 이상 맞히면 +30~100코인</span></div>`}</div>`;
  h += rkCard() + cTicketCard();
  const dp = bDiagProgress();
  if (dp.n) h += `<div class="card" style="border:2px solid var(--gold);background:#FFF8E5"><div class="j" style="font-size:18px">💾 진단평가 다시 보기 · ${dp.n}/18 저장됨</div>
    <div class="muted">남은 ${18-dp.n}문제를 풀면 새 레벨이 정해져요. 그 전까지는 예전 레벨로 미션이 나와요.</div>
    <button class="btn gold block" style="margin-top:10px" onclick="bStartDiag(true)">이어서 풀기</button></div>`;
  h += `<div class="h2">📊 영역별 실력 <small><button class="btn gray sm" onclick="bRetakeDiag()">${dp.n?'💾 진단평가 이어서':'🔁 진단평가 다시 보기'}</button></small></div><div class="card">${B_AREAS.map(a=>{ const w=bAreaWindow(a.k), acc=bAcc(a.k), L=bLevelFor(a.k);
    return `<div class="arow"><span class="ae">${a.e}</span><div style="flex:1;min-width:0"><div style="display:flex;gap:6px;align-items:center"><span class="j">${a.n}</span>
      <span class="lvb" style="background:${B_LVC[L]}">L${L} ${B_LV[L]}</span>${w.L<L?'':''}</div>
      <div class="abar"><i style="width:${w.n?w.ok/8*100:0}%"></i></div>
      <div class="muted" style="font-size:12px">${w.L<4?`다음 레벨까지: 최근 문제 8개 중 ${Math.min(w.ok,8)}개 정답`:'최고 레벨! 실전 감각 유지'}${acc!==null?` · 최근 정답률 ${Math.round(acc*100)}%`:''}</div></div></div>`; }).join('')}</div>`;
  h += `<div class="grid2">
    <div class="card" onclick="bStartReview()" style="cursor:pointer"><div class="j">📕 오답노트</div><div class="big2">${wr.length}</div><div class="muted">${due?`오늘 복습 ${due}문제`:'오늘 복습할 문제 없음'}</div></div>
    <div class="card" onclick="bStartMock()" style="cursor:pointer"><div class="j">🏆 실전 모의고사</div><div class="big2">${lastMock?(lastMock.max===60?lastMock.score+'/60':Math.round(lastMock.score/lastMock.max*100)+'점'):'-'}</div>${lastMock?`<div class="muted" style="font-size:12px">${bClassOf(Math.round(lastMock.score/lastMock.max*60)).name}</div>`:''}<div class="muted">${best!==null?`최고 ${best}점 · `:''}실전 형식 30문제 80분</div></div></div>`;
  const days = B.data.days||[]; const last14 = Array.from({length:14},(_,i)=>addDays(today(), i-13));
  h += `<div class="h2">🔥 최근 2주</div><div class="card"><div class="dots">${last14.map(d=>{ const x=days.find(y=>y.day===d); const dt=new Date(d+'T00:00:00');
    return `<div class="dot ${x?'ok':''} ${d===today()?'td':''}" title="${d}"><span>${x?Math.round(x.correct/x.done*100)+'%':''}</span><b>${DOW[dt.getDay()]}</b></div>`; }).join('')}</div>
    <div class="muted" style="margin-top:6px">미션 완료 ${days.filter(d=>last14.includes(d.day)).length}일 · 지금까지 푼 문제 ${bLogs().length}개</div></div>`;
  if (mocks.length){ const rec = mocks.slice(-3), avg = Math.round(rec.reduce((a,m)=>a+m.score/m.max*100,0)/rec.length);
    h += `<div class="h2">🔮 최근 ${rec.length}회 평균 ${avg}점이라면?</div>` + predictHtml(avg, 100, 'bull', '황소 레벨테스트 예측'); }
  if (mocks.length) h += `<div class="h2">📈 모의고사 기록</div><div class="card">${mocks.slice(-6).reverse().map(m=>`<div class="list-row"><span class="muted">${md(m.at)}</span><div style="flex:1"><div class="abar"><i style="width:${m.score/m.max*100}%;background:linear-gradient(90deg,#FDCB6E,#E17055)"></i></div></div><b class="j">${Math.round(m.score/m.max*100)}점</b></div>`).join('')}</div>`;
  const genLeft = (B.data.gen||[]).filter(g=>!bAttempts()['g'+g.id]).length;
  h += `<div class="h2">🤖 AI 새 문제</div><div class="card"><div class="muted">문제은행 ${ (window.BULL_BANK||[]).length }문제 + AI가 만든 문제 ${ (B.data.gen||[]).length }개 (안 푼 문제 ${genLeft}개)</div>
    ${S.ai&&S.ai.on?`<button class="btn sm" style="margin-top:8px;background:#7A3FC0;box-shadow:0 4px 0 #5B2B94" ${B.genBusy?'disabled':''} onclick="bGenWeak()">${B.genBusy?'🤖 만드는 중… (1분쯤)':'🤖 약한 영역 새 문제 6개 만들기'}</button>
      <div class="muted" style="font-size:12px;margin-top:6px">AI가 만든 문제는 한 번 더 풀어 보고 답이 맞는 것만 남겨요. 그래도 이상하면 🚩 신고해 주세요.</div>`
      :`<div class="muted" style="margin-top:6px">부모 탭에서 Gemini 키를 연결하면 문제를 다 풀어도 새 문제가 계속 생겨요.</div>`}</div>`;
  h += bParentBox();
  return h;
}
function bParentBox(){
  if (!isParentMode() && S.role==='kid') return '';
  const t = B.data?.state?.target_date || '';
  return `<div class="h2">👨‍👩‍👧 부모님 설정</div><div class="card"><label class="lbl" style="margin-top:0">황소 레벨테스트 목표 날짜 (D-day)</label>
    <div style="display:flex;gap:8px"><input class="field" type="date" id="bTarget" value="${t}" style="flex:1"><button class="btn sm" onclick="bSetTarget()">저장</button></div>
    <p class="muted" style="font-size:12px">단계(1~4단계)는 시작한 날부터 주 단위로 올라가요. 실력은 하람이가 푼 결과로 영역마다 자동 조정돼요.</p></div>`;
}
async function bSetTarget(){ const v=$('#bTarget').value; if(!v) return; const pin = await needParent(); if(!pin) return;
  try{ await rpc('hq_bull_set_target',{p_code:S.code,p_pin:pin,p_date:v}); await bLoad(); bRender(); toast('D-day를 저장했어요 🐂'); }catch(e){ toast('😥 '+e.message); } }

/* ── 풀기 시작 ── */
function bStart(mode, pids, opts={}){
  const list = pids.map(bById).filter(Boolean);
  if (!list.length) return toast('풀 문제가 없어요');
  B.run = { mode, list, i:0, ans:{}, hint:{}, checked:{}, ok:{}, t0:Date.now(), qt:Date.now(), endsAt: opts.minutes ? Date.now()+opts.minutes*60000 : 0, title: opts.title||'' };
  if (mode==='daily'){ const done = new Set(bLogs().filter(l=>l.day===today() && (l.mode==='daily'||l.mode==='review')).map(l=>l.pid)); const k = list.findIndex(p=>!done.has(p.pid)); B.run.i = k<0?list.length-1:k; list.forEach(p=>{ if(done.has(p.pid)){ B.run.checked[p.pid]=true; B.run.ok[p.pid]=bLogs().filter(l=>l.pid===p.pid&&l.day===today()).at(-1)?.c; } }); }
  bRender(); scrollTo(0,0); bTick();
}
function bStartDiag(retake){
  const bank = window.BULL_BANK||[], att = bAttempts(), used = new Set(), prog = bDiagProgress();
  if (B.data?.state?.diag) retake = true;               // 이미 한 번 본 적 있으면 새 문제로
  const ids = B_AREAS.flatMap(a=>[1,2,3].map(L=>{
    if (prog.done[a.k+'-'+L]) return null;              // 이미 푼 칸은 건너뛰기 (이어서 풀기)
    let d = null;
    if (retake){ // 다시 볼 때는 이미 답을 본 문제 말고, 같은 영역·레벨의 안 푼 문제로
      const pool = bank.filter(p=>p.area===a.k && p.level===L && p.type==='num' && !att[p.id] && !used.has(p.id));
      d = pool[Math.floor(Math.random()*pool.length)] || bank.find(p=>p.area===a.k && p.level===L && !att[p.id] && !used.has(p.id));
    }
    d = d || bank.find(p=>p.area===a.k&&p.level===L&&p.diag) || bank.find(p=>p.area===a.k&&p.level===L);
    if (d) used.add(d.id); return d && d.id; })).filter(Boolean);
  if (!ids.length) return bFinishDiag(prog);           // 다 풀었는데 결과만 저장 안 된 경우
  bStart('diag', ids, {title: retake ? '진단평가 다시 보기' : '진단평가'});
  B.run.diagPrev = prog.done; B.run.diagTotal = 18; B.run.diagDone0 = prog.n;
  bRender();
  if (prog.n) toast(`💾 저장된 ${prog.n}문제에 이어서 풀어요`);
}
async function bRetakeDiag(){
  if (bDiagProgress().n) return bStartDiag(true);      // 풀던 게 있으면 PIN 없이 이어서
  const pin = await needParent(); if (!pin) return;
  if (!await confirmBox(`<div class="bigemoji">🔁</div><h3>진단평가를 다시 볼까요?</h3>
    <p>이번에는 <b>처음 보는 새 문제 18개</b>로 봐요.<br><span class="muted">다 풀면 영역별 시작 레벨이 새로 정해지고, 오늘 미션도 새 레벨로 다시 만들어져요. 푼 문제는 바로 저장돼서 중간에 나가도 이어서 풀 수 있어요.</span></p>`,'다시 보기','btn gold')) return;
  bStartDiag(true);
}
function bStartMission(){ const ms = bMission(); bStart('daily', ms.ids, {title:'오늘의 미션'}); }
function bStartReview(){ const due = bWrongs().filter(w=>w.isDue).map(w=>w.pid); const all = bWrongs().map(w=>w.pid);
  const ids = (due.length?due:all).slice(0,10); if(!ids.length) return toast('오답노트가 비어 있어요! 👍'); bStart('review', ids, {title: due.length?'오답 복습':'오답 미리 복습'}); }
function bChooseFree(){
  modal(`<h3>어떤 영역을 더 풀까?</h3><div class="chips" style="justify-content:center">${B_AREAS.map(a=>`<button class="pick" onclick="closeModal(true);bStartFree('${a.k}')">${a.e} ${a.n}</button>`).join('')}</div>
    <button class="btn gray block" style="margin-top:14px" onclick="closeModal(true)">닫기</button>`);
}
function bStartFree(area){ const ex=new Set(), ids=[]; for(let i=0;i<5;i++){ const p=bPick(area, bLevelFor(area), ex); if(p){ids.push(p.pid);ex.add(p.pid);} } bStart('free', ids, {title: bArea(area).n+' 연습'}); }
/* 실전 모의고사 = 황소 입학테스트 형식: 30문제 · 80분 · 모두 주관식 단답형
   (공개된 후기 기준. 연산·개념 비중이 커서 수와 연산은 연산 문제를 더 넣음) */
const B_MOCK = { n:30, minutes:80, pts:2 };
const B_CLASS = [ {min:50,n:'경시반'}, {min:40,n:'심화반'}, {min:30,n:'실력반'}, {min:20,n:'일품반'} ];
function bClassOf(score60){ const c = B_CLASS.find(x=>score60>=x.min); const next = [...B_CLASS].reverse().find(x=>x.min>score60);
  return { name: c ? c.n : '아직 반 배정 전', next: next ? {n:next.n, need:next.min-score60} : null }; }
function bStartMock(){
  const ph = bPhase(), levels = ph.n<=2 ? [1,2,2,3,3] : [2,3,3,4,4], ex=new Set(), ids=[];
  B_AREAS.forEach(a=>levels.forEach(L=>{ const p=bPick(a.k,L,ex,true) || bPick(a.k,Math.max(1,L-1),ex,true); if(p){ids.push(p.pid);ex.add(p.pid);} }));
  // 연산 문제(calc-)를 앞쪽에, 나머지는 섞어서 — 실제 시험처럼 쉬운 연산부터
  const calc = ids.filter(id=>id.startsWith('calc-')), rest = ids.filter(id=>!id.startsWith('calc-')).sort(()=>Math.random()-.5);
  const list = calc.concat(rest).slice(0, B_MOCK.n);
  confirmBox(`<div class="bigemoji">🏆</div><h3>황소 실전 모의고사</h3><p><b>${list.length}문제 · ${B_MOCK.minutes}분 · 모두 주관식</b><br><span class="muted">실제 입학테스트 형식이에요. 끝까지 정답을 알려 주지 않아요.</span></p>`,'시작!','btn gold')
    .then(ok=>{ if(ok) bStart('mock', list, {minutes:B_MOCK.minutes, title:'황소 실전 모의고사'}); });
}

/* ── 문제 화면 ── */
function bTick(){
  clearInterval(B.timer);
  B.timer = setInterval(()=>{ const r=B.run, el=$('#bClock'); if(!r){ clearInterval(B.timer); return; } if(!el) return;
    if (r.endsAt){ const left=Math.max(0,r.endsAt-Date.now()); el.textContent=`${String(Math.floor(left/60000)).padStart(2,'0')}:${String(Math.floor(left%60000/1000)).padStart(2,'0')}`;
      if(left<=0){ clearInterval(B.timer); toast('⏰ 시간 끝! 제출할게요'); bSubmitMock(true); } }
    else { const s=Math.floor((Date.now()-r.qt)/1000); el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; } }, 1000);
}
function viewBullRun(){
  const r = B.run, p = r.list[r.i], mock = r.mode==='mock', a = bArea(p.area);
  const v = r.ans[p.pid] ?? '', checked = !mock && r.checked[p.pid], ok = r.ok[p.pid], solving = checked && cSolving(p), own = checked && cOn(p) && cState(p).solved, lock = checked && !solving;
  let input;
  if (p.type==='choice') input = `<div class="opts">${p.choices.map((c,k)=>`<button class="opt bopt ${String(v)===String(k)?'sel':''} ${lock&&(ok||own)&&k===p.answer?'right':''} ${solving&&cState(p).wrong.includes(String(k))?'wrong':''}" ${lock?'disabled':''} onclick="bSetAns(${k})"><b>${'①②③④'[k]}</b> ${c}</button>`).join('')}</div>`;
  else input = `<div class="ans"><input class="field bnum" id="bInput" inputmode="decimal" autocomplete="off" value="${esc(v)}" ${lock?'disabled':''} placeholder="답"> ${p.unit?`<span class="j" style="font-size:20px">${esc(p.unit)}</span>`:''}</div>`;
  let h = `<div id="bullRun"><div class="exbar"><div><div class="j" style="font-size:15px">${esc(r.title)}</div><div style="font-size:12px;opacity:.85">${r.mode==='diag'?`${(r.diagDone0||0)+r.i+1} / 18 · 푼 문제는 바로 저장돼요`:`${r.i+1} / ${r.list.length}`}</div></div>
    <div class="exclock j" id="bClock">${r.endsAt?'--:--':'0:00'}</div><button class="btn gray sm" onclick="bQuit()">${r.mode==='diag'?'💾 저장하고 나가기':'나가기'}</button></div>
    ${mock?`<div class="jump">${r.list.map((x,k)=>`<button class="${(r.ans[x.pid]??'')!==''?'done':''} ${k===r.i?'cur':''}" onclick="bGo(${k})">${k+1}</button>`).join('')}</div>`
      :`<div class="prog" style="margin:10px 0 0"><i style="width:${(Object.keys(r.checked).length)/r.list.length*100}%"></i></div>${bxRunHtml()}`}
    <div class="card bq">${mock?'':bFoe(p)}<div class="qhead"><span class="chip" style="--c:#636E72">${a.e} ${a.n}</span><span class="lvb" style="background:${B_LVC[p.level]}">L${p.level} ${B_LV[p.level]}</span>
      ${r.twin?.[p.pid]?`<span class="tag" style="background:#FFF3CD">${r.twinSame[p.pid]?'👯 쌍둥이 문제':'👯 비슷한 문제'}</span>`:''}${p.gen?'<span class="tag" style="background:#EFE5FA">🤖 AI 문제</span>':''}<span class="pts">${mock?'5점':`+${B_XP[p.level]} XP`}</span></div>
      <div class="qtext" style="font-size:18px">${p.q}</div>${p.fig?`<div class="fig">${p.fig}</div>`:''}
      ${input}
      ${!mock && !checked && r.hint[p.pid] ? `<div class="aibox">🧭 ${esc(r.hint[p.pid])}</div>` : ''}
      ${checked && (ok||own) ? `<div class="bres ok">${cVictory(p)}${rkMove(p)}
        ${own?`<details><summary class="j">📝 다른 풀이와 견주어 보기</summary><div class="explain" style="color:var(--ink)">${p.solution}</div></details>`:`<div class="explain" style="color:var(--ink)">📝 ${p.solution}</div>`}</div>` : ''}
      ${checked && !ok && !own ? (solving ? cHtml(p) : `<div class="bres no"><div class="j" style="font-size:20px">📕 오답노트에 담아 뒀어</div><div>정답은 비밀! 나중에 다시 도전해서 네가 직접 찾아보자.</div></div>`) : ''}
      ${checked && p.gen ? `<button class="btn gray sm" style="margin-top:6px" onclick="bReport(${p.gen})">🚩 문제가 이상해요</button>` : ''}
    </div>
    <div style="display:flex;gap:10px">${mock ? `<button class="btn gray" ${r.i===0?'disabled':''} onclick="bGo(${r.i-1})">← 이전</button>
        ${r.i<r.list.length-1?`<button class="btn" style="flex:1" onclick="bSaveInput();bGo(${r.i+1})">다음 →</button>`:`<button class="btn gold" style="flex:1" onclick="bSaveInput();bSubmitMock(false)">제출하기</button>`}`
      : solving ? `<button class="btn gray" onclick="bNext()">나중에 할래</button><button class="btn" style="flex:1" onclick="cRetry()">⚔️ 다시 도전</button>`
      : checked && cTwinOk(p) ? `<button class="btn gray" onclick="bNext()">넘어가기</button><button class="btn gold" style="flex:1" ${cState(p).twinWait?'disabled':''} onclick="cTwin()">${cState(p).twinWait?'👯 문제를 만드는 중…':'👯 비슷한 문제 하나 더!'}</button>`
      : checked ? `<button class="btn green block" onclick="bNext()">${r.i<r.list.length-1?'다음 문제 →':'결과 보기 🎉'}</button>`
      : `${r.hint[p.pid]?'':`<button class="btn gray" ${r.hintBusy?'disabled':''} onclick="bHint()">${r.hintBusy?'생각 중…':B.ticket?`🎟️ 생각 질문 (${B.ticket.left}장)`:'🧭 생각 질문'}</button>`}<button class="btn" style="flex:1" onclick="bCheck()">확인</button>`}</div></div>`;
  return h;
}
function bSetAns(k){ const r=B.run, p=r.list[r.i]; r.ans[p.pid]=k; bRender(); }
function bSaveInput(){ const el=$('#bInput'); if(el && B.run) B.run.ans[B.run.list[B.run.i].pid]=el.value.trim(); }
function bGo(k){ bSaveInput(); B.run.i=Math.max(0,Math.min(B.run.list.length-1,k)); B.run.qt=Date.now(); bRender(); scrollTo(0,0); }
function bIsRight(p, v){
  if (v===undefined || v===null || String(v).trim()==='') return false;
  if (p.type==='choice') return Number(v)===Number(p.answer);
  const s = String(v).replace(/[,\s]/g,'').replace(/[^0-9.\-]/g,'');
  return s!=='' && Math.abs(Number(s)-Number(p.answer))<1e-9;
}
async function bCheck(){
  const r=B.run, p=r.list[r.i]; bSaveInput();
  const v = r.ans[p.pid]; if (v===undefined || String(v).trim()==='') return toast('답을 넣어 줘!');
  const ok = bIsRight(p, v); if (r.checked[p.pid]) return; r.checked[p.pid]=true; r.ok[p.pid]=ok; r.combo = ok ? (r.combo||0)+1 : 0;
  const from = rkNow().rank;
  ok ? (beep(p.level>=3?[523,659,784,1047]:[659,880],.09), confetti(p.level>=3?160:40)) : beep([330,262],.12);
  bRender();
  const mode = r.twin?.[p.pid] ? 'free' : r.mode==='daily' && bWrongs().some(w=>w.pid===p.pid) ? 'review' : r.mode;
  try{ await rpc('hq_bull_answer',{p_code:S.code,p_pid:p.pid,p_area:p.area,p_level:p.level,p_correct:ok,p_answer:String(v),p_ms:Date.now()-r.qt,p_hint:!!r.hint[p.pid],p_mode:mode});
    (B.data.logs=B.data.logs||[]).push([p.pid, ok?1:0, today(), mode, p.area, p.level, r.hint[p.pid]?1:0]);
    r.rank = {...r.rank, [p.pid]:{from, to:rkNow().rank}}; cShow(p); if (ok) cLoadTickets().then(()=>cShow(p)); bxLoad(); }
  catch(e){ toast('😥 기록하지 못했어요: '+e.message); }
}
async function bNext(){
  const r=B.run;
  if (r.i < r.list.length-1){ r.i++; r.qt=Date.now(); bRender(); scrollTo(0,0); return; }
  clearInterval(B.timer);
  const n=r.list.length, c=r.list.filter(p=>r.ok[p.pid]).length;
  if (r.mode==='diag') return bFinishDiag();
  B.run=null; B.view='home';
  if (r.mode==='daily'){
    try{ const res = await rpc('hq_bull_finish',{p_code:S.code});
      if (!res.already){ beep([523,659,784,1047],.12); confetti(180);
        modal(`<div class="bigemoji">🐂</div><h3>오늘의 미션 완료!</h3><div class="bigscore j">${res.correct}<small>/${res.done}</small></div>
          <div class="j" style="color:#8a6500;font-size:19px">🎁 +${res.xp} XP · +${res.coins} 코인</div>${bonusHtml(res)}<p class="muted">${bCheer(res.correct/res.done)}</p>
          ${res.perf?'':`<p class="muted" style="font-size:12px">💡 10문제 중 7개 이상 맞히면 🌟 성과 보너스가 붙어요!</p>`}
          <div class="row"><button class="btn" onclick="closeModal()">최고야!</button></div>`, false);
        if (res.level_after>res.level_before) pushNotify('kid');
        if (S.role==='kid') sendMsg(`🐂 황소 미션 10문제 완료! ${res.correct}/${res.done} 맞혔어요 💪`); }
      await bLoad(); await sync(); }
    catch(e){ toast('😥 '+e.message); await bLoad(); }
  } else {
    modal(`<div class="bigemoji">${c/n>=0.7?'🎉':'💪'}</div><h3>${esc(r.title)} 끝!</h3><div class="bigscore j">${c}<small>/${n}</small></div><p class="muted">${bCheer(c/n)}</p>
      <div class="row"><button class="btn" onclick="closeModal()">확인</button></div>`);
    await bLoad();
  }
  bRender(); scrollTo(0,0);
}
const bCheer = r => r>=0.9 ? '완벽해! 황소가 기다리고 있어 🐂🔥' : r>=0.7 ? '아주 잘했어! 틀린 문제는 오답노트에서 다시 만나자 📕' : r>=0.5 ? '좋아, 절반 넘게 해냈어! 틀린 문제는 다시 도전해 보자 ✨' : '어려운 문제였지? 틀린 만큼 크는 거야. 내일 또 도전! 💪';
async function bFinishDiag(prog){
  const r = B.run || {list:[], ok:{}, title: B.data?.state?.diag ? '진단평가 다시 보기' : '진단평가'}, diag={}; const per={};
  const prev = prog ? prog.done : (r.diagPrev || {});
  B_AREAS.forEach(a=>{ const c = r.list.filter(p=>p.area===a.k && r.ok[p.pid]).length
      + [1,2,3].filter(L=>prev[a.k+'-'+L] && prev[a.k+'-'+L].c).length;
    per[a.k]=c; diag[a.k] = c<=1 ? 1 : c===2 ? 2 : 3; });
  const retake = r.title.includes('다시'); B.run=null;
  try{ await rpc('hq_bull_set_diag',{p_code:S.code,p_diag:diag}); }catch(e){ toast('😥 '+e.message); }
  await bLoad(); bRender(); scrollTo(0,0); beep([523,659,784],.1); confetti(120);
  modal(`<div class="bigemoji">🐂</div><h3>진단평가 끝!</h3><p class="muted">영역마다 시작 레벨을 정했어요</p>
    <div style="text-align:left">${B_AREAS.map(a=>`<div class="list-row"><span>${a.e}</span><span style="flex:1">${a.n}</span><span class="muted">${per[a.k]}/3</span><span class="lvb" style="background:${B_LVC[diag[a.k]]}">L${diag[a.k]} ${B_LV[diag[a.k]]}</span></div>`).join('')}</div>
    <p class="muted">내일부터 매일 10문제 미션이 기다려요. 오늘 바로 시작해도 좋아!</p><div class="row"><button class="btn" onclick="closeModal(true)">좋아!</button></div>`);
  if (S.role==='kid') sendMsg(`🐂 황소 도전 진단평가를 ${retake?'다시 봤어요':'마쳤어요'}! ${Object.values(per).reduce((a,b)=>a+b,0)}/18 맞혔어요`);
}
async function bSubmitMock(auto){
  const r=B.run; if(!r) return; bSaveInput();
  const left = r.list.filter(p=>(r.ans[p.pid]??'')==='').length;
  if (!auto && left && !await confirmBox(`<h3>${left}문제를 안 풀었어요</h3><p class="muted">그래도 제출할까요?</p>`,'제출','btn gold')) return;
  clearInterval(B.timer);
  const per = {}; let score=0;
  const res = r.list.map(p=>{ const ok=bIsRight(p, r.ans[p.pid]); per[p.area]=per[p.area]||[0,0]; per[p.area][1]++; if(ok){ per[p.area][0]++; score+=B_MOCK.pts; } return {p, ok, a:r.ans[p.pid]}; });
  const max = r.list.length*B_MOCK.pts, minutes = Math.round((Date.now()-r.t0)/60000);
  try{
    await Promise.all(res.map(x=>rpc('hq_bull_answer',{p_code:S.code,p_pid:x.p.pid,p_area:x.p.area,p_level:x.p.level,p_correct:x.ok,p_answer:String(x.a??''),p_ms:0,p_hint:false,p_mode:'mock'})));
    const out = await rpc('hq_bull_mock_submit',{p_code:S.code,p_score:score,p_max:max,p_minutes:minutes,p_detail:{areas:per}});
    B.mockResult = { res, score, max, per, minutes, xp:out.xp, coins:out.coins, bonus:{base:out.base, diff:out.diff, perf:out.perf} };
    if (out.level_after>out.level_before) pushNotify('kid');
    if (S.role==='kid') sendMsg(`🏆 황소 실전 모의고사 ${Math.round(score/max*100)}점! (${minutes}분)`);
  }catch(e){ toast('😥 '+e.message); B.mockResult = { res, score, max, per, minutes, xp:0, coins:0 }; }
  B.run=null; B.view='mockres'; await bLoad(); await sync(); bRender(); scrollTo(0,0); beep([523,659,784,1047],.12); confetti(150);
}
function viewBullMockResult(){
  const m = B.mockResult, pct = Math.round(m.score/m.max*100);
  let h = `<button class="btn gray sm" style="margin-top:14px" onclick="B.view='home';bRender();scrollTo(0,0)">← 황소 도전</button>
    <div class="card" style="text-align:center;margin-top:12px"><div class="j" style="font-size:19px">🏆 실전 모의고사 결과</div>
    <div class="bigscore j">${m.score}<small>/${m.max}점</small></div><div class="muted">${m.res.filter(x=>x.ok).length}/${m.res.length}문제 · ${m.minutes}분</div>
    ${(()=>{ const c = bClassOf(Math.round(m.score/m.max*60)); return `<div class="classb">🐂 예상 반: <b>${c.name}</b>${c.next?` · ${c.next.n}까지 ${c.next.need}점(${Math.ceil(c.next.need/2)}문제)`:' · 최고 반!'}</div>`; })()}
    <div class="muted" style="font-size:12px">후기에 알려진 커트라인(일품 20 · 실력 30 · 심화 40 · 경시 50점, 해마다 다름)과 1문제 2점(60점 만점)을 가정한 참고용이에요.</div>
    ${m.xp?`<div class="j" style="color:#8a6500">🎁 +${m.xp} XP · +${m.coins} 코인</div>${bonusHtml(m.bonus)}`:'<div class="muted">모의고사 보상은 3일에 한 번 받아요</div>'}
    <p>${pct>=80?'황소 실전 수준에 가까워요! 🐂🔥':pct>=60?'좋아요! 틀린 유형만 잡으면 돼요 💪':'실전은 원래 어려워요. 영역별로 차근차근 올라가요 ✨'}</p></div>
    ${predictHtml(m.score, m.max, 'bull')}
    <div class="h2">영역별</div><div class="card">${B_AREAS.map(a=>{ const x=m.per[a.k]||[0,0]; return `<div class="sbar"><span class="j" style="font-size:14px">${a.e} ${a.n}</span><div class="sbt"><i style="width:${x[1]?x[0]/x[1]*100:0}%;background:var(--main)"></i></div><b>${x[0]}/${x[1]}</b></div>`; }).join('')}</div>
    <div class="h2">틀린 문제</div>${m.res.some(x=>!x.ok)?`<div class="card"><div class="muted">정답은 비밀이에요. 생각 도우미와 함께 스스로 찾아보자!</div><button class="btn block" style="margin-top:10px" onclick="bRetryMock()">🧭 틀린 문제 다시 도전하기</button></div>`:''}`;
  h += m.res.filter(x=>!x.ok).map(x=>`<div class="card q2"><div class="qhead"><span class="chip" style="--c:#636E72">${bArea(x.p.area).e} ${bArea(x.p.area).n}</span><span class="lvb" style="background:${B_LVC[x.p.level]}">L${x.p.level}</span></div>
    <div class="qtext">${x.p.q}</div>${x.p.fig?`<div class="fig">${x.p.fig}</div>`:''}
    <div class="myans">내 답: ${x.a===undefined||x.a===''?'(안 풀었어요)':x.p.type==='choice'?'①②③④'[x.a]+' '+x.p.choices[x.a]:esc(x.a)}</div>
    </div>`).join('') || `<div class="card">모두 맞혔어요! 🎉</div>`;
  return h;
}
function bRetryMock(){ const ids = B.mockResult.res.filter(x=>!x.ok).map(x=>x.p.pid); bStart('free', ids, {title:'모의고사 오답 도전'}); }
async function bQuit(){
  const r=B.run; if(!r) return;
  if (r.mode==='diag'){ const n = (r.diagDone0||0) + Object.keys(r.checked).length; toast(`💾 ${n}/18 저장했어요. 다음에 이어서 풀 수 있어요`); }
  if (r.mode==='mock' && !await confirmBox('<h3>모의고사를 그만둘까요?</h3><p class="muted">지금까지 푼 답은 저장되지 않아요.</p>','그만두기','btn red')) return;
  clearInterval(B.timer); B.run=null; B.view='home'; await bLoad(); bRender(); scrollTo(0,0);
}
async function bReport(id){
  if (!await confirmBox('<h3>이 AI 문제를 신고할까요?</h3><p class="muted">문제가 이상하거나 답이 틀린 것 같으면 신고해 주세요. 다시 나오지 않아요.</p>','신고','btn red')) return;
  try{ await rpc('hq_bull_report',{p_code:S.code,p_id:id}); toast('신고했어요. 고마워요! 🚩'); }catch(e){ toast('😥 '+e.message); }
}

/* ── AI 새 문제 ── */
async function bGen(area, level, silent){
  if (B.genBusy) return; B.genBusy = true; if(!silent) bRender();
  try{
    const avoid = bAll().filter(p=>p.area===area && p.level===level).slice(-12).map(p=>String(p.q).replace(/<[^>]+>/g,' ').slice(0,80));
    const r = await fetch(`${SB_URL}/functions/v1/hq-ai`,{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY},body:JSON.stringify({action:'gen',code:S.code,area,level,n:6,avoid})});
    const d = await r.json();
    if (d.error){ if(!silent) toast('😥 '+(d.error==='no_key'?'부모 탭에서 Gemini 키를 연결해 주세요':d.error)); }
    else { (B.data.gen=B.data.gen||[]).push(...(d.gen||[])); if(!silent) toast(`🤖 ${bArea(area).n} L${level} 새 문제 ${d.kept}개를 만들었어요`); }
  }catch(e){ if(!silent) toast('😥 AI에 연결하지 못했어요'); }
  B.genBusy = false; if (!B.run) bRender();
}
function bGenWeak(){ const a = B_AREAS.map(x=>({k:x.k, acc:bAcc(x.k)??0.5})).sort((x,y)=>x.acc-y.acc)[0]; bGen(a.k, bLevelFor(a.k), false); }

/* ── 다른 화면에서 쓰는 카드 ── */
function bullHomeCard(){
  const ms = B.data && B.data.state?.diag ? bMission() : null, dd = B.data ? bDday() : null;
  return `<div class="card excta" style="border-color:#F5C7A9;background:linear-gradient(135deg,#fff,#FFF1E6)" onclick="openBull()"><div style="font-size:40px">🐂</div>
    <div style="flex:1"><div class="j" style="font-size:19px">황소 도전${dd!==null?` <span class="dday" style="background:#E17055">D-${Math.max(0,dd)}</span>`:''}</div>
    <div class="muted">${!B.data?'황소 수학학원 레벨테스트 3개월 준비':!B.data.state?.diag?'먼저 진단평가부터!':ms.rewarded?'오늘 미션 완료 ✅':`오늘의 미션 ${ms.done}/10`}</div></div><span class="j" style="font-size:22px;color:#E17055">›</span></div>`;
}
