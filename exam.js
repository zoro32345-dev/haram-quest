/* 하람 퀘스트 · 영재원 도전 (모의고사 풀기 · 결과 · 부모 채점)
   - 숫자·객관식·식 만들기는 바로 자동 채점, 서술형은 Gemini AI가 먼저 채점(키가 있을 때) → 엄마·아빠가 확인·수정
   - 채점이 끝나면 보상: XP = 점수 + 30, 코인 = 점수 ÷ 4 + 10
   - 푸는 중인 답은 이 기기에 임시 저장돼서 화면이 바뀌어도 사라지지 않음 */
const EX = { view:'list', set:null, answers:{}, startedAt:0, endsAt:0, timer:null, detail:null, detailId:null, scores:{} };
const examMax = s => s.items.reduce((a,i)=>a+PTS(i),0);
const draftKey = id => 'exdraft_'+id;

function viewExam(){
  if (EX.view==='solve' && EX.set) return viewSolve();
  if (EX.view==='detail') return viewExamDetail();
  return viewExamList();
}

/* ── 목록 ── */
function viewExamList(){
  const ex = S.data.exams||[];
  const best = id => { const g = ex.filter(e=>e.set_id===id && e.status==='graded'); return g.length ? Math.max(...g.map(e=>e.total)) : null; };
  const pend = id => ex.some(e=>e.set_id===id && e.status==='pending');
  const card = s => { const b=best(s.id), d=ls.get(draftKey(s.id),null), mx=examMax(s);
    return `<div class="card excard"><div style="display:flex;gap:8px;align-items:center"><div class="j" style="font-size:18px;flex:1">${esc(s.name)}</div>
      ${b!==null?`<span class="tag" style="background:#E6F9F2">최고 ${b}/${mx}</span>`:''}${pend(s.id)?'<span class="tag" style="background:#FFF3CD">⏳ 채점 중</span>':''}</div>
      <div class="muted">${s.desc?esc(s.desc)+' · ':''}${s.items.length}문항 · ${mx}점${s.minutes?` · ⏱ ${s.minutes}분`:' · 시간 제한 없음'}</div>
      <button class="btn ${s.mode==='exam'?'pink':''} sm" style="margin-top:10px" onclick="startExam('${s.id}')">${d?'이어서 풀기 ✏️':'시작하기'}</button></div>`; };
  let h = `<div class="h2">🧠 영재원 도전</div>
    <div class="card" style="background:#FFF8E5"><div class="j" style="color:#8a6500">보상: 점수 + 30 XP · 점수÷4 + 10 코인</div>
    <div class="muted">숫자·객관식은 바로 채점돼요. 서술형은 엄마·아빠가 채점하면 보상이 들어와요.</div></div>`;
  h += `<div class="h2">✏️ 연습문제</div>` + SETS.filter(s=>s.mode==='practice').map(card).join('');
  h += `<div class="h2">🏆 실전 모의고사</div>` + SETS.filter(s=>s.mode==='exam').map(card).join('');
  const graded = ex.filter(e=>e.status==='graded').slice(0,5);
  if (graded.length){ const avg = Math.round(graded.reduce((a,e)=>a+e.total/e.max_score*100,0)/graded.length);
    h += `<div class="h2">🔮 최근 ${graded.length}회 평균 ${avg}점</div>` + predictHtml(avg, 100, 'gifted'); }
  if (ex.length){
    h += `<div class="h2">📊 내 기록</div><div class="card">` + ex.map(e=>`<div class="list-row" style="cursor:pointer" onclick="openExam(${e.id})">
      <div style="flex:1"><div class="j">${esc(e.set_name)}</div><div class="muted">${md(e.created_at)}${e.minutes?` · ${e.minutes}분`:''}</div></div>
      ${e.status==='graded'?`<span style="text-align:right"><span class="j" style="font-size:20px;color:var(--main)">${e.total}<span class="muted">/${e.max_score}</span></span><br><span class="muted" style="font-size:12px">상위 약 ${fmtTop(estimate(Math.round(e.total/e.max_score*100)).top)}%</span></span>`
        :`<span class="tag" style="background:#FFF3CD">⏳ 서술형 채점 중</span>`}</div>`).join('') + `</div>`;
  }
  return h;
}

