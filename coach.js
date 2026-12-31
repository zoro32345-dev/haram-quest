/* 하람 퀘스트 · 🧭 생각 도우미(문답) + 🎟️ 힌트권 + 👯 쌍둥이 문제  (bull.js 다음에 읽음)
   - 틀리면 정답을 보여 주지 않고, 스스로 맞힐 때까지 질문과 힌트를 조금씩 준다
   - 생각 질문은 무료, 실마리 힌트는 힌트권 1장
   - AI(Gemini)가 안 되면 미리 준비된 질문과 풀이의 앞부분으로 이어 간다. 정답이 든 문장은 언제나 걸러 낸다 */

/* ── 힌트권 ── */
async function cLoadTickets(){ try{ cGot(await rpc('hq_hint_get',{p_code:S.code})); }catch{ if (!B.ticket) B.ticket = null; } }
function cGot(t){ if (!t) return; B.ticket = t; if (t.got>0) toast(`🎟️ 힌트권 ${t.got}장을 얻었어! (모두 ${t.left}장)`); }
const cTicketHtml = () => B.ticket ? `<span class="ticket"><img src="art/ticket.webp" alt="">힌트권 ${B.ticket.left}장</span>` : '';
function cTicketCard(){
  if (!B.ticket) return '';
  return `<div class="card"><div style="display:flex;align-items:center;gap:10px"><div class="j" style="flex:1;font-size:18px">나의 힌트권</div>${cTicketHtml()}</div>
    <div class="muted" style="margin-top:6px">힌트 없이 ${B.ticket.to_next}문제만 더 맞히면 1장!<br>미션 완료 2장 · 7개 이상 맞히면 1장 더 · 오답을 스스로 해결하면 1장 · 올클리어 1장 · 레벨 업 1장</div></div>`;
}

