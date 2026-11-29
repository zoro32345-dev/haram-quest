/* 하람 퀘스트 · 격려와 축하
   - 💌 응원 편지: 엄마·아빠가 "Lv.N이 되면 열리는 편지"를 미리 써 두면, 그 레벨에 도착하는 순간 축하 창에서 열림
     (아직 안 열린 편지는 저장공간에서 내용을 보내지 않음 → 하람이가 미리 볼 수 없음)
   - 📒 성장 앨범: 레벨이 오를 때마다 그동안의 퀘스트 수·공부 시간·많이 한 과목을 카드로 남김
   - 📊 주간 리포트: 이번 주(월~일)와 지난주를 비교 */
const LETTER_FROM = { mom:'👩 엄마', dad:'👨 아빠' };
const isWordTitle = t => /(단어|voca|word)/i.test(t||'');
const questReward = (min, title) => isWordTitle(title)
  ? { xp: min*3, coins: Math.max(1, Math.floor(min*3/4)), word: true }
  : { xp: min*2, coins: Math.max(1, Math.floor(min/2)), word: false };

/* ── 하람이 홈: 다음 편지 · 성장 앨범 카드 ── */
function growthHomeCards(){
  const f = S.data.family, L = f.level, letters = S.data.letters||[];
  const next = letters.filter(l=>!l.open).sort((a,b)=>a.level-b.level)[0];
  let h = '';
  if (next){
    const need = xpFor(next.level) - f.xp;
    const who = [...new Set(letters.filter(l=>!l.open && l.level===next.level).map(l=>LETTER_FROM[l.sender]))].join('·');
    h += `<div class="card lettertease"><div style="font-size:38px">💌</div><div style="flex:1"><div class="j" style="font-size:17px">Lv.${next.level}에 도착하면 ${who}의 편지가 열려요!</div>
      <div class="muted">앞으로 ${Math.max(0,need)} XP · 무슨 말이 적혀 있을까?</div></div></div>`;
  }
  const dow = new Date().getDay();
  const report = dow===0 || dow===1;
  h += `<div class="card excta" style="border-color:#BFE6D5;background:linear-gradient(135deg,#fff,#EDFBF4)" onclick="openGrowth()"><div style="font-size:40px">${report?'📊':'📒'}</div>
    <div style="flex:1"><div class="j" style="font-size:19px">${report?'이번 주 성장 리포트가 도착했어요':'나의 성장 앨범'}</div>
    <div class="muted">${report?'이번 주에 얼마나 컸는지 볼까?':`성장 카드 ${ (S.data.levelups||[]).length }장 · 열린 편지 ${letters.filter(l=>l.open).length}통`}</div></div><span class="j" style="font-size:22px;color:var(--green)">›</span></div>`;
  return h;
}
function openGrowth(){ S.tab='growth'; render(); scrollTo(0,0); }

/* ── 주간 리포트 계산 ── */
function weekStart(d){ const x = new Date(d+'T00:00:00'); const k = (x.getDay()+6)%7; x.setDate(x.getDate()-k); return ymd(x); }
function weekStats(start){
  const end = addDays(start, 6);
  const ts = S.data.tasks.filter(t=>t.status==='approved' && t.day>=start && t.day<=end);
  const bySub = {}; ts.forEach(t=>bySub[t.subject]=(bySub[t.subject]||0)+t.minutes);
  const byDay = {}; ts.forEach(t=>byDay[t.day]=(byDay[t.day]||0)+t.minutes);
  const clears = S.data.clears.filter(c=>c.day>=start && c.day<=end).length;
  const exams = (S.data.exams||[]).filter(e=>e.status==='graded' && ymd(new Date(e.created_at))>=start && ymd(new Date(e.created_at))<=end);
  const xp = ts.reduce((a,t)=>a+t.xp,0) + exams.reduce((a,e)=>a+(e.xp||0),0);
  return { start, end, count: ts.length, minutes: ts.reduce((a,t)=>a+t.minutes,0), bySub, byDay, clears, exams, xp };
}
function cheerLine(cur, prev){
  if (!cur.count && !prev.count) return '이번 주 첫 퀘스트를 시작해 볼까? 작은 한 걸음이면 충분해! 🌱';
  if (!cur.count) return '쉬어 가는 주도 괜찮아. 오늘 딱 하나만 해 볼까? 💪';
  const d = cur.minutes - prev.minutes;
  if (!prev.count) return `이번 주에 ${cur.minutes}분이나 공부했어! 멋진 출발이야 🚀`;
  if (d > 0) return `지난주보다 ${d}분 더 공부했어! 쑥쑥 크고 있어 🌳`;
  if (d === 0) return '지난주만큼 꾸준히 해냈어! 꾸준함이 최고의 힘이야 🔥';
  return `이번 주도 ${cur.count}개나 해냈어! 다음 주엔 조금만 더 힘내 보자 ✨`;
}