/* ── 풀기 ── */
function startExam(id){
  const s = setById(id); if (!s) return;
  const d = ls.get(draftKey(id), null);
  EX.set = s; EX.answers = d?.answers || {}; EX.startedAt = d?.startedAt || Date.now();
  EX.endsAt = s.minutes ? (d?.endsAt || Date.now()+s.minutes*60000) : 0;
  saveDraft(); EX.view = 'solve'; S.tab = 'exam'; render(); scrollTo(0,0); startExamTimer();
}
function saveDraft(){ if (EX.set) ls.set(draftKey(EX.set.id), {answers:EX.answers, startedAt:EX.startedAt, endsAt:EX.endsAt}); }
function startExamTimer(){
  clearInterval(EX.timer);
  EX.timer = setInterval(()=>{
    if (EX.view!=='solve' || !EX.set){ clearInterval(EX.timer); return; }
    const el = $('#exClock'); if (!el) return;
    if (EX.endsAt){ const left = Math.max(0, EX.endsAt-Date.now()), m = Math.floor(left/60000), s = Math.floor(left%60000/1000);
      el.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
      $('#exBar')?.classList.toggle('warn', left < 10*60000);
      if (left<=0){ clearInterval(EX.timer); toast('⏰ 시간이 다 됐어요! 자동으로 제출할게요'); submitExam(true); } }
    else { const m = Math.floor((Date.now()-EX.startedAt)/60000); el.textContent = `${m}분째`; }
  }, 1000);
}
const answered = (it) => { const v = EX.answers[it.id]; return v!==undefined && v!==null && String(v).trim()!==''; };
function viewSolve(){
  const s = EX.set, done = s.items.filter(answered).length;
  let h = `<div class="exbar" id="exBar"><div><div class="j" style="font-size:15px">${esc(s.name)}</div><div style="font-size:12px;opacity:.85">${done}/${s.items.length} 답함</div></div>
    <div class="exclock j" id="exClock">${s.minutes?'--:--':'0분째'}</div>
    <button class="btn gold sm" onclick="submitExam(false)">제출</button></div>
    <div class="jump">${s.items.map((it,i)=>`<button class="${answered(it)?'done':''}" onclick="document.getElementById('q_${it.id}').scrollIntoView({behavior:'smooth',block:'start'})">${i+1}</button>`).join('')}</div>
    <div class="card sheet" id="examSheet">`;
  s.items.forEach((it,i)=>{
    const v = EX.answers[it.id] ?? '';
    let input = '';
    if (it.type==='num') input = `<div class="ans"><input class="field" style="width:9em" inputmode="decimal" data-q="${it.id}" value="${esc(v)}" placeholder="답">${it.unit?`<span class="j">${esc(it.unit)}</span>`:''}</div>`;
    else if (it.type==='choice') input = `<div class="opts">${it.options.map((o,k)=>`<label class="opt ${String(v)===String(k)?'sel':''}"><input type="radio" name="r_${it.id}" data-q="${it.id}" value="${k}" ${String(v)===String(k)?'checked':''}><span>${'①②③④⑤'[k]} ${o}</span></label>`).join('')}</div>`;
    else input = `<textarea class="field lined" rows="${it.type==='expr'?6:7}" data-q="${it.id}" placeholder="${it.type==='expr'?'한 줄에 식 하나씩 써요':'생각나는 것을 되도록 많이 써 보세요'}">${esc(v)}</textarea>`;
    h += `<div class="q" id="q_${it.id}"><div class="qhead"><span class="qnum j">${i+1}</span>
      <span class="tag">${esc(it.area)} · ${esc(it.kind)}</span><span class="pts">${PTS(it)}점${it.type==='open'?' · 엄마·아빠 채점':''}</span></div>
      <div class="qtext">${it.q}</div>${it.fig?`<div class="fig">${it.fig}</div>`:''}${it.hint?`<div class="muted">💡 ${esc(it.hint)}</div>`:''}${input}</div>`;
  });
  h += `</div><button class="btn green block" style="margin:14px 0" onclick="submitExam(false)">다 풀었어요! 제출하기</button>
    <button class="btn gray block" onclick="leaveExam()">잠깐 나가기 (답은 저장돼요)</button>`;
  return h;
}
function bindExam(){
  document.querySelectorAll('#examSheet [data-q]').forEach(el=>{
    const ev = el.type==='radio' ? 'change' : 'input';
    el.addEventListener(ev, ()=>{
      EX.answers[el.dataset.q] = el.value; saveDraft();
      if (el.type==='radio') el.closest('.opts').querySelectorAll('.opt').forEach(o=>o.classList.toggle('sel', o.contains(el)));
      const s=EX.set, done=s.items.filter(answered).length;
      const sub = $('#exBar div div:last-child'); if (sub) sub.textContent = `${done}/${s.items.length} 답함`;
      const idx = s.items.findIndex(x=>x.id===el.dataset.q); const jb = document.querySelectorAll('.jump button')[idx]; if (jb) jb.classList.toggle('done', answered(s.items[idx]));
    });
  });
}
function leaveExam(){ clearInterval(EX.timer); EX.view='list'; render(); scrollTo(0,0); }
async function submitExam(auto){
  const s = EX.set; if (!s) return;
  const left = s.items.filter(it=>!answered(it)).length;
  if (!auto && !await confirmBox(`<div class="bigemoji">📝</div><h3>제출할까요?</h3><p>${left?`아직 <b>${left}문제</b>를 안 풀었어요.<br>`:''}제출하면 고칠 수 없어요.</p>`,'제출!','btn green')) return;
  const autoS = {}; let autoScore = 0; const openIds = [];
  s.items.forEach(it=>{ if (it.type==='open'){ openIds.push(it.id); return; }
    const g = gradeAuto(it, EX.answers[it.id]); autoS[it.id] = g ? g.score : 0; autoScore += autoS[it.id]; });
  const minutes = Math.max(1, Math.round((Date.now()-EX.startedAt)/60000));
  try{
    const id = await rpc('hq_submit_exam',{p_code:S.code,p_set_id:s.id,p_set_name:s.name,p_answers:EX.answers,p_auto:autoS,
      p_auto_score:autoScore,p_open_ids:openIds,p_max:examMax(s),p_minutes:minutes});
    clearInterval(EX.timer); ls.del(draftKey(s.id));
    beep([523,659,784,1047],.1); confetti(120);
    const useAI = openIds.length && S.ai && S.ai.on;
    const msg = !openIds.length ? `📝 ${s.name} 다 풀었어요! 확인해 주세요 🙏`
      : useAI ? `📝 ${s.name} 다 풀었어요! AI 채점 결과 확인해 주세요 🙏` : `📝 ${s.name} 다 풀었어요! 서술형 ${openIds.length}문제 채점해 주세요 🙏`;
    if (S.role==='kid') sendMsg(msg);
    EX.set = null; toast(useAI ? '제출 완료! 🤖 AI가 서술형을 채점하고 있어요…' : openIds.length ? '제출 완료! 엄마·아빠가 서술형을 채점하면 보상이 들어와요' : '제출 완료! 엄마·아빠가 확인하면 보상이 들어와요');
    await sync(); await openExam(id);
    if (useAI) aiGrade(id);
  }catch(e){ toast('😥 '+e.message); }
}