/* ── 정답이 새어 나가는지 검사 ── */
const cPlain = h => String(h||'').replace(/<br\s*\/?>/g,'\n').replace(/<\/?[a-z][^>]*>/gi,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').trim();
const cNums = t => (cPlain(t).replace(/(\d),(?=\d{3}(?!\d))/g,'$1').match(/\d+(?:\.\d+)?/g)||[]).map(Number);
function cLeaks(p, text){
  const t = cPlain(text);
  if (p.type==='choice') return t.replace(/\s/g,'').includes(cPlain(p.choices[p.answer]).replace(/\s/g,'')) || /[①②③④]|[1-4]\s*번/.test(t);
  return cNums(t).includes(Math.abs(Number(p.answer)));
}

/* ── 미리 준비된 질문 ──
   원칙(2026-12-31 부모님 요청): 소크라테스 문답처럼 묻기만 한다. 푸는 방법·중간 계산·답을 짐작할 말은 힌트권을 써도 주지 않는다.
   문제에 붙은 hint 와 solution 은 답을 짐작하게 하므로 아이에게 힌트로 보여 주지 않는다 */
const C_ASK = {
  all:['이 문제에서 구하라는 게 뭐야? 네 말로 한번 말해 볼래?','문제를 처음부터 천천히 다시 읽어 볼래? 아까 그냥 지나친 말은 없어?','문제에서 알려 준 것들을 하나씩 말해 볼까?','어디까지는 확실하고, 어디부터 헷갈렸어?','방금 나온 답을 문제에 다시 넣어 보면 조건이 다 맞아?','지금까지 한 계산을 처음부터 소리 내어 설명해 볼래?','왜 그렇게 생각했어? 까닭을 하나만 말해 줄래?'],
  num:['무엇부터 계산했어? 왜 그것부터 했어?','네 답은 문제에 나온 수들과 견주었을 때 알맞은 크기 같아?'],
  pattern:['지금까지 나온 것들을 나란히 놓고 보면 무엇이 눈에 띄어?','네가 찾은 규칙이 처음부터 끝까지 다 들어맞아?'],
  geo:['그림을 직접 그려 볼래? 무엇을 알고 무엇을 모르는지 보여?','그림에서 확실히 안다고 말할 수 있는 곳은 어디야? 왜?'],
  count:['네가 센 것들을 모두 적어 볼래? 어떤 차례로 세었어?','빠뜨린 것이나 두 번 센 것이 없다는 걸 어떻게 알 수 있어?'],
  logic:['확실히 맞다고 말할 수 있는 건 뭐야? 왜 확실해?','네 생각이 모든 조건과 앞뒤가 맞아? 하나씩 견주어 볼래?'],
  word:['이야기에서 무슨 일이 일어났는지 차례대로 말해 볼래?','이야기를 그림으로 그리면 어떤 모습일까?'] };
/* 힌트권 질문: 한 문제에 세 번까지. AI가 문제에 맞춘 질문을 못 만들면 이것을 씀 */
const C_DEEP = {
  num:['문제 속 수들은 저마다 무엇을 뜻해? 하나씩 짝지어 볼래?','네 풀이에서 가장 자신 없는 계산은 어디야? 다른 방법으로 확인해 볼 수 있어?','처음 보는 친구에게 이 문제를 설명한다면 무엇부터 말해 줄래?'],
  pattern:['네가 찾은 규칙을 한 문장으로 말하면 뭐야? 안 맞는 곳은 없어?','한 가지만 보지 말고 다른 것도 살펴봤어? 무엇이 변하고 무엇이 그대로야?','규칙이 맞는지 확인하려면 무엇을 해 보면 좋을까?'],
  geo:['문제에서 알려 준 것을 그림 어디에 표시할 수 있어?','그림에서 서로 같다고 말할 수 있는 게 있어? 왜 같다고 생각해?','아직 한 번도 살펴보지 않은 곳이 그림에 있어?'],
  count:['친구가 네가 센 방법을 따라 하면 똑같이 셀 수 있을까? 설명해 볼래?','서로 다른 것으로 세야 하는 건 무엇이고, 같은 것으로 봐야 하는 건 무엇일까?','문제의 조건을 하나씩 짚으면서 네가 센 것을 다시 살펴볼래?'],
  logic:['조건 가운데 아직 네 생각에 쓰지 않은 건 뭐야?','네 답이 틀렸다고 말하는 친구가 있다면 뭐라고 설명해 줄래?','꼭 그래야만 하는 것과 그럴 수도 있는 것을 나누어 볼래?'],
  word:['지금 알고 있는 것과 아직 모르는 것을 나누어 말해 볼래?','문제의 문장 하나하나가 왜 필요할까? 없어도 되는 문장이 있어?','네가 구한 수는 이야기 속에서 무엇을 뜻해?'] };
const C_MAX = 3;
function cAsks(p){ const a = C_ASK[p.area]||[]; return [C_ASK.all[0], ...a, ...C_ASK.all.slice(1)]; }
const cDeep = (p,k) => (C_DEEP[p.area]||C_DEEP.word)[k%3];
/* AI가 한 말이 너무 센지 검사: 정답, 계산식, 문제에 없던 수(중간 계산), 질문이 둘 이상이거나 없는 말, 긴 말은 모두 버림 */
function cTooStrong(p, text, said){
  const t = cPlain(text), known = new Set(cNums([p.q, ...(p.choices||[]), p.unit, said].map(cPlain).join(' ')));
  return cLeaks(p,t) || t.length>140 || (t.match(/[?？]/g)||[]).length!==1 || /[=×÷+*]|\d\s*[-−]\s*\d/.test(t) || cNums(t).some(n=>!known.has(n));
}

/* ── 문답 상태 ── */
function cState(p){
  const r = B.run; r.coach = r.coach||{};
  return r.coach[p.pid] = r.coach[p.pid] || { msgs:[{w:'c',t:'괜찮아, 여기서부터가 진짜 모험이야! '+cAsks(p)[0]}], ask:1, clue:r.hint[p.pid]?1:0, thought:false, tries:1, busy:false, solved:false, draft:'', wrong:[String(r.ans[p.pid]??'')] };
}
const cOn = p => B.run && ['daily','review','free'].includes(B.run.mode) && B.run.checked[p.pid] && !B.run.ok[p.pid];
const cSolving = p => cOn(p) && !cState(p).solved;
function cSaveDraft(){ const el = $('#cSay'), r = B.run; if (el && r) cState(r.list[r.i]).draft = el.value; }
function cShow(p){ if (B.run && B.run.list[B.run.i]===p){ bSaveInput(); cSaveDraft(); bRender(); } }

function cHtml(p){
  const c = cState(p), left = B.ticket ? B.ticket.left : 0;
  return `<div class="coach"><div style="display:flex;align-items:center;gap:8px"><img class="owl" src="art/guide.webp" alt=""><span class="j" style="flex:1;font-size:18px">생각 도우미</span>${cTicketHtml()}</div>
    <div class="talk">${c.msgs.slice(-8).map(m=>`<div class="${m.w}">${m.w==='h'?'🧭 ':''}${esc(m.t)}</div>`).join('')}${c.busy?'<div class="c">음… 생각하는 중</div>':''}</div>
    <div class="say"><textarea class="field" id="cSay" rows="2" maxlength="300" placeholder="네 생각을 써 봐 (틀려도 괜찮아!)">${esc(c.draft)}</textarea><button class="btn sm" ${c.busy?'disabled':''} onclick="cSay()">말하기</button></div>
    ${B.ticket?`<button class="btn gold sm" ${c.busy||left<1||c.clue>=C_MAX?'disabled':''} onclick="cClue()">${left<1?'🎟️ 힌트권이 없어요 · 말하기는 언제나 무료!':c.clue>=C_MAX?'🎟️ 이 문제의 생각 질문을 다 썼어':'🎟️ 힌트권 1장 쓰고 생각 질문 받기'}</button>`:''}
    <div class="muted" style="font-size:13px">위에 답을 고쳐 쓰고 <b>다시 도전</b>을 눌러 봐. 정답은 네가 직접 찾아내는 거야!</div></div>`;
}
async function cAI(p, said, strong, c = cState(p)){
  if (!(S.ai && S.ai.on) || DEMO) return null;
  const ctl = new AbortController(), tm = setTimeout(()=>ctl.abort(), 25000);
  try{
    const res = await fetch(`${SB_URL}/functions/v1/hq-coach`,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json',apikey:SB_KEY},
      body:JSON.stringify({action:'coach',code:S.code,strong,said,wrong:c.wrong.slice(-3),turns:c.msgs.slice(-8),p:{type:p.type,q:p.q,choices:p.choices,answer:p.answer,unit:p.unit,solution:p.solution}})});
    const d = await res.json(); const t = String(d.reply||'').trim();
    return t && !cTooStrong(p,t,said) ? t : null;
  }catch{ return null; } finally{ clearTimeout(tm); }
}
async function cSay(){
  const r = B.run, p = r.list[r.i], c = cState(p); if (c.busy) return;
  const said = $('#cSay').value.trim(); if (!said) return toast('네 생각을 한 줄만 써 봐!');
  c.msgs.push({w:'me',t:said}); $('#cSay').value=''; c.draft=''; c.thought = true; c.busy = true; cShow(p);
  const t = await cAI(p, said, false);
  if (!t) c.ask++;
  c.msgs.push({w:'c', t: t || cAsks(p)[(c.ask-1)%cAsks(p).length]}); c.busy = false; cShow(p);
}
/* 힌트권: 답이나 방법이 아니라, 생각을 여는 질문 하나. 한꺼번에 여러 개 받을 수 없음 (먼저 생각을 말하거나 다시 도전해야 다음 질문) */
async function cClue(){
  const r = B.run, p = r.list[r.i], c = cState(p); if (c.busy) return;
  if (c.clue>=C_MAX) return;
  if (!c.thought) return toast('먼저 네 생각을 한 줄 써 보거나 다시 도전해 봐! 그다음에 질문을 줄게');
  c.busy = true; cShow(p);
  const t = await cAI(p, '', true, c) || cDeep(p, c.clue);
  try{ B.ticket = await rpc('hq_hint_use',{p_code:S.code,p_pid:p.pid,p_step:c.clue}); c.clue++; c.thought = false; c.msgs.push({w:'h',t}); }
  catch(e){ toast('😥 '+e.message); }
  c.busy = false; cShow(p);
}
/* 첫 답을 쓰기 전의 생각 질문: 1분은 스스로 생각한 다음에 */
const C_THINK = 60000;
async function bHint(){
  const r = B.run, p = r.list[r.i]; bSaveInput(); if (r.hintBusy) return;
  const wait = Math.ceil((C_THINK-(Date.now()-r.qt))/1000);
  if (wait>0) return toast(`먼저 혼자 힘으로 생각해 보자! ${wait}초 뒤에 질문을 받을 수 있어`);
  if (B.ticket && B.ticket.left<1) return toast('🎟️ 힌트권이 없어요. 문제를 풀어서 모아 보자!');
  r.hintBusy = true; cShow(p);
  try{
    const t = await cAI(p, '', true, {msgs:[], wrong:[]}) || cDeep(p, 0);
    if (r.checked[p.pid]) return;                                    // 기다리는 동안 답을 냈으면 힌트권을 쓰지 않음
    if (B.ticket) B.ticket = await rpc('hq_hint_use',{p_code:S.code,p_pid:p.pid,p_step:0});
    r.hint[p.pid] = t;
  }catch(e){ toast('😥 '+e.message); }
  finally{ r.hintBusy = false; cShow(p); }
}
async function cRetry(){
  const r = B.run, p = r.list[r.i], c = cState(p); bSaveInput(); cSaveDraft();
  const v = String(r.ans[p.pid]??'').trim(); if (!v) return toast('답을 넣어 줘!');
  if (v===c.wrong.at(-1)) return toast('아까랑 같은 답이야. 다르게 생각해 볼까?');
  if (!bIsRight(p, v)){
    c.tries++; c.thought = true; c.wrong.push(v); beep([330,262],.12);
    c.msgs.push({w:'c',t:'아직이야! 그래도 한 걸음 더 왔어. '+cAsks(p)[c.ask++ % cAsks(p).length]}); return bRender();
  }
  c.solved = true; beep([523,659,784,1047],.1); confetti(p.level>=3?160:90); bRender(); cTwinPrepare(p);
  // 보기 문제를 하나씩 눌러서 찾은 것은 힌트권을 주지 않음
  if (B.ticket && !(p.type==='choice' && c.tries>2)) try{ cGot(await rpc('hq_hint_solved',{p_code:S.code,p_pid:p.pid})); cShow(p); bxLoad(); }catch{}
}

