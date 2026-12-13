/* 하람 퀘스트 · 참고용 추정 (실제 통계 아님)
   원래 Claude 아티팩트 "초4 영재원 실전 모의고사"의 '이 점수라면?' 상자를 그대로 옮기고, 황소 모의고사용 설정을 더했다.
   - 전국 초4 중 추정 위치(상위 %, 40만 명 중 몇 등) · 합격 가능성 · 재미로 보는 대학
   - 점수가 정규분포로 퍼져 있다고 가정한 계산일 뿐, 실제 순위·합격과는 관계없음 */
const EST_SET = {
  gifted: { mean:45, sd:17, students:400000, passMid:68, passSpread:7, passName:'영재원 합격 가능성',
    fine:'이 숫자들은 실제 통계가 아니에요. 전국 4학년 영재시험 점수 자료는 공개된 것이 없어서, 이 모의고사 점수가 평균 45점·표준편차 17점으로 퍼져 있고 교육청 영재원 경쟁률이 약 3~5 : 1이라고 가정해 계산했어요. 대학(국내·세계)은 4학년 점수와 아무 관계가 없는 재미용 표시예요.' },
  bull: { mean:48, sd:18, students:400000, passMid:36, passSpread:6, passName:'황소 입학 가능성 (일품반 이상)',
    fine:'이 숫자들은 실제 통계가 아니에요. 황소 입학테스트 점수 자료는 공개되어 있지 않아서, 이 모의고사 점수가 평균 48점·표준편차 18점(100점 기준)으로 퍼져 있고, 후기에 알려진 일품반 커트라인(60점 만점에 약 20점) 근처부터 입학권이라고 가정해 계산했어요. 대학(국내·세계)은 4학년 점수와 아무 관계가 없는 재미용 표시예요.' },
};
/* 재미로 보는 대학 — 상위 몇 % 이내면 이 대학급 (위에서부터 검사). 실제 입시와 관계없는 재미용 */
const UNI_KR = [
  {top:0.07, name:'서울대 의대'},
  {top:0.1,  name:'연세대 의대 · 가톨릭대 의대'},
  {top:0.2,  name:'성균관대 의대 · 울산대 의대 · 고려대 의대'},
  {top:0.35, name:'서울대 공대·자연대 · KAIST'},
  {top:0.6,  name:'부산대·경북대·전남대 의대 (지역 국립대 의대)'},
  {top:1,    name:'연세대 · 고려대 · POSTECH'},
  {top:2,    name:'서강대 · 성균관대 · 한양대'},
  {top:3,    name:'중앙대 · 경희대 · 한국외대 · 서울시립대'},
  {top:5,    name:'이화여대 · 건국대 · 동국대 · 홍익대'},
  {top:8,    name:'국민대 · 숭실대 · 세종대 · 아주대 · 인하대'},
  {top:12,   name:'부산대 · 경북대 · 단국대 · 광운대 · 명지대'},
  {top:18,   name:'충남대 · 전남대 · 서울과기대 · 한국항공대'},
  {top:25,   name:'가천대 · 상명대 · 강원대 · 충북대 · 전북대'},
  {top:35,   name:'경기대 · 한성대 · 인천대 · 제주대'},
];
const UNI_WORLD = [
  {top:0.07, name:'하버드 의대 · MIT'},
  {top:0.1,  name:'하버드 · 스탠퍼드 · 케임브리지'},
  {top:0.2,  name:'옥스퍼드 · 칼텍 · 프린스턴'},
  {top:0.35, name:'예일 · 시카고대 · ETH 취리히'},
  {top:0.6,  name:'존스홉킨스 · 임페리얼 칼리지 · 펜실베이니아대'},
  {top:1,    name:'UC버클리 · 컬럼비아 · 코넬'},
  {top:2,    name:'UCL · 도쿄대 · 토론토대'},
  {top:3,    name:'싱가포르국립대 · 칭화대 · 베이징대'},
  {top:5,    name:'UCLA · 뉴욕대 · 멜버른대'},
  {top:7,    name:'홍콩대 · 교토대 · 미시간대 · 맥길대'},
];
const tierOf = (list, top) => list.find(t=>top <= t.top) || null;
function scoreForTop(t, kind){ // 상위 t% 가 되는 점수 (이분 탐색)
  let lo=0, hi=200; for(let i=0;i<40;i++){ const mid=(lo+hi)/2; const E=EST_SET[kind], z=(mid-E.mean)/E.sd; const top=(1-0.5*(1+estErf(z/Math.SQRT2)))*100; if (top>t) lo=mid; else hi=mid; } return hi;
}
function estErf(x){ const s=Math.sign(x); x=Math.abs(x); const t=1/(1+0.3275911*x); const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return s*y; }
function estimate(score, kind='gifted'){
  const E = EST_SET[kind];
  const z = (score-E.mean)/E.sd;
  let top = (1-0.5*(1+estErf(z/Math.SQRT2)))*100;
  top = Math.max(0.05, Math.min(99.9, top));
  const rank = Math.max(1, Math.round(E.students*top/100));
  let pass = 100/(1+Math.exp(-(score-E.passMid)/E.passSpread));
  pass = Math.round(Math.max(3, Math.min(97, pass)));
  const passLabel = pass>=75 ? '합격권' : pass>=45 ? '도전권' : '조금 더 노력';
  const uni = tierOf(UNI_KR, top), world = tierOf(UNI_WORLD, top);
  // 다음 목표: 한 단계 위 대학이 되려면 몇 점 더?
  let next = null;
  const nk = [...UNI_KR].reverse().find(t=>t.top < top);
  if (nk){ const need = scoreForTop(nk.top, kind); if (need <= 100) next = { name: nk.name, need: Math.max(1, Math.ceil(need - score)) }; }
  return {top, rank, pass, passLabel, uni: uni ? uni.name : '아직 4학년! 지금부터 쌓으면 충분해요', world: world ? world.name : '', next};
}
/* 보너스 코인 내역 (기본 + 어려운 과제 보너스 + 성과 보너스) */
function bonusHtml(b){
  if (!b || (!b.diff && !b.perf)) return '';
  return `<div class="bonusbox"><span>🪙 기본 ${b.base||0}</span>${b.diff?`<span class="bd">💪 어려운 과제 +${b.diff}</span>`:''}${b.perf?`<span class="bp">🌟 성과 보너스 +${b.perf}</span>`:''}</div>`;
}
const fmtTop = t => t<1 ? t.toFixed(1) : String(Math.round(t));
function predictHtml(score, max, kind='gifted', title='이 점수라면?'){
  const pct = Math.round(100*score/max), e = estimate(pct, kind), E = EST_SET[kind];
  return `<div class="predict"><div class="ptitle"><span class="pbadge">참고용 추정</span><span class="j" style="font-size:18px">${title}</span></div>
    <div class="pgrid">
      <div class="pitem"><span class="k">전국 초4 중 추정 위치</span><span class="v">상위 약 ${fmtTop(e.top)}%</span><span class="s">40만 명 중 약 ${e.rank.toLocaleString()}등</span></div>
      <div class="pitem"><span class="k">${E.passName}</span><span class="v">약 ${e.pass}%</span><span class="s">${e.passLabel}</span></div>
      <div class="pitem"><span class="k">재미로 보는 대학</span><span class="v" style="font-size:17px">${e.uni}</span><span class="s">근거 없는 재미용</span></div>
      <div class="pitem ${e.world?'':'locked'}"><span class="k">🌍 재미로 보는 세계 대학</span>${e.world
        ? `<span class="v" style="font-size:17px">${e.world}</span><span class="s">근거 없는 재미용</span>`
        : `<span class="v" style="font-size:15px;color:var(--sub)">🔒 실력이 더 오르면 열려요!</span><span class="s">상위 7% 안에 들면 세계 대학이 보여요</span>`}</div>
    </div>${e.next?`<div class="pnext">🎯 앞으로 <b>${e.next.need}점</b> 더 받으면 → <b>${e.next.name}</b>급</div>`:`<div class="pnext">🏆 이 모의고사로 갈 수 있는 최고 단계! 이 실력을 계속 지켜 봐요</div>`}
    <p class="fine">${E.fine}</p></div>`;
}
