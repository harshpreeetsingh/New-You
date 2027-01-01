'use strict';
const {localDay,pastDays}=HabitModel;
const key='new-you.journal.v1';
const main=document.querySelector('main'),nav=document.querySelector('nav');
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const tabs=['Today','Progress','Habits','Analytics'];
const levels=[7,14,21,30,60,90];
const defaultPrefs={enabled:false,start:'22:00',end:'08:00',poll:'21:00',interval:60,tone:'gentle',category:'balanced',adaptive:true,memory:true,quiet:true};
const TIME=/^([01]\d|2[0-3]):[0-5]\d$/;
const DAY=/^\d{4}-\d\d-\d\d$/;
const HABIT_ID=/^[-a-zA-Z0-9_]+$/;
const asObject=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
function normalizeHabit(h){
  const src=asObject(h);
  if(!src||!HABIT_ID.test(src.id)||typeof src.name!=='string'||typeof src.action!=='string')return null;
  const logs={},notes={};
  for(const [d,v] of Object.entries(asObject(src.logs)||{}))if(DAY.test(d)&&(v==='win'||v==='setback'))logs[d]=v;
  for(const [d,n] of Object.entries(asObject(src.notes)||{}))if(DAY.test(d)&&asObject(n))notes[d]=n;
  return {id:src.id,name:src.name,action:src.action,kind:src.kind==='build'?'build':'break',
    goal:typeof src.goal==='string'?src.goal:'',trigger:typeof src.trigger==='string'?src.trigger:'',
    schedule:typeof src.schedule==='string'?src.schedule:'',logs,notes};
}
function normalizePrefs(raw){
  const src=asObject(raw)||{},next={...defaultPrefs};
  for(const k of ['enabled','adaptive','memory','quiet'])if(k in src)next[k]=!!src[k];
  for(const k of ['start','end','poll'])if(TIME.test(src[k]))next[k]=src[k];
  if([30,60,120,180].includes(Number(src.interval)))next.interval=Number(src.interval);
  if(['direct','gentle','stoic'].includes(src.tone))next.tone=src.tone;
  if(['balanced','positive'].includes(src.category))next.category=src.category;
  return next;
}
function normalizeState(raw){
  const src=asObject(raw);
  if(!src||!Array.isArray(src.habits))return null;
  const habits=[];
  for(const h of src.habits){
    const next=normalizeHabit(h);
    if(!next)return null;
    habits.push(next);
  }
  const history=Array.isArray(src.history)?src.history.filter(e=>asObject(e)&&typeof e.id==='string'):[];
  const theme=['dark','light','auto'].includes(src.theme)?src.theme:'dark';
  const active=typeof src.active==='string'&&habits.some(h=>h.id===src.active)?src.active:habits[0]?.id;
  return {habits,history,theme,active,reminders:normalizePrefs(src.reminders)};
}
let state,blocked=false;
try{
  const parsed=JSON.parse(localStorage.getItem(key)||'null');
  state=parsed==null?normalizeState({habits:[],theme:'dark'}):normalizeState(parsed);
  if(!state)throw Error();
}catch{
  blocked=true;
  state=normalizeState({habits:[],theme:'dark'});
}
const prefs=state.reminders;
let draftKind='break';
let page='Today',day=localDay(),range=7,scope='all',offset=0,editing=false,lastDay=day;
const active=()=>state.habits.find(h=>h.id===state.active)||state.habits[0];
const report=(habits=state.habits,end=day,span=0)=>Insights.report(habits,end,span);
const fmt=v=>v==null?'—':v+'%';
const dateLabel=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const btn=(action,label,cls='link')=>`<button type="button" class="${cls}" data-act="${action}">${label}</button>`;
const go=(target,label=target)=>btn('go:'+target,label);
const card=(title,body)=>`<section class="card"><h2>${title}</h2>${body}</section>`;
const item=(action,title,sub,tag='›')=>btn(action,`<span>${esc(title)}<small>${esc(sub)}</small></span><em>${esc(tag)}</em>`,'item');
const input=(id,label,value='',type='text',attrs='')=>`<label>${label}<input id="${id}" type="${type}" value="${esc(value)}" maxlength="120" ${attrs}></label>`;
const select=(id,label,values,value)=>`<label>${label}<select id="${id}">${values.map(([v,n])=>`<option value="${esc(v)}" ${v==value?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const toggle=(id,label)=>`<p><label><input type="checkbox" id="${id}" ${prefs[id]?'checked':''}> ${label}</label></p>`;
const numbers=rows=>'<div class="numbers">'+rows.map(([v,n])=>`<div>${esc(v)}<small>${n}</small></div>`).join('')+'</div>';
let timer;
function notify(text){
  $('status').textContent=text;
  clearTimeout(timer);
  timer=setTimeout(()=>$('status').textContent='',4200);
}
function plan(){
  if(!window.Device)return;
  const h=active(),now=localDay(),r=report(state.habits,now),w=report(state.habits,now,7);
  const yesterday=pastDays(now)[12];
  const recovery=prefs.adaptive&&h?.logs[yesterday]==='setback';
  const tone=recovery?'gentle':prefs.tone;
  const summary=HabitModel.recap(state.habits,now)+' Score '+fmt(r.score)+' · '+r.streak+' day streak.';
  Device.plan(JSON.stringify({...prefs,end:prefs.quiet?prefs.end:prefs.start,enabled:!!(prefs.enabled&&h),day:now,active:h?.id||'',name:h?.name||'',action:h?.action||'',
    riskWindow:prefs.adaptive&&prefs.memory&&h?Learning.forecast(h,now):null, tone, messages:h?Coach.campaign(prefs.memory?h:{...h,logs:{},notes:{}},tone,prefs.category):[],summary:summary+(prefs.memory?' '+Learning.observation(h,now):''),
    weekly:w.wins+' winning days · '+w.setbacks+' setback days. '+Coach.review(state.habits,w)[0]}));
}
function save(){
  try{
    if(blocked)throw Error();
    localStorage.setItem(key,JSON.stringify(state));
  }catch{notify('Could not save. Check device storage.');return false;}
  try{plan();}catch{notify('Saved. Check reminder permissions.');}
  return true;
}
function log(h,d,value,notes){
  h.logs[d]=value;
  h.notes[d]={...notes,action:h.action};
}
window.refreshEvents=()=>{
  if(!window.Device||blocked)return;
  let events;
  try{events=JSON.parse(Device.events());}catch{return;}
  if(!Array.isArray(events))return;
  const now=localDay();
  if(lastDay!==now){if(day===lastDay)day=now;lastDay=now;render();}
  if(!events.length)return;
  if(!Array.isArray(state.history))state.history=[];
  for(const e of events){
    if(!asObject(e)||typeof e.id!=='string')continue;
    if(state.history.some(entry=>entry.id===e.id))continue;
    const h=state.habits.find(x=>x.id===e.habit);
    if(!h)continue;
    state.history.push(e);
    if(['win','setback'].includes(e.type)&&DAY.test(e.day)&&!h.logs[e.day]){
      log(h,e.day,e.type,{...(h.notes[e.day]||{}),time:e.time});
      state.active=h.id;day=e.day;page='Today';
    }
  }
  if(save())for(const e of events)if(e&&e.id)Device.ack(e.id);
  render();
};
function week(list){
  return '<div class="week">'+pastDays(day).slice(-7).map(d=>{
    const score=report(list,d,7).score;
    return `<div><small>${dateLabel(d).slice(0,1)}</small><b>${score==null?'·':score===100?'✓':'↓'}</b></div>`;
  }).join('')+'</div>';
}
function habitList(list){
  return list.map(h=>item('pick:'+h.id,h.name,h.action,h.logs[day]||'Open')).join('');
}
function progress(){
  const list=scope==='all'?state.habits:state.habits.filter(h=>h.id===scope);
  const r=report(list,day,range);
  const filters='<div class="ranges">'+(page==='Progress'?[7,30,0]:[7,30,90,0]).map(n=>btn('range:'+n,n?(page==='Progress'?n+'-Day':n+'D'):'All-Time',n===range?'chosen':'')).join('')+'</div>';
  const base='<details><summary>'+esc(scope==='all'?'All habits':list[0]?.name)+'</summary>'+select('scope','View',[['all','All habits'],...state.habits.map(h=>[h.id,h.name])],scope)+input('date','Through',day,'date','max="'+localDay()+'" required')+'</details>';
  const counts=numbers([[r.wins,'Win days'],[r.setbacks,'Setback days'],[fmt(r.percent),'Win rate']]);
  if(page==='Progress')return progressCards(r,filters)+base+go('Weekly review');
  return filters+card((range===30?'Monthly ':range===7?'Weekly ':'')+'time reclaimed',numbers([[(r.minutes/60).toFixed(1)+'h','Time saved'],[fmt(r.percent),'Win rate']]))+
    card('Weekly win rate',bars(list))+'<h2>Replacement habit success</h2>'+
    list.map(h=>{const a=report([h],day,range);return card(esc(h.name),`<small>${esc(h.goal||h.action)}</small><progress max="100" value="${a.percent||0}"></progress>${a.wins} wins · ${fmt(a.percent)}`);}).join('')+base+card('Patterns',counts+`<p>${esc(r.trigger)} · ${esc(r.hardest)} · ${esc(r.hardestTime)}</p>Most successful action · ${esc(r.best)}`)+
    card('Activity',numbers([[r.minutes,'Minutes'],[r.workouts,'Workouts'],[r.study,'Study sessions']]));
}
function editor(h){
  const current=editing?h:null;
  return `<form id="editor">${select('kind','Direction',[['break','Remove habit'],['build','Add habit']],current?.kind||draftKind)}
    ${input('name','Habit',current?.name,'text','required placeholder="Scrolling, reading, gym…"')}
    ${input('goal','My goal',current?.goal,'text','placeholder="What would make a good day?"')}
    ${input('trigger','Usual trigger',current?.trigger,'text','placeholder="Boredom, stress, after dinner…"')}
    <div id="ideas"></div>${btn('more','Other ideas')}${btn('custom','Use my own')}
    ${input('action','My next action',current?.action,'text','required')}
    ${input('schedule','When I’ll do it',current?.schedule)}
    <button class="wide">Save habit</button></form>`;
}
function ideas(){
  const draft={name:$('name').value,trigger:$('trigger').value,kind:$('kind').value,goal:$('goal').value};
  const options=Coach.suggestions(draft,offset);
  $('ideas').innerHTML=options.map((s,i)=>item('choose:'+i,s.action,s.why+' '+s.schedule,'Use')).join('');
  return options;
}
function nightly(r){
  const w=report(state.habits,day,7);
  const advice=Coach.review(state.habits,w);
  if(page==='Weekly review'){
    const history=state.history.filter(e=>pastDays(day).slice(-7).includes(e.day));
    return '<h1>'+esc(dateLabel(day))+'</h1>'+'<section class="card">'+week(state.habits)+w.wins+' of 7 winning days · '+w.setbacks+' setbacks · '+(7-w.total)+' unlogged</section>'+
      card('Replacement actions that worked',`${[...new Set(state.habits.filter(h=>pastDays(day).slice(-7).some(d=>h.logs[d]==='win')).map(h=>h.action))].slice(0,4).map(a=>'<span class="pill">'+esc(a)+'</span>').join('')||'Log a win to see your actions.'}<small>${history.filter(e=>e.type==='sent').length} reminders sent · ${history.filter(e=>e.type==='opened').length} opened</small>`)+
      card('Next week',advice.map((s,i)=>'<aside>'+(i+1)+'. '+esc(s)+'</aside>').join(''))+btn('go:Today','Done','wide docked');
  }
  return '<h1>'+(r.score??'—')+'/100</h1><small>Day '+r.dayNumber+' consistency score</small>'+card('Day 1 vs today',numbers([[fmt(r.baseline),'Day 1'],[fmt(r.score),'Today']]))+card('Nightly summary',
    `<p>${HabitModel.recap(state.habits,day)}</p><p>${esc(Learning.summary(state.habits,day))}</p><small>On-device coaching</small><aside>${esc(Learning.observation(active(),day))}</aside>`)+
    card('Current streak',r.streak+' days<p>Check-in · '+esc(active()?.logs[day]||'Pending')+'</p><small>Total XP · '+r.xp+'</small>')+'<h2>Habits tonight</h2>'+stack(state.habits)+go('Progress')+go('Weekly review');
}
function restoreJournal(original,raw){
  try{
    if(blocked||JSON.stringify(state)!==original)return false;
    const parsed=JSON.parse(raw);
    const next=normalizeState(parsed);
    if(!next||!Array.isArray(parsed.history)||!asObject(parsed.reminders))return false;
    if(parsed.habits.some(h=>!asObject(h)||!asObject(h.logs)||!asObject(h.notes)||Object.values(h.logs).some(v=>!['win','setback'].includes(v))))return false;
    next.reminders.enabled=false;
    localStorage.setItem(key,JSON.stringify(next));
    Device.plan('{"enabled":false}');
    return true;
  }catch{return false;}
}
function settings(){
  return `<form id="prefs">${toggle('quiet','Quiet hours')}
  <small>${esc(prefs.start)} – ${esc(prefs.end)}</small>
  <details><summary>Quiet window</summary>${input('start','Quiet from',prefs.start,'time','required')}${input('end','Quiet until',prefs.end,'time','required')}</details>
  ${select('category','Notification mix',[['balanced','Mixed'],['positive','Supportive']],prefs.category)}
  ${toggle('adaptive','Adaptive accountability')}<small>Ease up after a setback.</small>
  ${toggle('memory','Behavioral memory')}<small>Use previous triggers and outcomes to personalize reminders.</small>
  <h2>Motivational tone</h2>
  ${['direct','gentle','stoic'].map((t,i)=>'<label class="tone"><input type="radio" name="tone" value="'+t+'" '+(prefs.tone===t?'checked':'')+'>'+['Direct & Grounded','Empathetic & Steady','Scientific & Fact-based'][i]+'</label>').join('')}
  <aside>Safety note<small>Coaching uses local check-ins. Predictions are estimates. Seek professional support for addiction care.</small></aside>
  ${toggle('enabled','Android reminders')}
  <small>Poll for ${esc(active()?.name||'your active habit')}. Reports follow 30 minutes later. Quiet hours silence all alerts.</small>
  ${select('interval','Practice interval',[[30,'30 minutes'],[60,'Hourly'],[120,'Two hours'],[180,'Three hours']],prefs.interval)}
  ${input('poll','Evening check-in',prefs.poll,'time','required')}
  ${select('theme','Appearance',[['dark','Dark'],['light','Light'],['auto','System']],state.theme)}
  <button class="wide">Save settings</button></form>`+
  (window.Device&&!Device.allowed()?btn('permission','Allow notifications'):'')+
  (window.Device?.cloudReady?.()?card('Encrypted sync','<small>Optional encrypted snapshots in Firebase. Your coaching runs on this device.</small>'+btn('register','Create account')+btn('upload','Upload')+btn('restore','Restore')+btn('resetPassword','Reset password')+btn('removeCloud','Delete cloud account')+'<small>Local erasure leaves the cloud copy intact.</small>'):'')+
  card('Your data',`<p>${state.history.length} notification events on this device</p>`+btn('forget','Clear reminder history')+btn('erase','Erase my journal'));
}
function render(){
  if(blocked){main.innerHTML='<section class="card"><h2>Journal unavailable</h2><p>Unable to read your existing journal. Storage has been left untouched.</p>'+btn('resetBlocked','Reset local journal','wide')+'</section>';return;}
  document.documentElement.dataset.theme=state.theme==='auto'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):state.theme;
  const h=active(),r=report();
  document.body.dataset.screen=page;
  const title=header();
  let body='';
  switch(page){
    case 'Today':body=home(h,r);break;
    case 'Progress':case 'Analytics':body=progress();break;
    case 'Habits':body=matrix();break;
    case 'New habit':body=editor(h);break;
    case 'Replacement':
      if(!h){body=go('New habit');break;}
      body=replacement(h);break;
    case 'Settings':body=settings();break;
    default:body=nightly(r);
  }
  main.innerHTML='<div class="top">'+title+'</div>'+body;
  navigation();
  if($('plot'))Insights.graph($('plot'),report(scope==='all'?state.habits:state.habits.filter(x=>x.id===scope),day,range));
  if($('ideas'))ideas();
}
const scrollPositions={};
function openPage(name){
  const from=page;
  scrollPositions[from]=window.scrollY||0;
  if(name!==from&&['Progress','Analytics'].includes(name))range=name==='Progress'?7:30;
  page=name;offset=0;optionIndex=0;
  if(name==='Today'&&from!=='Nightly report')day=localDay();
  render();
  const switching=tabs.includes(name)&&tabs.includes(from);
  window.scrollTo(0,switching&&from!==name?scrollPositions[name]||0:0);
  if(from===name||!main.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const direction=tabs.indexOf(name)>tabs.indexOf(from)?1:-1;
  const start=switching?'translateX('+direction*16+'px)':name==='Replacement'?'translateY(55px)':'translateX(28px)';
  main.animate([{opacity:.55,transform:start},{opacity:1,transform:'none'}],{duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
}
document.addEventListener('input',e=>{
  if(['name','trigger','kind','goal'].includes(e.target.id))ideas();
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='active'){state.active=value;save();}
  else if(id==='scope')scope=value;
  else if(id==='date')day=value&&value<=localDay()?value:localDay();
  else return;
  render();
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='prefs'){
    for(const k of ['start','end','poll','category'])prefs[k]=$(k).value;
    prefs.tone=e.target.querySelector('input[name=tone]:checked')?.value||'gentle';
    for(const k of ['enabled','adaptive','memory','quiet'])prefs[k]=$(k).checked;
    prefs.interval=Number($('interval').value);
    state.theme=$('theme').value;
    if(save())notify('Settings saved');
    render();return;
  }
  const h=editing?active():{id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),logs:{},notes:{}};
  if(!$('name').value.trim()||!$('action').value.trim())return notify('Enter a habit and action.');
  for(const k of ['kind','name','goal','action','schedule','trigger'])h[k]=$(k).value.trim();
  if(!editing)state.habits.push(h);
  editing=false;state.active=h.id;save();openPage('Today');
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(!b)return;
  const [act,value]=b.dataset.act.split(':');
  const h=active();
  switch(act){
    case 'register':case 'resetPassword':case 'removeCloud':case 'upload':case 'restore':return Device.sync(JSON.stringify(state),act);
    case 'new':draftKind=value;editing=false;return openPage('New habit');
    case 'go':draftKind='break';editing=false;return openPage(value);
    case 'pick':state.active=value;save();return openPage(page==='Habits'?'Replacement':'Today');
    case 'range':range=Number(value);break;
    case 'edit':editing=true;return openPage('New habit');
    case 'custom':$('action').value='';$('schedule').value='';$('action').focus();return;
    case 'option':optionIndex=Number(value);break;
    case 'more':optionIndex=0;offset++;if($('ideas'))return ideas();break;
    case 'choose':case 'replace':{
      const choice=(act==='choose'?ideas():Learning.alternatives(h,offset))[value];
      if(!choice)return;
      if(act==='choose'){$('action').value=choice.action;$('schedule').value=choice.schedule;return;}
      h.action=choice.action;h.schedule=choice.schedule;save();return openPage('Today');
    }
    case 'log':{
      if(!h)return openPage('New habit');
      if(!$('minutes').reportValidity()||!$('date').reportValidity())return;
      const before=report().longest;
      log(h,day,value,{time:$('time').value,trigger:$('cause').value.trim(),minutes:Number($('minutes').value)});
      const r=report();
      if(save())notify(levels.includes(r.longest)&&r.longest>before?r.longest+' days in a row!':value==='win'?'Win saved · '+r.xp+' XP total':'Saved. A fresh start is still possible.');
      break;
    }
    case 'clear':if(confirm('Clear this one check-in?')){delete h.logs[day];delete h.notes[day];save();}break;
    case 'delete':
      if(!confirm('Delete this habit and its history?'))return;
      state.habits=state.habits.filter(x=>x!==h);state.history=state.history.filter(x=>x.habit!==h.id);
      state.active=state.habits[0]?.id;scope='all';save();return openPage('Habits');
    case 'permission':window.Device?.requestPermission();return;
    case 'forget':if(confirm('Clear reminder history?')){state.history=[];save();}break;
    case 'erase':
      if(!confirm('Permanently erase all habits, preferences and check-ins on this device?'))return;
      state.habits=[];state.history=[];state.active=null;Object.assign(prefs,defaultPrefs);state.theme='dark';scope='all';save();return openPage('Today');
    case 'resetBlocked':
      if(!confirm('Clear the unreadable local journal and start over?'))return;
      try{localStorage.removeItem(key);}catch{notify('Could not reset. Check device storage.');return;}
      blocked=false;state=normalizeState({habits:[],theme:'dark'});state.reminders=prefs;Object.assign(prefs,defaultPrefs);scope='all';return openPage('Today');
  }
  render();
});
render();
window.refreshEvents();
if(!blocked)plan();
setInterval(()=>{
  if(lastDay!==localDay()){if(day===lastDay)day=localDay();lastDay=localDay();if(tabs.includes(page))render();plan();}
},30000);