/* ── 성장 화면 ── */
function viewGrowth(){
  const f = S.data.family, name = esc(f.kid_name);
  const cur = weekStats(weekStart(today())), prev = weekStats(addDays(weekStart(today()), -7));
  const subs = Object.entries(cur.bySub).sort((a,b)=>b[1]-a[1]); const maxSub = Math.max(1, ...subs.map(s=>s[1]));
  const days = Array.from({length:7},(_,i)=>addDays(cur.start,i)); const maxDay = Math.max(30, ...days.map(d=>cur.byDay[d]||0));
  const diff = (a,b,u='') => { const d=a-b; return d>0?`<span class="up">▲ ${d}${u}</span>`:d<0?`<span class="down">▼ ${-d}${u}</span>`:`<span class="muted">=</span>`; };
  let h = `<div class="h2">📊 이번 주 성장 리포트 <small>${cur.start.slice(5).replace('-','/')} ~ ${cur.end.slice(5).replace('-','/')}</small></div>
    <div class="card"><div class="j" style="font-size:18px;color:var(--main);margin-bottom:10px">${cheerLine(cur, prev)}</div>
    <div class="stats" style="margin-top:0">
      <div class="stat"><b>${cur.count}</b><span>깬 퀘스트 ${diff(cur.count,prev.count)}</span></div>
      <div class="stat"><b>${cur.minutes}분</b><span>공부 시간 ${diff(cur.minutes,prev.minutes,'분')}</span></div>
      <div class="stat"><b>${cur.clears}일</b><span>올클리어 ${diff(cur.clears,prev.clears,'일')}</span></div></div>
    <div class="lbl">요일별 공부 시간</div>
    <div class="weekbars">${days.map(d=>{ const m=cur.byDay[d]||0, x=new Date(d+'T00:00:00');
      return `<div class="wb ${d===today()?'today':''}"><div class="wbv">${m?m:''}</div><div class="wbt"><i style="height:${m/maxDay*100}%"></i></div><div class="wbl">${DOW[x.getDay()]}</div></div>`; }).join('')}</div>
    ${subs.length?`<div class="lbl">과목별 (분)</div>${subs.map(([s,m])=>`<div class="sbar"><span class="chip" style="--c:${subjColor(s)}">${esc(s)}</span><div class="sbt"><i style="width:${m/maxSub*100}%;background:${subjColor(s)}"></i></div><b>${m}</b></div>`).join('')}`:''}
    ${cur.exams.length?`<div class="lbl">모의고사</div>${cur.exams.map(e=>`<div class="muted">📝 ${esc(e.set_name)} · ${e.total}/${e.max_score}점</div>`).join('')}`:''}
    <div class="muted" style="margin-top:10px">이번 주에 모은 XP: ✨ ${cur.xp}</div></div>`;

  const letters = S.data.letters||[], opened = letters.filter(l=>l.open), locked = letters.filter(l=>!l.open);
  h += `<div class="h2">💌 편지함 <small>${opened.length}통 열림</small></div>`;
  if (!letters.length) h += `<div class="card muted" style="text-align:center">아직 편지가 없어요. 엄마·아빠가 레벨 편지를 써 줄 거예요 💕</div>`;
  h += opened.slice().reverse().map(l=>`<div class="letter"><div class="lhead">${LETTER_FROM[l.sender]} · Lv.${l.level} 편지</div><div class="lbody">${esc(l.body)}</div></div>`).join('');
  if (locked.length) h += `<div class="card" style="display:flex;flex-wrap:wrap;gap:8px">${locked.map(l=>`<span class="tag" style="background:#FFE9F2">🔒 Lv.${l.level} ${LETTER_FROM[l.sender]}</span>`).join('')}</div>`;

  const ups = (S.data.levelups||[]).slice().reverse();
  h += `<div class="h2">📒 성장 앨범 <small>${ups.length}장</small></div>`;
  if (!ups.length) h += `<div class="card muted" style="text-align:center">레벨이 오르면 여기에 성장 카드가 생겨요 ⭐</div>`;
  h += ups.map(u=>{ const s=u.stats||{}, d=new Date(u.at);
    return `<div class="gcard"><div class="glv j">Lv.${u.level}</div><div style="flex:1"><div class="j">${titleOf(u.level)}</div>
      <div class="muted">${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 달성</div>
      <div class="gst">${s.quests?`<span>⚔️ 퀘스트 ${s.quests}개</span>`:''}${s.minutes?`<span>⏱ ${s.minutes}분</span>`:''}${s.top?`<span>⭐ ${esc(s.top)}</span>`:''}${s.exams?`<span>📝 모의고사 ${s.exams}회</span>`:''}</div></div></div>`; }).join('');
  return h;
}