/* ── 결과 · 채점 ── */
async function openExam(id){
  S.tab='exam'; EX.view='detail'; EX.detailId=id; EX.detail=null; EX.scores={}; render(); scrollTo(0,0);
  try{ EX.detail = await rpc('hq_get_exam',{p_code:S.code,p_id:id}); prefillAI(); render(); }catch(e){ toast('😥 '+e.message); }
}
function viewExamDetail(){
  const e = EX.detail;
  if (!e) return `<div class="empty"><div class="big">⏳</div>불러오는 중…</div>`;
  const s = setById(e.set_id);
  if (!s) return `<div class="card">문제를 찾을 수 없어요.</div>`;
  const grading = e.status==='pending' && isParentMode();
  const pending = e.status==='pending';
  const openSum = e.open_ids.reduce((a,k)=>a+(+((e.open_scores||{})[k]??0)),0);
  let h = `<button class="btn gray sm" style="margin-top:14px" onclick="EX.view='list';render();scrollTo(0,0)">← 목록</button>
    <div class="card" style="text-align:center;margin-top:12px"><div class="j" style="font-size:19px">${esc(e.set_name)}</div>
    <div class="muted">${md(e.created_at)} 제출${e.minutes?` · ${e.minutes}분 걸림`:''}</div>
    ${pending ? (aiDone(e) ? `<div class="bigscore j">${e.auto_score+aiSum(e)}<small>/${e.max_score}</small></div><div class="tag" style="background:#EFE5FA">🤖 AI 채점 점수 · 엄마·아빠가 확인하면 보상이 들어와요</div>`
      : `<div class="bigscore j">${e.auto_score}<small>/${e.max_score}</small></div><div class="tag" style="background:#FFF3CD">⏳ 자동 채점 점수 · ${e.open_ids.length?(EX.aiBusy?'🤖 AI가 서술형을 채점하는 중…':`서술형 ${e.open_ids.length}문제 채점 기다리는 중`):'엄마·아빠 확인 기다리는 중'}</div>`)
      : `<div class="bigscore j">${e.total}<small>/${e.max_score}</small></div><div class="j" style="color:#8a6500">🎁 +${e.xp} XP · +${e.coins} 코인</div>${bonusHtml(e.bonus)}`}
    ${e.comment?`<div class="loccard" style="margin-top:12px;text-align:left"><div class="lt">💌 엄마·아빠 한마디</div><div>${esc(e.comment)}</div></div>`:''}</div>`;
  if (!pending) h += predictHtml(e.total, e.max_score, 'gifted');
  else if (aiDone(e) || !e.open_ids.length) h += predictHtml(e.auto_score + aiSum(e), e.max_score, 'gifted', '이 점수라면? (확인 전 점수)');
  if (grading) h += `<div class="card" style="border:2px solid var(--pink)"><div class="j">👨‍👩‍👧 부모 채점 모드</div><div class="muted">${aiDone(e)?'🤖 AI 점수가 미리 들어가 있어요. 살펴보고 필요하면 고친 뒤':'서술형 문제마다 채점 기준을 보고 0~16점을 넣은 뒤'} 맨 아래 <b>채점 완료</b>를 누르면 보상이 들어가요.</div>
    ${e.open_ids.length ? (S.ai&&S.ai.on ? `<button class="btn sm" style="margin-top:10px;background:#7A3FC0;box-shadow:0 4px 0 #5B2B94" ${EX.aiBusy?'disabled':''} onclick="aiGrade(${e.id})">${EX.aiBusy?'🤖 채점하는 중…':aiDone(e)?'🤖 AI로 다시 채점':'🤖 AI로 채점하기'}</button>`
      : `<div class="muted" style="margin-top:8px">💡 부모 탭 → 🤖 AI 채점에서 Gemini 키를 넣으면 AI가 먼저 채점해 줘요.</div>`) : ''}</div>`;
  s.items.forEach((it,i)=>{
    const a = e.answers[it.id]; const has = a!==undefined && a!==null && String(a).trim()!=='';
    let body = '', badge = '';
    if (it.type==='num' || it.type==='choice'){
      const ok = (e.auto[it.id]||0) > 0;
      badge = ok ? '<span class="okb">⭕ 정답</span>' : '<span class="nob">✖ 오답</span>';
      const shown = it.type==='choice' ? (has ? `${'①②③④⑤'[+a]} ${it.options[+a]}` : '(안 풀었어요)') : (has ? esc(a)+(it.unit?' '+esc(it.unit):'') : '(안 풀었어요)');
      const right = it.type==='choice' ? `${'①②③④⑤'[it.answer]} ${it.options[it.answer]}` : `${it.answer}${it.unit?' '+esc(it.unit):''}`;
      body = `<div class="myans">내 답: ${shown}</div>${ok?'':`<div class="myans" style="color:var(--green)">정답: ${right}</div>`}<div class="explain">💡 ${it.explain}</div>`;
    } else if (it.type==='expr'){
      const g = gradeExpr(it, a);
      badge = `<span class="okb">${g.score}/16점</span>`;
      body = `<div class="myans">만든 수 ${g.count}개 (${g.range} 중, ${g.fullAt}개면 만점): ${g.made.join(', ')||'없음'}</div>
        <ul class="checks">${g.checks.map(c=>`<li class="${c.ok?'y':'n'}">${c.ok?'⭕':'✖'} ${esc(c.raw)} — ${esc(c.why)}</li>`).join('')}</ul><div class="explain">💡 ${it.explain}</div>`;
    } else {
      const sc = (e.open_scores||{})[it.id], ai = (e.ai||{})[it.id];
      badge = pending ? (ai ? `<span class="tag" style="background:#EFE5FA">🤖 AI ${ai.score}/16</span>` : '<span class="tag" style="background:#FFF3CD">채점 전</span>') : `<span class="okb">${sc??0}/16점</span>`;
      body = `<div class="myans" style="white-space:pre-wrap">${has?esc(a):'(안 풀었어요)'}</div>${ai?aiBox(ai):''}
        <details class="explain"><summary>📋 채점 기준 · 예시 답안</summary><div style="white-space:pre-wrap;margin-top:6px">${esc(it.rubric)}</div>
        <ul>${it.examples.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>
        ${grading?`<div class="ans" style="margin-top:8px"><span class="j">점수</span><input class="field" style="width:6em" type="number" min="0" max="16" inputmode="numeric" data-score="${it.id}" value="${EX.scores[it.id]??''}" placeholder="0~16"><span class="muted">/ 16</span>
          <span style="display:flex;gap:4px;flex-wrap:wrap">${[4,8,12,16].map(n=>`<button class="btn gray sm" onclick="setScore('${it.id}',${n})">${n}</button>`).join('')}</span></div>`:''}`;
    }
    h += `<div class="card q2"><div class="qhead"><span class="qnum j">${i+1}</span><span class="tag">${esc(it.area)} · ${esc(it.kind)}</span><span style="margin-left:auto">${badge}</span></div>
      <div class="qtext">${it.q}</div>${it.fig?`<div class="fig">${it.fig}</div>`:''}${body}</div>`;
  });
  if (grading) h += `<div class="card"><label class="lbl" style="margin-top:0">💌 한마디 (선택)</label><textarea class="field" id="exComment" rows="3" maxlength="500" placeholder="예) 실험 설계를 아주 꼼꼼하게 썼어! 최고야"></textarea>
    <button class="btn green block" style="margin-top:12px" onclick="gradeExam()">채점 완료하고 보상 주기</button></div>`;
  else if (pending && !isParentMode()) h += `<p class="muted" style="text-align:center">엄마·아빠가 채점하면 점수와 보상이 들어와요 ✨</p>`;
  return h;
}
function setScore(id,n){ EX.scores[id]=n; const el=document.querySelector(`[data-score="${id}"]`); if(el) el.value=n; }
async function gradeExam(){
  const e = EX.detail; const pin = await needParent(); if (!pin) return;
  document.querySelectorAll('[data-score]').forEach(el=>{ if(el.value!=='') EX.scores[el.dataset.score]=Math.max(0,Math.min(16,parseInt(el.value)||0)); });
  const miss = e.open_ids.filter(k=>EX.scores[k]===undefined);
  if (miss.length && !await confirmBox(`<h3>점수를 안 넣은 문제가 ${miss.length}개 있어요</h3><p class="muted">안 넣은 문제는 0점으로 채점돼요.</p>`,'그대로 채점','btn green')) return;
  try{
    const r = await rpc('hq_grade_exam',{p_code:S.code,p_pin:pin,p_id:e.id,p_open_scores:EX.scores,p_comment:$('#exComment')?.value||''});
    toast(`채점 완료! ${r.total}점 · +${r.xp} XP · +${r.coins} 코인 (보너스 +${(r.diff||0)+(r.perf||0)}) 🎉`); beep(); if (r.level_after > S.data.family.level) pushNotify('kid');
    await sync(); openExam(e.id);
  }catch(err){ toast('😥 '+err.message); }
}
function bindExamDetail(){ document.querySelectorAll('[data-score]').forEach(el=>el.addEventListener('input',()=>{ if(el.value!=='') EX.scores[el.dataset.score]=Math.max(0,Math.min(16,parseInt(el.value)||0)); else delete EX.scores[el.dataset.score]; })); }

