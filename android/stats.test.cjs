const {test} = require('node:test');
const assert = require('node:assert/strict');
const {report,graph} = require('./stats.js');

test('scores exclude unreported habits, distinguish zero from no data, and exclude future data',()=>{
  const a = {logs:{'2026-12-01':'win','2026-12-02':'setback','2026-12-05':'win'}};
  const b = {logs:{'2026-12-02':'win'}};
  const r = report([a,b],'2026-12-03');
  assert.deepEqual(r.days.map(d=>d.score),[100,50,null]);
  assert.equal(r.baseline,100);
  assert.equal(r.score,null);
  assert.equal(r.percent,67);
  assert.equal(r.wins,1);
  assert.equal(r.setbacks,1);
  assert.equal(r.total,2);
  assert.equal(report([a],'2026-12-02').score,0);
  assert.equal(report([],'2026-12-02').baseline,null);
});

test('calendar ranges and streaks across a leap day',()=>{
  const a = {logs:{'2024-02-28':'win','2024-02-29':'win','2024-03-01':'win'}};
  const r = report([a],'2024-03-02',7);
  assert.equal(r.days.length,7);
  assert.equal(r.days[0].date,'2024-02-25');
  assert.equal(r.streak,3);
  assert.equal(report([a],'2024-03-03').streak,0);
  const later = report([a],'2024-04-03',30);
  assert.equal(later.total,0);
  assert.equal(later.longest,3);
  assert.equal(later.xp,30);
});

test('corrections recalculate XP once, and a setback preserves earned achievements',()=>{
  const logs={};
  for(let day=1;day<=7;day++)logs['2026-11-0'+day]='win';
  const days=report([{logs}],'2026-11-07');
  logs['2026-11-08']='setback';
  logs['2026-11-10']='win';
  const next=report([{logs}],'2026-11-10');
  assert.ok(next.badges.includes('7-day streak'));
  assert.equal(next.xp,days.xp+17);
  assert.equal(next.comeback,50);
  assert.equal(next.recovered,true);
  logs['2026-11-08']='win';
  const fixed=report([{logs}],'2026-11-10');
  assert.equal(fixed.xp,90);
  assert.equal(fixed.comeback,null);
  assert.equal(fixed.longest,8);
  assert.equal(fixed.streak,1);
});

test('analytics use recorded actions, times and measured savings',()=>{
  const a={kind:'break',name:'Phone',logs:{'2026-12-01':'win','2026-12-02':'setback'},
    notes:{'2026-12-01':{action:'Study',minutes:15},'2026-12-02':{trigger:'Stress',time:'22:30'}}};
  const r=report([a],'2026-12-02');
  assert.equal(r.minutes,15);
  assert.equal(r.hardest,'Wednesday');
  assert.equal(r.hardestTime,'22:00');
  assert.equal(r.trigger,'Stress');
  assert.equal(r.best,'Study');
  assert.equal(r.study,1);
  assert.equal(r.workouts,0);
});

test('interactive chart shows gaps, recovery and selected-day details',()=>{
  class Element {
    constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.style={};}
    setAttribute(k,v){this.attrs[k]=v;}
    append(...els){this.children.push(...els);}
    replaceChildren(...els){this.children=els;}
  }
  global.document={createElementNS:(_,tag)=>new Element(tag),createElement:tag=>new Element(tag)};
  try {
    const el = new Element('div');
    graph(el,report([{logs:{'2026-12-01':'win','2026-12-03':'setback','2026-12-04':'win'}}],'2026-12-04'));
    const [svg,slider,detail]=el.children;
    assert.equal(svg.children.find(e=>e.tag==='path').attrs.d.match(/M/g).length,2);
    assert.match(detail.textContent,/100%/);
    slider.value='1';
    slider.oninput();
    assert.match(detail.textContent,/Unlogged/);
    slider.value='2';
    slider.oninput();
    assert.match(detail.textContent,/0% · 0 of 1/);
  } finally {delete global.document;}
});
