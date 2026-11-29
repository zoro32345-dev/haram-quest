/* 하람 퀘스트 · 참고용 추정 (실제 통계 아님)
   원래 Claude 아티팩트 "초4 영재원 실전 모의고사"의 '이 점수라면?' 상자를 그대로 옮기고, 황소 모의고사용 설정을 더했다.
   - 전국 초4 중 추정 위치(상위 %, 40만 명 중 몇 등) · 합격 가능성 · 재미로 보는 대학
   - 점수가 정규분포로 퍼져 있다고 가정한 계산일 뿐, 실제 순위·합격과는 관계없음 */
const EST_SET = {
  gifted: { mean:45, sd:17, students:400000, passMid:68, passSpread:7, passName:'영재원 합격 가능성',
    fine:'이 숫자들은 실제 통계가 아니에요. 전국 4학년 영재시험 점수 자료는 공개된 것이 없어서, 이 모의고사 점수가 평균 45점·표준편차 17점으로 퍼져 있고 교육청 영재원 경쟁률이 약 3~5 : 1이라고 가정해 계산했어요. 대학(국내·세계)은 4학년 점수와 아무 관계가 없는 재미용 표시예요.' },
  bull: { mean:48, sd:18, students:400000, passMid:72, passSpread:7, passName:'황소 레벨테스트 통과 가능성',
    fine:'이 숫자들은 실제 통계가 아니에요. 황소 레벨테스트 점수 자료는 공개되어 있지 않아서, 이 고난도 모의고사 점수가 평균 48점·표준편차 18점으로 퍼져 있고 70점 안팎이면 통과권이라고 가정해 계산했어요. 대학(국내·세계)은 4학년 점수와 아무 관계가 없는 재미용 표시예요.' },
};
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
  const uni = top<=0.3 ? '서울대 · KAIST급' : top<=1 ? '연세대 · 고려대 · POSTECH급' : top<=3 ? '성균관대 · 한양대 · 서강대급' : top<=7 ? '중앙대 · 경희대 · 이화여대급' : top<=15 ? '서울 주요 대학 · 지역 거점 국립대급' : top<=30 ? '수도권 대학급' : '아직 4학년! 지금부터 쌓으면 충분해요';
  // 실력이 오르면 세계 대학도 (상위 7% 이상부터 열림)
  const world = top<=0.1 ? 'MIT · 하버드 · 케임브리지급' : top<=0.3 ? '스탠퍼드 · 옥스퍼드 · 칼텍급' : top<=1 ? '프린스턴 · ETH 취리히 · UC버클리급'
    : top<=3 ? '도쿄대 · 토론토대 · 싱가포르국립대급' : top<=7 ? 'UCLA · 뉴욕대 · 홍콩대급' : '';
  return {top, rank, pass, passLabel, uni, world};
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
    </div><p class="fine">${E.fine}</p></div>`;
}