/* ── 맞혔을 때 ── */
function cVictory(p){
  const r = B.run, own = r.coach?.[p.pid]?.solved, hard = p.level>=3;
  const t = own ? '🗡️ 오답 정복! 네 힘으로 찾아냈어' : hard ? `🐉 ${B_LV[p.level]} 문제 격파!` : '⭕ 정답!';
  const combo = !own && r.combo>=2 ? `<div>🔥 ${r.combo}문제 연속 정답</div>` : '';
  return `<div class="victory ${hard?'hard':''}">${hard||own?'<img src="art/win.webp" alt="">':''}<div class="j" style="font-size:24px">${t}</div>${combo}</div>`;
}

/* ── 쌍둥이 문제: 같은 유형, 숫자만 다르게 ── */
function cTwinPrepare(p){
  const c = cState(p); if (c.twinJob) return c.twinJob;
  return c.twinJob = (async()=>{
    if (S.ai && S.ai.on && !DEMO && !p.fig) try{
      const res = await fetch(`${SB_URL}/functions/v1/hq-coach`,{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY},
        body:JSON.stringify({action:'twin',code:S.code,area:p.area,level:p.level,p:{type:p.type,q:p.q,choices:p.choices,answer:p.answer,unit:p.unit,solution:p.solution}})});
      const d = await res.json(), g = (d.gen||[])[0];
      if (g){ (B.data.gen=B.data.gen||[]).push(g); return { p:bById('g'+g.id), same:true }; }
    }catch{}
    return { p:bPick(p.area, p.level, new Set(B.run ? B.run.list.map(x=>x.pid) : [p.pid])), same:false };   // AI가 안 되면 같은 영역·레벨 문제
  })();
}
const cTwinOk = p => { const r = B.run; return cOn(p) && cState(p).solved && (r.twin?.[p.pid]||0)<2 && !cState(p).twinDone; };
async function cTwin(){
  const r = B.run, p = r.list[r.i], c = cState(p); if (c.twinWait) return;
  c.twinWait = true; bRender();
  const t = await cTwinPrepare(p); c.twinWait = false; c.twinDone = true;
  if (B.run!==r || r.list[r.i]!==p) return;
  if (!t.p || r.list.some(x=>x.pid===t.p.pid)){ toast('지금은 비슷한 문제가 없어요'); return bRender(); }
  r.twin = r.twin||{}; r.twin[t.p.pid] = (r.twin[p.pid]||0)+1; r.twinSame = {...r.twinSame, [t.p.pid]:t.same};
  r.list.splice(r.i+1, 0, t.p); bNext();
}
