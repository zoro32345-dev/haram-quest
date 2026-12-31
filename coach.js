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

/* ── 미리 준비된 질문·힌트 ── */
const C_ASK = {
  all:['이 문제에서 구하라는 게 뭐야? 네 말로 한번 말해 볼래?','문제에서 알려 준 것들을 하나씩 말해 볼까? 아직 안 쓴 조건은 없어?','어디까지는 확실하고, 어디부터 헷갈렸어?','숫자를 더 작게 바꾸면 어떻게 풀 것 같아?','방금 나온 답을 문제에 다시 넣어 보면 조건이 다 맞아?','지금까지 한 계산을 처음부터 소리 내어 설명해 볼래?'],
  num:['어떤 계산을 먼저 해야 할까? 그 까닭은?','대충 어림하면 답이 얼마쯤이어야 할까? 네 답이랑 비슷해?'],
  pattern:['바로 앞의 것과 비교하면 무엇이 얼마나 달라졌어?','앞의 몇 개를 표로 적어 보면 어떤 규칙이 보여?'],
  geo:['그림을 직접 그리고 아는 길이나 각도를 써 볼래? 뭐가 보여?','이 도형을 네가 잘 아는 도형으로 나누거나 붙여 볼 수 있을까?'],
  count:['빠짐없이, 겹치지 않게 세려면 어떤 순서로 세면 좋을까?','가장 먼저 정해야 할 자리는 어디야? 그때 몇 가지가 있어?'],
  logic:['한 가지를 "맞다"고 해 보면 어떤 일이 생겨? 앞뒤가 맞아?','절대로 될 수 없는 경우부터 지워 볼까? 어떤 게 지워져?'],
  word:['글을 그림이나 선으로 나타내면 어떻게 될까?','마지막부터 거꾸로 생각하면 바로 앞은 어땠을까?'] };
function cAsks(p){ const a = C_ASK[p.area]||[]; return [C_ASK.all[0], ...a, ...C_ASK.all.slice(1)]; }
/* 힌트권 힌트: 문제 힌트 → 풀이를 앞에서부터 한 문장씩 (마지막 문장과 정답이 든 문장은 뺌) */
function cClues(p){
  const sen = cPlain(p.solution).split(/(?<=[요다죠][.!?])\s+/).filter(Boolean).slice(0,-1);
  const out = []; if (p.hint && !cLeaks(p,p.hint)) out.push(cPlain(p.hint));
  for (const s of sen){ if (cLeaks(p,s)) break; out.push(s); }
  return out;
}

/* ── 문답 상태 ── */
function cState(p){
  const r = B.run; r.coach = r.coach||{};
  return r.coach[p.pid] = r.coach[p.pid] || { msgs:[{w:'c',t:'괜찮아, 여기서부터가 진짜 모험이야! '+cAsks(p)[0]}], ask:1, clue:r.hint[p.pid] && !cLeaks(p,p.hint)?1:0, tries:1, busy:false, solved:false, draft:'', wrong:[String(r.ans[p.pid]??'')] };
}
const cOn = p => B.run && ['daily','review','free'].includes(B.run.mode) && B.run.checked[p.pid] && !B.run.ok[p.pid];
const cSolving = p => cOn(p) && !cState(p).solved;
function cSaveDraft(){ const el = $('#cSay'), r = B.run; if (el && r) cState(r.list[r.i]).draft = el.value; }
function cShow(p){ if (B.run && B.run.list[B.run.i]===p){ bSaveInput(); cSaveDraft(); bRender(); } }

