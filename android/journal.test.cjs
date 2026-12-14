const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {webcrypto}=require('node:crypto');
function boot(storage,events=[]){
  const listeners={},fields={};
  const element=id=>fields[id]??={value:'',reportValidity:()=>true};
  const document={body:{dataset:{}},querySelector:element,getElementById:id=>id==='plot'?null:element(id),documentElement:{dataset:{}},addEventListener:(k,f)=>listeners[k]=f};
  const ctx=vm.createContext({document,crypto:webcrypto,localStorage:{getItem:()=>storage.value,setItem:(k,v)=>storage.value=v},setTimeout(){},clearTimeout(){},setInterval(){},scrollTo(){},Device:{events:()=>JSON.stringify(events),ack(){},plan:s=>JSON.parse(s),allowed:()=>true}});
  ctx.window=ctx;
  for(const f of ['../model.js','coach.js','stats.js','learning.js','reference.js','journal.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx);
  return {run:s=>vm.runInContext(s,ctx),element,click:act=>listeners.click({target:{closest:()=>({dataset:{act}})}}),listeners};
}
test('create, reopen, correct, import notification once, display reports',()=>{
  const db={};
  let app=boot(db);
  app.click('new:build');
  for(const [k,v] of Object.entries({name:'Read',action:'One page',kind:'build'}))app.element(k).value=v;
  app.listeners.submit({preventDefault(){},target:{id:'editor'}});
  app.click('log:win');
  app=boot(db);
  assert.equal(app.run('report().score'),100);
  app.click('log:setback');
  assert.equal(app.run('report().xp'),2);
  const event={id:'test',type:'win',habit:app.run('active().id'),day:app.run('day'),time:'20:00'};
  app=boot(db,[event]);
  app.run('refreshEvents()');
  assert.equal(app.run('report().xp'),10);
  assert.equal(app.run('state.history.length'),1);
  for(const name of ['Analytics','Nightly report','Weekly review','Settings','Habits','Replacement'])app.click('go:'+name);
});
test('model identifies a repeated late setback window and respects corrections',()=>{
  const app=boot({});
  app.run(`const h={logs:{},notes:{}};
  pastDays(day).forEach((d,i)=>{h.logs[d]=i%2?'win':'setback';h.notes[d]={time:i%2?'08:00':'20:00'};})`);
  assert.equal(app.run('Learning.forecast(h,day)'),'20:00');
  assert.equal(app.run('Object.keys(h.logs).forEach(d=>h.logs[d]="win");Learning.forecast(h,day)'),null);
});
test('local coaching uses prior evidence only and reflects corrections',()=>{
 const app=boot({});
 app.run(`const x={name:'Read',logs:{},notes:{}};
 for(const d of ['2026-01-01','2026-01-02','2026-01-03','2026-01-04']){
  x.logs[d]='win';x.notes[d]={action:'One page'};
 }`);
 assert.match(app.run("Learning.summary([x],'2026-01-03')"),/3 wins in 3/);
 assert.equal(app.run("x.logs['2026-01-01']='setback';x.logs['2026-01-02']='setback';Learning.summary([x],'2026-01-03')"),'');
});
test('restore rejects stale and invalid snapshots, disables reminders',()=>{
 const db={},app=boot(db);
 app.run('const original=JSON.stringify(state)');
 assert.equal(app.run("restoreJournal(original,'{}')"),false);
 assert.equal(app.run("restoreJournal('stale',original)"),false);
 assert.equal(app.run("restoreJournal(original,JSON.stringify({...state,reminders:{enabled:true}}))"),true);
 assert.equal(JSON.parse(db.value).reminders.enabled,false);
});
test('quiet hours, coaching memory, reminder permission and tone persist',()=>{
 const db={};const app=boot(db);
 app.click('go:Settings');
 for(const k of ['enabled','adaptive','memory','quiet'])app.element(k).checked=k==='enabled';
 for(const [k,v] of Object.entries({theme:'dark',start:'22:00',end:'08:00',interval:'60',poll:'21:00',category:'balanced'}))app.element(k).value=v;
 app.listeners.submit({preventDefault(){},target:{id:'prefs',querySelector:()=>({value:'stoic'})}});
 const next=boot(db);
 assert.equal(next.run('prefs.tone'),'stoic');
 assert.equal(next.run('prefs.memory||prefs.quiet'),false);
 assert.equal(next.run('prefs.enabled'),true);
});
test('no cloud account or journal is transmitted automatically',()=>{
 const app=boot({});
 app.run('Device.cloudReady=()=>true;Device.sync=(s,mode)=>window.called=mode');
 app.click('go:Settings');
 assert.equal(app.run('window.called'),undefined);
 app.click('upload');
 assert.equal(app.run('window.called'),'upload');
});
