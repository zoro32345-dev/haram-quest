// bull/*.json 문제은행을 앱이 읽는 bull-data.js 한 파일로 합치고 형식을 검사한다.  사용: node build-bull.js
const fs = require('fs'), path = require('path');
const AREAS = ['num','pattern','geo','count','logic','word'];
const EXTRA = [['calc','num']];   // 추가 문제 파일: [파일 이름, 영역] — 황소 실전형 연산·개념 문제
const all = [], errs = [];
for (const [file, a] of AREAS.map(x=>[x,x]).concat(EXTRA)) {
  const f = path.join(__dirname, 'bull', file + '.json');
  if (!fs.existsSync(f)) { errs.push(`없음: ${file}.json`); continue; }
  const arr = JSON.parse(fs.readFileSync(f, 'utf8'));
  const cnt = {1:0,2:0,3:0,4:0}; let diag = 0;
  for (const p of arr) {
    const where = p.id || '(id 없음)';
    if (p.area !== a) errs.push(`${where}: area`);
    if (![1,2,3,4].includes(p.level)) errs.push(`${where}: level`); else cnt[p.level]++;
    if (!p.q || !p.solution) errs.push(`${where}: q/solution`);
    if (p.type === 'num') { if (!Number.isFinite(Number(p.answer))) errs.push(`${where}: num answer`); }
    else if (p.type === 'choice') { if (!Array.isArray(p.choices) || p.choices.length !== 4 || ![0,1,2,3].includes(p.answer)) errs.push(`${where}: choice`); }
    else errs.push(`${where}: type`);
    if (/<script|on\w+=|javascript:/i.test(JSON.stringify(p))) errs.push(`${where}: 위험한 HTML`);
    if (p.diag) diag++;
    all.push({ id:p.id, area:p.area, level:p.level, type:p.type, q:p.q, choices:p.choices, answer:p.answer, unit:p.unit||'', hint:p.hint||'', solution:p.solution, fig:p.fig||'', diag:!!p.diag });
  }
  console.log(file.padEnd(8), arr.length, '문제', JSON.stringify(cnt), 'diag', diag);
}
const ids = new Set(); all.forEach(p => { if (ids.has(p.id)) errs.push('중복 id ' + p.id); ids.add(p.id); });
if (errs.length) console.log('문제점:\n - ' + errs.join('\n - '));
fs.writeFileSync(path.join(__dirname, 'bull-data.js'),
  '/* 황소 도전 문제은행 — build-bull.js 가 bull/*.json 에서 만든 파일 (직접 고치지 말 것) */\nwindow.BULL_BANK = ' + JSON.stringify(all) + ';\n');
console.log('합계', all.length, '문제 → bull-data.js');