function cHtml(p){
  const c = cState(p), left = B.ticket ? B.ticket.left : 0;
  return `<div class="coach"><div style="display:flex;align-items:center;gap:8px"><img class="owl" src="art/guide.webp" alt=""><span class="j" style="flex:1;font-size:18px">생각 도우미</span>${cTicketHtml()}</div>
    <div class="talk">${c.msgs.slice(-8).map(m=>`<div class="${m.w}">${m.w==='h'?'💡 ':''}${esc(m.t)}</div>`).join('')}${c.busy?'<div class="c">음… 생각하는 중</div>':''}</div>
    <div class="say"><textarea class="field" id="cSay" rows="2" maxlength="300" placeholder="네 생각을 써 봐 (틀려도 괜찮아!)">${esc(c.draft)}</textarea><button class="btn sm" ${c.busy?'disabled':''} onclick="cSay()">말하기</button></div>
    ${B.ticket?`<button class="btn gold sm" ${c.busy||left<1?'disabled':''} onclick="cClue()">${left<1?'🎟️ 힌트권이 없어요 · 말하기는 언제나 무료!':'🎟️ 힌트권 1장 쓰고 실마리 받기'}</button>`:''}
    <div class="muted" style="font-size:13px">위에 답을 고쳐 쓰고 <b>다시 도전</b>을 눌러 봐. 정답은 네가 직접 찾아내는 거야!</div></div>`;
}
async function cAI(p, said, strong){
  if (!(S.ai && S.ai.on) || DEMO) return null;
  const c = cState(p), ctl = new AbortController(), tm = setTimeout(()=>ctl.abort(), 25000);
  try{
    const res = await fetch(`${SB_URL}/functions/v1/hq-coach`,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json',apikey:SB_KEY},
      body:JSON.stringify({action:'coach',code:S.code,strong,said,wrong:c.wrong.slice(-3),turns:c.msgs.slice(-8),p:{type:p.type,q:p.q,choices:p.choices,answer:p.answer,unit:p.unit,solution:p.solution}})});
    const d = await res.json(); const t = String(d.reply||'').trim();
    return t && !cLeaks(p,t) ? t : null;
  }catch{ return null; } finally{ clearTimeout(tm); }
}
async function cSay(){
  const r = B.run, p = r.list[r.i], c = cState(p); if (c.busy) return;
  const said = $('#cSay').value.trim(); if (!said) return toast('네 생각을 한 줄만 써 봐!');
  c.msgs.push({w:'me',t:said}); $('#cSay').value=''; c.draft=''; c.busy = true; cShow(p);
  const t = await cAI(p, said, false);
  if (!t) c.ask++;
  c.msgs.push({w:'c', t: t || cAsks(p)[(c.ask-1)%cAsks(p).length]}); c.busy = false; cShow(p);
}
/* 힌트 내용을 먼저 준비하고, 있을 때만 힌트권을 쓴다 */
async function cClue(){
  const r = B.run, p = r.list[r.i], c = cState(p); if (c.busy) return;
  c.busy = true; cShow(p);
  const t = cClues(p)[c.clue] || await cAI(p, '', true);
  if (!t){ c.busy = false; toast('지금은 줄 수 있는 실마리를 다 줬어. 힌트권은 그대로야!'); return cShow(p); }
  try{ B.ticket = await rpc('hq_hint_use',{p_code:S.code,p_pid:p.pid,p_step:c.clue}); c.clue++; c.msgs.push({w:'h',t}); }
  catch(e){ toast('😥 '+e.message); }
  c.busy = false; cShow(p);
}
/* 첫 답을 쓰기 전의 💡 힌트 */
async function bHint(){
  const r = B.run, p = r.list[r.i]; bSaveInput(); if (r.hintBusy) return;
  if (B.ticket){
    if (B.ticket.left<1) return toast('🎟️ 힌트권이 없어요. 문제를 풀어서 모아 보자!');
    r.hintBusy = true;
    try{ B.ticket = await rpc('hq_hint_use',{p_code:S.code,p_pid:p.pid,p_step:0}); }catch(e){ return toast('😥 '+e.message); } finally{ r.hintBusy = false; }
  }
  r.hint[p.pid] = true; cShow(p);
}
async function cRetry(){
  const r = B.run, p = r.list[r.i], c = cState(p); bSaveInput(); cSaveDraft();
  const v = String(r.ans[p.pid]??'').trim(); if (!v) return toast('답을 넣어 줘!');
  if (v===c.wrong.at(-1)) return toast('아까랑 같은 답이야. 다르게 생각해 볼까?');
  if (!bIsRight(p, v)){
    c.tries++; c.wrong.push(v); beep([330,262],.12);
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
