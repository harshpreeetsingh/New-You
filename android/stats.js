'use strict';

const Insights = (() => {
  const DAY = 86400000;
  const milestones = [7, 14, 21, 30, 60, 90];
  const levels = ['Beginner', 'Awakening', 'Building Discipline', 'Consistent',
    'Resilient', 'Unstoppable', 'Mastering Yourself'];

  // Keys are already local calendar dates. Treat them as ordinal days to avoid DST drift.
  const dateKey = n => new Date(n * DAY).toISOString().slice(0, 10);
  function ordinal(date) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) return NaN;
    const n = Date.parse(date) / DAY;
    return Number.isInteger(n) && dateKey(n) === date ? n : NaN;
  }

  function count(map, label) {
    if (typeof label !== 'string' || !label.trim()) return;
    const key = label.trim();
    map.set(key, (map.get(key) || 0) + 1);
  }

  function common(map) {
    return [...map.keys()].sort((a,b) => map.get(b) - map.get(a) || a.localeCompare(b))[0] || '—';
  }

  function report(habits, end, range = 0) {
    const last = ordinal(end);
    if (!Number.isInteger(last)) throw new RangeError('Expected a valid journal end date');
    const start = [7, 30, 90].includes(range) ? last - range + 1 : -Infinity;
    const daily = new Map();
    const triggers = new Map(), difficulties = new Map(), times = new Map(), actions = new Map();
    let minutes = 0, workouts = 0, study = 0;
    for (const habit of habits) {
      for (const [date, result] of Object.entries(habit.logs || {})) {
        const n = ordinal(date);
        if (!Number.isInteger(n) || n > last || !['win','setback'].includes(result)) continue;
        const row = daily.get(n) || {date, completed: 0, entries: 0};
        row.entries++;
        if (result === 'win') row.completed++;
        row.score = Math.round(100 * row.completed / row.entries);
        daily.set(n, row);
        if (n < start) continue;
        const note = habit.notes?.[date] || {};
        const action = note.action || habit.action || '';
        if (result === 'win') {
          const saved = Number(note.minutes);
          if (Number.isFinite(saved) && saved > 0 && saved <= 1440) minutes += saved;
          if (habit.kind !== 'build') count(actions, action);
          const practice = habit.kind === 'build' ? habit.name + ' ' + action : action;
          if (/\b(gym|workouts?|exercis\w*|run|running|jogging|lifting|swim\w*|yoga|strength training)\b/i.test(practice)) workouts++;
          if (/\b(study\w*|studies|studied|homework|revision|coursework|exam prep)\b/i.test(practice)) study++;
        } else {
          count(triggers, note.trigger);
          count(difficulties, new Date(n * DAY).toLocaleDateString('en', {weekday:'long', timeZone:'UTC'}));
          if (/^([01]\d|2[0-3]):[0-5]\d$/.test(note.time)) count(times, note.time.slice(0,2) + ':00');
        }
      }
    }

    const dates = [...daily.keys()].sort((a,b) => a - b);
    const first = dates[0] ?? last;
    const days = [];
    for (let n = Number.isFinite(start) ? start : first; n <= last; n++) {
      days.push(daily.get(n) || {date:dateKey(n), score:null, completed:0, entries:0});
    }
    let streak = 0, longest = 0, previous, lossStart;
    let wins = 0, total = 0, completed = 0, entries = 0, xp = 0;
    let recoveryCount = 0, recoverySum = 0, lifetimeRecoveries = 0, recovered = false;
    for (const n of dates) {
      const row = daily.get(n);
      const win = row.completed === row.entries;
      if (n >= start) {
        total++;
        if (win) wins++;
        completed += row.completed;
        entries += row.entries;
      }
      xp += 2 * row.entries + 8 * row.completed;
      if (win) {
        streak = n === previous + 1 ? streak + 1 : 1;
        longest = Math.max(longest, streak);
        if (lossStart !== undefined) {
          lifetimeRecoveries++;
          xp += 5;
          if (n >= start) {
            recoverySum += n - lossStart;
            recoveryCount++;
          }
          recovered = n === last;
          lossStart = undefined;
        }
      } else {
        streak = 0;
        lossStart ??= n;
      }
      previous = n;
    }
    // A pending check-in today can still extend yesterday's streak.
    if (previous < last - 1) streak = 0;
    const badges = milestones.filter(n => longest >= n).map(n => n + '-day streak');
    if (longest) badges.unshift('First win');
    if (lifetimeRecoveries) badges.push('Comeback');
    const level = levels[[20, 70, 140, 300, 600, 900].filter(n => xp >= n).length];
    return {
      score: daily.get(last)?.score ?? null, baseline: daily.get(first)?.score ?? null,
      lastScore: daily.get(previous)?.score ?? null, dayNumber: last - first + 1,
      streak, longest, wins, setbacks: total - wins, total, completed, entries,
      percent: entries ? Math.round(100 * completed / entries) : null,
      xp, level, badges, recovered, recoveryCount,
      recoveryDays: recoveryCount ? Math.round(10 * recoverySum / recoveryCount) / 10 : null,
      comeback: recoveryCount ? Math.round(100 * recoveryCount / recoverySum) : null,
      days, minutes, trigger: common(triggers), hardest: common(difficulties),
      hardestTime: common(times), workouts, study, best: common(actions)
    };
  }

  function graph(container, result) {
    const {days} = result;
    if (!result.total) {
      container.textContent = 'No check-ins in this period.';
      return;
    }
    function svgNode(tag, attributes, label) {
      const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
      for (const [key,val] of Object.entries(attributes)) el.setAttribute(key,val);
      if (label !== undefined) el.textContent = label;
      return el;
    }
    const svg = svgNode('svg', {viewBox:'0 0 350 162', width:'100%', role:'img',
      'aria-label':'Daily completion percentage. Circles mark wins, diamonds mark setbacks and gaps mark unlogged days.'});
    svg.style.display = 'block';
    svg.style.touchAction = 'pan-y';
    const x = i => days.length === 1 ? 185 : 35 + i * 305 / (days.length-1);
    const y = score => 130 - 1.15 * score;
    for (const tick of [0,50,100]) {
      svg.append(svgNode('line',{x1:35,x2:340,y1:y(tick),y2:y(tick),stroke:'var(--line)','stroke-dasharray':'3 4'}),
        svgNode('text',{x:0,y:y(tick)+4,fill:'currentColor','font-size':11},tick+'%'));
    }
    const gradient=svgNode('linearGradient',{id:'chartWash',x1:0,x2:0,y1:0,y2:1});
    gradient.append(svgNode('stop',{offset:'0%', 'stop-color':'#ffa200','stop-opacity':.18}),svgNode('stop',{offset:'100%', 'stop-color':'#ffa200','stop-opacity':0}));
    svg.append(gradient);
    let path = '', area='', left=0;
    const marks = [];
    const radius = days.length > 60 ? 1.6 : 3.5;
    days.forEach((day,i) => {
      if (day.score === null) return;
      const a = x(i), b = y(day.score);
      if(i && days[i-1].score!==null){
        const mid=(x(i-1)+a)/2;
        const curve='C'+mid+' '+y(days[i-1].score)+' '+mid+' '+b+' '+a+' '+b;
        path+=curve;
        area+=curve;
      }else{
        left=a;
        const start='M'+a+' '+b;
        path+=start;
        area+=start;
      }
      if(days[i+1]?.score==null)area+='L'+a+' 130L'+left+' 130Z';
      if (day.completed === day.entries) {
        marks.push(svgNode('circle', {cx:a, cy:b, r:radius, fill:'var(--green)'}));
      } else {
        marks.push(svgNode('rect', {x:a-radius,y:b-radius,width:2*radius,height:2*radius,
          fill:'var(--sand)',transform:'rotate(45 '+a+' '+b+')'}));
      }
    });
    svg.append(svgNode('path',{d:area,fill:'url(#chartWash)'}));
    svg.append(svgNode('path', {d:path,fill:'none',stroke:'var(--green)','stroke-width':2}),...marks);
    for (const i of new Set([0,days.length-1])) {
      svg.append(svgNode('text',{x:x(i),y:154,'text-anchor':i?'end':'start',fill:'currentColor','font-size':11},
        days[i].date.slice(5)));
    }
    const cursor = svgNode('line',{y1:6,y2:138,stroke:'currentColor',opacity:.5});
    svg.append(cursor);
    const detail = document.createElement('div');
    detail.setAttribute('aria-live','polite');
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = String(days.length-1);
    slider.setAttribute('aria-label','Inspect day');
    slider.style.cssText='width:100%;accent-color:var(--green);margin:0';
    slider.hidden = days.length === 1;
    function inspect(index) {
      const i = Math.max(0,Math.min(days.length-1,index));
      const day = days[i];
      cursor.setAttribute('x1',x(i));
      cursor.setAttribute('x2',x(i));
      slider.value = String(i);
      const label = day.score === null ? 'Unlogged' : day.score+'% · '+day.completed+' of '+day.entries+' won';
      detail.textContent = day.date + ' · ' + label;
      slider.setAttribute('aria-valuetext',detail.textContent);
    }
    function point(event) {
      const box = svg.getBoundingClientRect();
      if (box.width) inspect(Math.round(((event.clientX-box.left)*350/box.width-35)*(days.length-1)/305));
    }
    slider.oninput = () => inspect(Number(slider.value));
    svg.onpointerdown = point;
    svg.onpointermove = event => {if (event.buttons) point(event);};
    container.replaceChildren(svg, slider, detail);
    inspect(days.length-1);
  }
  return {report, graph};
})();
if (typeof module !== 'undefined') module.exports = Insights;
