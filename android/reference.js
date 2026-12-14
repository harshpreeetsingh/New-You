const paths={
 Today:'M12 2a10 10 0 1 0 .01 0M12 6a6 6 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0',
 Progress:'M2 18l7-8 5 4 8-10M15 4h7v7',
 Habits:'M3 5l1.5 1.5L7 4M11 5h10M3 12l1.5 1.5L7 11M11 12h10M3 19l1.5 1.5L7 18M11 19h10',
 Analytics:'M3 3v18h18M7 15l4-5 4 3 5-7',
 settings:'M10 7h11M3 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 17h11M15 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 shield:'M12 2L3 6v6q0 7 9 10 9-3 9-10V6zM8 12l3 3 5-6',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',
 remove:'M12 3a9 9 0 1 0 .01 0M6 6l12 12',
 done:'M4 12l5 5L20 6',fire:'M12 2q7 7 7 13a7 7 0 0 1-14 0q0-4 3-6l2 4q4-5 2-11z'
};
const icon=k=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const names={'Nightly report':'Nightly Report','Weekly review':'Weekly AI Review',Replacement:'AI Habit Replacement',Settings:'AI Notification Settings'};
function header(){
  if(page==='Today')return '<div class="brandTitle">NEW YOU<small>Discipline &amp; Accountability</small></div>'+btn('go:Settings',icon('settings')+'<span class="sr">Settings</span>','round');
  if(page==='Progress')return '<h1>Progress</h1>';
  if(page==='Habits')return '<div class="brandTitle">Transformation Matrix<small>Systemic Habit Replacement</small></div>';
  if(page==='Analytics')return '<strong>Analytics</strong>';
  if(page==='Replacement')return btn('go:Habits','Cancel','cancel')+'<strong>'+names[page]+'</strong>';
  return btn('go:'+(['Replacement','New habit'].includes(page)?'Habits':'Today'),'‹','round back')+'<strong>'+esc(editing?'Edit habit':names[page]||page)+'</strong>';
}
function strip(list){
  const monday=new Date(day+'T12:00');
  monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  return '<div class="week">'+Array.from('MTWTFSS',(letter,i)=>{
    const d=new Date(monday);d.setDate(d.getDate()+i);
    const key=localDay(d),current=key===day;
    const score=key>localDay()?null:report(list,key,7).score;
    return '<div class="'+(current?'current':'')+'"><small>'+letter+'</small><b>'+(score===100?icon('done'):score!=null?'↓':current?icon('fire'):'')+'</b></div>';
  }).join('')+'</div>';
}
function stack(list){
  return list.map(h=>btn('pick:'+esc(h.id),'<i>'+icon(h.kind==='build'?'done':'remove')+'</i><span>'+esc(h.name)+'<small>'+esc(h.schedule||h.action)+'</small></span><em>● '+(h.kind==='build'?'Building':'Replacing')+'</em>','item stack')).join('');
}
function dial(value,label){
  return '<div class="ring" style="--value:'+(parseFloat(value)||0)+'%"><div>'+(value??'—')+'<small>'+label+'</small></div></div>';
}
function home(h,r){
  const note=h?.notes[day]||{};
  const text=h?.logs[day]?'Today’s debrief confirmed.':'Awaiting evening debrief confirmation.';
  const details=h?'<details class="adjust"><summary>'+esc(h.name)+'</summary>'+select('active','Habit',state.habits.map(x=>[x.id,x.name]),h.id)+input('date','Check-in date',day,'date','max="'+localDay()+'" required')+input('cause','Trigger',note.trigger??h.trigger)+input('time','Time',note.time||new Date().toTimeString().slice(0,5),'time')+input('minutes','Minutes reclaimed',note.minutes??'','number','min="0" max="1440"')+(h.logs[day]?btn('clear','Clear check-in'):'')+go('Replacement','Review replacement')+'</details>':'';
  return '<p class="accent">'+new Date(day+'T12:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'})+' · DAY '+r.dayNumber+'</p>'+strip(state.habits)+
  '<section class="card score">'+dial(r.score,'Consistency')+'<div><div class="eyebrow">Consistency score</div><strong>'+(r.score??'—')+'/100</strong><small>'+text+'</small></div></section>'+
  '<section class="card poll"><div class="headrow"><i>'+icon('shield')+'</i><div><div class="eyebrow">Daily accountability</div><h2>DID YOU WIN TODAY?</h2></div></div><p>Be relentlessly honest. Relapses are captured without shame to retool your next 24-hour neural strategy.</p>'+
  (h&&state.habits.length>1?details:'')+'<div class="answers">'+['win','setback'].map((v,i)=>btn(h?'log:'+v:'go:New habit',i?'I LOST TODAY':'YES SIRR 🫡',h?.logs[day]===v?'chosen':'')).join('')+'</div>'+(h&&state.habits.length===1?details:'')+'</section>'+
  btn('go:Nightly report','<i>'+icon('file')+'</i><span><div class="eyebrow">Nightly report</div>Day 1: '+(r.baseline??'—')+'/100 · Today: '+(r.score??'—')+'/100<small>'+esc(HabitModel.recap(state.habits,day))+'</small></span><span class="arrow">↗</span>','item night')+
  '<h2 class="stackTitle">Active Discipline Stack ('+state.habits.length+')</h2>'+stack(state.habits)+go('New habit','＋ Add habit');
}
function matrix(){
  const remove=state.habits.filter(h=>h.kind!=='build'),build=state.habits.filter(h=>h.kind==='build');
  return card('Neuro-Replacement Architecture','<p>Never simply suppress impulses. Anchor the craving impulses directly to structured positive replacement habits.</p>'+numbers([[remove.length,'Remove (impulses)'],[build.length,'Add (disciplines)']]))+
  [['REMOVE HABIT',remove,'break'],['ADD HABIT',build,'build']].map(([title,items,kind])=>'<h2 class="sectionName">'+title+' ('+items.length+')</h2>'+stack(items)+btn('new:'+kind,'＋ Add habit')).join('');
}
function bars(list){
  const weeks=Array.from({length:4},(_,i)=>{
    const end=new Date(day+'T12:00');
    end.setDate(end.getDate()-7*(3-i));
    const score=report(list,localDay(end),7).percent;
    return '<div><b style="height:'+(score??0)+'%"></b><small>W'+(i+1)+' · '+fmt(score)+'</small></div>';
  });
  return '<div class="bars">'+weeks.join('')+'</div>';
}
function navigation(){
  nav.hidden=!tabs.includes(page);
  if(nav.hidden)return;
  if(!nav.innerHTML)nav.innerHTML=tabs.map(n=>btn('go:'+n,icon(n)+n,'tab')).join('');
  nav.style?.setProperty('--slot',tabs.indexOf(page));
  nav.querySelectorAll?.('button').forEach((button,i)=>{
    const on=tabs[i]===page;
    button.classList.toggle('chosen',on);
    button.setAttribute('aria-current',on?'page':'false');
  });
}
function milestones(r){
  const titles=['Awakening','Building Discipline','Consistent','Resilient','Unstoppable','Mastering Yourself'];
  return '<h2 class="stackTitle">Discipline Milestones</h2><section class="card grouped">'+levels.map((target,i)=>{
    const won=r.longest>=target;
    return '<div class="entry"><i>'+icon(won?'shield':'Today')+'</i><span>'+titles[i]+' · '+target+' Days<small>'+Math.min(r.longest,target)+'/'+target+' consecutive days completed</small></span><em>'+(won?'● Achieved':'In Flight')+'</em></div>';
  }).join('')+'</section>';
}
function progressCards(r,filters){
  const tier='<section class="card score">'+dial(fmt(r.comeback),'Comeback')+'<div><h2>Mastery Tier: '+esc(r.level)+'</h2><small>'+(r.recoveryDays?'Average recovery · '+r.recoveryDays+' days':'Recovery appears after a setback and a win.')+'</small><progress max="100" value="'+(r.comeback||0)+'"></progress></div></section>';
  return card('Consistency Journey','<small>Day 1 baseline: '+(r.baseline??'—')+'/100 · Current: '+(r.score??'—')+'/100</small>'+filters+'<div id="plot"></div><small>● Win Days　◇ Setback Dips (Honest Record)</small>')+tier+
    '<div class="tiles">'+[['Current Streak',r.streak+' Days',r.xp+' XP'],['Longest Streak',r.longest+' Days','Personal best'],['Total Wins',r.wins,r.total+' logged']].map(([k,v,n])=>'<div class="card"><small>'+k+'</small><strong>'+v+'</strong><small>↗ '+n+'</small></div>').join('')+'</div>'+milestones(r);
}
let optionIndex=0;
function replacement(h){
  const options=Learning.alternatives(h,offset);
  const selected=options[optionIndex];
  return '<div class="eyebrow">Target Habit to Eliminate</div><h1>'+esc(h.name)+'</h1><aside>Root Trigger Addressed<small>'+esc(h.trigger||'Unspecified')+'</small></aside><h2>AI Recommended Replacements</h2>'+
    options.map((s,i)=>btn('option:'+i,'Option '+(i+1)+': '+esc(s.action),'choice '+(i===optionIndex?'selected':''))).join('')+
    '<section class="card grouped"><div class="entry"><i>'+icon('shield')+'</i><span>Why It Fits<small>'+esc(selected.why)+'</small></span></div><div class="entry"><i>'+icon('Today')+'</i><span>Starting Schedule<small>'+esc(selected.schedule)+'</small></span></div></section>'+
    card(esc(selected.action)+' ✓','<small>'+esc(selected.why)+'</small>')+btn('more','Other ideas')+btn('edit','Edit habit')+btn('delete','Remove')+btn('replace:'+optionIndex,'Adopt “'+esc(selected.action)+'” as verified replacement','wide docked');
}
