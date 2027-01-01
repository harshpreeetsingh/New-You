'use strict';
// Bernoulli naive Bayes, fitted afresh so corrections and deletions take effect.
const Learning=(()=>{
  const features=(date,note)=>[
    'weekday'+new Date(date+'T12:00').getDay(),
    'period'+Math.floor(Number((note.time||'12').slice(0,2))/4),
    'trigger'+(note.trigger||'').trim().toLowerCase(),
    'action'+(note.action||'').trim().toLowerCase()
  ];
  function noteFor(h,date){
    const note=(h.notes&&h.notes[date])||{};
    return {time:note.time,trigger:note.trigger||h.trigger,action:note.action||h.action};
  }
  function forecast(h,end){
    if(!h||!h.logs||typeof h.logs!=='object')return null;
    const rows=Object.entries(h.logs).filter(([d])=>d<=end).map(([d,value])=>({
      loss:value==='setback',x:features(d,noteFor(h,d))
    }));
    const groups=[rows.filter(r=>r.loss),rows.filter(r=>!r.loss)];
    if(rows.length<7||groups.some(g=>g.length<2))return null;
    const next=new Date(end+'T12:00');
    next.setDate(next.getDate()+1);
    const scores=[];
    for(let hour=0;hour<24;hour+=4){
      const time=String(hour).padStart(2,'0')+':00';
      const x=features(HabitModel.localDay(next),{time,trigger:h.trigger,action:h.action});
      if(rows.filter(r=>r.x[1]===x[1]).length<2)continue;
      const likelihoods=groups.map(g=>x.reduce((p,f)=>p*(1+g.filter(r=>r.x.includes(f)).length)/(g.length+2),g.length+1));
      scores.push({time,risk:likelihoods[0]/(likelihoods[0]+likelihoods[1])});
    }
    scores.sort((a,b)=>b.risk-a.risk);
    return scores.length>1 && scores[0].risk-scores.at(-1).risk>.05?scores[0].time:null;
  }
  function observation(h,end){
    if(!h)return 'Choose a habit to begin.';
    const time=forecast(h,end);
    if(time)return 'Your logs suggest a tougher four-hour window tomorrow from '+time+'. Prepare this step beforehand: '+h.action+'.';
    const dates=HabitModel.pastDays(end);
    const logs=h.logs||{};
    const wins=days=>days.filter(d=>logs[d]==='win').length;
    return h.name+' · '+wins(dates.slice(7))+' wins in the last seven days, '+wins(dates.slice(0,7))+' the week before.';
  }
  // Beta(1,1) prior smooths sparse win rates for each replacement.
  function outcomes(h,end){
    const counts=new Map();
    for(const [date,value] of Object.entries(h.logs||{})){
      const action=h.notes?.[date]?.action;
      if(!action||date>end||!['win','setback'].includes(value))continue;
      const row=counts.get(action)||{action,wins:0,total:0};
      row.total++;
      if(value==='win')row.wins++;
      row.score=row.total>=3?(row.wins+1)/(row.total+2):.5;
      counts.set(action,row);
    }
    return counts;
  }
  function alternatives(h,offset){
    const counts=outcomes(h,HabitModel.localDay());
    const score=item=>counts.get(item.action)?.score??.5;
    return Coach.suggestions(h,offset).sort((a,b)=>score(b)-score(a));
  }
  function summary(habits,end){
    const lines=[];
    for(const h of habits){
      if(!h?.logs?.[end])continue;
      const best=[...outcomes(h,end).values()].filter(r=>r.score>.5).sort((a,b)=>b.score-a.score)[0];
      if(best)lines.push(h.name+' · '+best.action+' accompanied '+best.wins+' wins in '+best.total+' check-ins.');
      else if(h.logs[end]==='setback')lines.push(h.name+' · Try a smaller step tomorrow: '+Coach.suggestions(h)[0].action+'.');
    }
    return lines.join(' ');
  }
  return {forecast,observation,alternatives,summary};
})();
if(typeof module!=='undefined') module.exports=Learning;