/* ── 레벨업 축하 창에 넣을 편지·성장 카드 ── */
function levelUpExtras(a, b){
  const letters = (S.data.letters||[]).filter(l=>l.open && l.level>a && l.level<=b);
  const u = (S.data.levelups||[]).find(x=>x.level===b);
  let h = '';
  if (u && u.stats && (u.stats.quests || u.stats.minutes)){
    h += `<div class="gst" style="justify-content:center;margin:8px 0">${u.stats.quests?`<span>⚔️ 퀘스트 ${u.stats.quests}개</span>`:''}${u.stats.minutes?`<span>⏱ ${u.stats.minutes}분 공부</span>`:''}${u.stats.top?`<span>⭐ ${esc(u.stats.top)} 최고</span>`:''}</div>`;
  }
  if (letters.length) h += `<div class="j" style="margin-top:10px;color:var(--pink-d)">💌 편지가 열렸어요!</div>` +
    letters.map(l=>`<div class="letter" style="text-align:left"><div class="lhead">${LETTER_FROM[l.sender]}</div><div class="lbody">${esc(l.body)}</div></div>`).join('');
  return h;
}

/* ── 부모: 응원 편지 쓰기 ── */
function parentLettersHtml(){
  const L = S.data.family.level, list = S.parentLetters;
  const opts = []; for (let i=L+1;i<=L+20;i++) opts.push(i);
  const def = opts.find(i=>i%5===0) || L+1;
  return `<div class="h2">💌 응원 편지</div><div class="card">
    <p class="muted" style="margin:0 0 8px">"이 레벨에 도착하면 열리는 편지"를 미리 써 두세요. ${esc(S.data.family.kid_name)}이(가) 그 레벨에 도착하는 순간 축하 창에서 열려요. 미리 열어 볼 수는 없어요.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <select class="field" id="lvSel" style="flex:1;min-width:120px">${opts.map(i=>`<option value="${i}" ${i===def?'selected':''}>Lv.${i}에 도착하면</option>`).join('')}</select>
      <select class="field" id="lvFrom" style="flex:1;min-width:100px"><option value="mom" ${S.role==='dad'?'':'selected'}>👩 엄마가</option><option value="dad" ${S.role==='dad'?'selected':''}>👨 아빠가</option></select></div>
    <textarea class="field" id="lvBody" rows="4" maxlength="1000" style="margin-top:8px" placeholder="예) 하람아, Lv.5 축하해! 매일 스스로 계획 세우는 모습이 정말 자랑스러워. 이번 주말에 만화책방 같이 가자 📚"></textarea>
    <button class="btn pink block" style="margin-top:10px" onclick="saveLetter()">편지 넣어 두기</button>
    ${list===undefined ? `<button class="btn gray block" style="margin-top:10px" onclick="loadParentLetters(true)">써 둔 편지 보기</button>`
      : list.length ? `<div class="lbl">써 둔 편지 ${list.length}통</div>${list.map(l=>`<div class="list-row"><span class="tag" style="background:${l.level<=L?'#E6F9F2':'#FFE9F2'}">${l.level<=L?'✔ 열림':'🔒'} Lv.${l.level}</span>
          <div style="flex:1;min-width:0"><div class="j" style="font-size:14px">${LETTER_FROM[l.sender]}</div><div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(l.body)}</div></div>
          ${l.level>L?`<button class="btn gray sm" onclick="deleteLetter(${l.id})">지우기</button>`:''}</div>`).join('')}`
      : `<p class="muted">아직 써 둔 편지가 없어요.</p>`}</div>`;
}
async function loadParentLetters(ask){
  const pin = ask ? await needParent() : parentPin(); if (!pin) return;
  try{ S.parentLetters = await rpc('hq_letters_parent',{p_code:S.code,p_pin:pin}); render(); }catch(e){ toast('😥 '+e.message); }
}
async function saveLetter(){
  const body = $('#lvBody').value.trim(); if (!body) return toast('편지 내용을 써 주세요');
  const pin = await needParent(); if (!pin) return;
  try{ await rpc('hq_write_letter',{p_code:S.code,p_pin:pin,p_sender:$('#lvFrom').value,p_level:+$('#lvSel').value,p_body:body});
    toast(`💌 Lv.${$('#lvSel').value} 편지를 넣어 뒀어요`); $('#lvBody').value=''; await loadParentLetters(false); await sync(); }
  catch(e){ toast('😥 '+e.message); }
}
async function deleteLetter(id){
  const pin = await needParent(); if (!pin) return;
  if (!await confirmBox('<h3>이 편지를 지울까요?</h3>','지우기','btn red')) return;
  try{ await rpc('hq_delete_letter',{p_code:S.code,p_pin:pin,p_id:id}); await loadParentLetters(false); await sync(); }catch(e){ toast('😥 '+e.message); }
}
