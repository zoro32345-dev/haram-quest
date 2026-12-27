/* 하람 퀘스트 · 🏔️ 가상 전국 등수 (실제 통계 아님. predict.js, bull.js 다음에 읽음)
   황소 문제를 풀 때마다 영역별 실력 점수가 조금씩 움직인다. 어려운 문제를 맞히면 많이, 쉬운 문제를 맞히면 조금 오르고 틀리면 내려간다.
   여섯 영역 평균을 "초4 40만 명이 종 모양으로 퍼져 있다"는 가정에 넣어 등수로 바꾼다. 저장하지 않고 풀이 기록에서 매번 다시 계산 */
const RK = { students:400000, b:{1:.2,2:.8,3:1.5,4:2.2}, start:{1:0,2:.5,3:1}, k:.12, w:.5 };
function rkSkills(logs){
  const d = B.data?.state?.diag||{}, th = {}; B_AREAS.forEach(a=>{ th[a.k] = RK.start[d[a.k]] ?? 0; });
  logs.forEach(l=>{ if (l.mode==='diag' || th[l.area]===undefined || !RK.b[l.level]) return;
    const exp = 1/(1+Math.exp(-(th[l.area]-RK.b[l.level])/RK.w));
    th[l.area] += RK.k*((l.c ? (l.hint?.7:1) : 0) - exp); });
  return th;
}
function rkOf(logs){
  const th = rkSkills(logs), z = Object.values(th).reduce((a,b)=>a+b,0)/B_AREAS.length;
  const top = Math.max(.01, Math.min(99.9, (1-.5*(1+estErf(z/Math.SQRT2)))*100));
  return { th, top, rank: Math.max(1, Math.round(RK.students*top/100)) };
}
const rkNow = () => rkOf(bLogs());
const rkN = n => n.toLocaleString();
function rkCard(){
  if (!B.data?.state?.diag) return '';
  const logs = bLogs(), now = rkOf(logs), was = rkOf(logs.filter(l=>l.day<today())), wk = rkOf(logs.filter(l=>l.day<addDays(today(),-6)));
  const up = was.rank-now.rank, wup = wk.rank-now.rank;
  const best = B_AREAS.slice().sort((a,b)=>now.th[b.k]-now.th[a.k])[0], goal = [50,40,30,20,15,10,7,5,3,2,1,.5,.1].find(t=>t<now.top);
  return `<div class="h2">🏔️ 가상 전국 등수</div><div class="card rkcard"><div style="text-align:center"><img class="flag" src="art/flag.webp" alt=""><span class="pbadge">재미로 보는 추정</span>
    <div class="bigscore j">${rkN(now.rank)}<small>등</small></div><div class="muted">초4 40만 명 중 · 상위 약 ${fmtTop(now.top)}%</div>
    <div class="j" style="margin-top:6px;color:${up>0?'var(--green)':'var(--sub)'}">${up>0?`▲ 오늘 ${rkN(up)}등 올랐어!`:up<0?`오늘 ${rkN(-up)}등 내려감 · 다음 문제로 만회해 보자!`:'문제를 풀면 등수가 움직여요'}</div>
    ${wup>0?`<div class="muted">일주일 전보다 ${rkN(wup)}등 위</div>`:''}</div>
    <div class="muted" style="margin-top:10px">${best.e} 가장 강한 영역은 <b>${best.n}</b>${goal?`<br>🎯 다음 목표: 상위 ${goal}% (${rkN(Math.round(RK.students*goal/100))}등)`:''}</div>
    <p class="muted" style="font-size:12px;margin:8px 0 0">진짜 전국 순위가 아니에요. 전국 학생의 점수 자료가 없어서, 하람이가 푼 문제의 난이도와 정답만으로 짐작한 숫자예요. 어제의 나와 비교하는 데 써 주세요.</p></div>`;
}
function rkMove(p){ // 방금 푼 문제로 오른 등수 (오른 것만 보여 줌)
  const m = B.run?.rank?.[p.pid]; if (!m) return '';
  const up = m.from-m.to; return up>0 ? `<div class="j" style="margin-top:4px">🏔️ 가상 전국 ${rkN(m.to)}등 · ▲ ${rkN(up)}</div>` : '';
}