/* 하람이 기기: 채점이 끝나면 축하 */
function examCelebrate(){
  if (S.role!=='kid') return false;
  const seen = ls.get('seenExams', null), graded = (S.data.exams||[]).filter(e=>e.status==='graded').map(e=>e.id);
  if (seen===null){ ls.set('seenExams', graded); return false; }
  const nw = (S.data.exams||[]).find(e=>e.status==='graded' && !seen.includes(e.id));
  if (!nw) return false;
  ls.set('seenExams', graded);
  beep([523,659,784,1047],.12); confetti(160);
  modal(`<div class="bigemoji">📝</div><h3>채점 완료!</h3><div class="j">${esc(nw.set_name)}</div>
    <div class="bigscore j">${nw.total}<small>/${nw.max_score}</small></div><div class="j" style="color:#8a6500;font-size:19px">🎁 +${nw.xp} XP · +${nw.coins} 코인</div>
    <div class="row"><button class="btn gray" onclick="closeModal()">닫기</button><button class="btn" onclick="closeModal(true);openExam(${nw.id})">결과 보기</button></div>`, false);
  return true;
}

/* 결과 화면을 보고 있는데 채점이 끝났으면 새 점수로 다시 불러오기 */
async function examAfterSync(){
  if (S.tab!=='exam' || EX.view!=='detail' || !EX.detail) return;
  const s = (S.data.exams||[]).find(e=>e.id===EX.detail.id);
  if (s && s.status!==EX.detail.status){ try{ EX.detail = await rpc('hq_get_exam',{p_code:S.code,p_id:EX.detail.id}); const y=scrollY; render(); scrollTo(0,y); }catch{} }
}

/* ───────── Gemini AI 채점 ───────── */
// (앱 설정 SB_URL 이 나중에 읽히므로 주소는 부를 때 만든다)
function aiUrl(){ return `${SB_URL}/functions/v1/hq-ai`; }
function aiDone(e){ return e.open_ids.length>0 && e.open_ids.every(k=>(e.ai||{})[k]); }
function aiSum(e){ return e.open_ids.reduce((a,k)=>a+((e.ai||{})[k]?.score||0),0); }
function prefillAI(){
  const e = EX.detail; if (!e || e.status!=='pending') return;
  e.open_ids.forEach(k=>{ const ai=(e.ai||{})[k]; if (ai && EX.scores[k]===undefined) EX.scores[k]=ai.score; });
}
function aiBox(ai){
  return `<div class="aibox"><div class="j" style="color:#7A3FC0">🤖 AI 채점 ${ai.score}/16점</div>
    ${ai.parts&&ai.parts.length?`<div class="aiparts">${ai.parts.map(p=>`<span>${esc(p.name)} <b>${p.score}/${p.max}</b></span>`).join('')}</div>`:''}
    ${ai.ideas&&ai.ideas.length?`<ul class="checks">${ai.ideas.map(i=>`<li class="${i.ok?'y':'n'}">${i.ok?'⭕':'✖'} ${esc(i.text)} <span class="muted">— ${esc(i.why)}</span></li>`).join('')}</ul>`:''}
    ${ai.good?`<div>👍 <b>잘한 점</b> ${esc(ai.good)}</div>`:''}${ai.tip?`<div>🚀 <b>더 잘하려면</b> ${esc(ai.tip)}</div>`:''}
    ${ai.better?`<details><summary>✨ 더 좋은 답의 예</summary><div style="margin-top:4px">${esc(ai.better)}</div></details>`:''}</div>`;
}
async function aiGrade(id){
  const e = EX.detail; if (!e || e.id!==id || EX.aiBusy) return;
  const s = setById(e.set_id); if (!s) return;
  const items = s.items.filter(it=>it.type==='open' && e.open_ids.includes(it.id)).map(it=>({id:it.id,q:it.q,rubric:it.rubric,examples:it.examples}));
  EX.aiBusy = true; render();
  try{
    const r = await fetch(aiUrl(),{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY},body:JSON.stringify({code:S.code,exam_id:id,items})});
    const d = await r.json();
    if (d.error==='no_key') toast('AI 채점 키가 없어요. 부모 탭 → 🤖 AI 채점에서 넣어 주세요');
    else if (d.error && !d.ai) toast('😥 '+d.error);
    if (d.ai && EX.detail && EX.detail.id===id){
      EX.detail.ai = d.ai; e.open_ids.forEach(k=>{ if (d.ai[k]) EX.scores[k]=d.ai[k].score; });
      if (d.error) toast('😥 '+d.error); else { toast(`🤖 AI 채점 끝! 서술형 ${aiSum(EX.detail)}점`); beep([659,784,988],.09); }
    }
  }catch(err){ toast('😥 AI 채점에 연결하지 못했어요'); }
  EX.aiBusy = false; const y=scrollY; render(); scrollTo(0,y);
}
