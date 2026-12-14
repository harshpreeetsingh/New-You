const test=require('node:test');
const assert=require('node:assert/strict');
const Coach=require('./coach.js');
const habit={name:'Scrolling',trigger:'Boredom',action:'Read a page',logs:{'2026-12-01':'setback'},notes:{'2026-12-01':{trigger:'Loneliness',time:'20:30'}}};
test('suggestions use recent setbacks, rotate and include schedules',()=>{
 const choices=Coach.suggestions(habit);
 assert.equal(choices.length,2);
 assert.match(choices[1].action,/friend/);
 assert.ok(choices.every(x=>x.why && x.schedule));
 assert.notDeepEqual(choices,Coach.suggestions(habit,1));
 assert.match(Coach.suggestions({name:'Alcohol'})[0].action,/clinician/);
});
test('balanced prompts rotate and adapt to cues',()=>{
 const list=Coach.campaign(habit);
 assert.equal(new Set(list).size,45);
 assert.equal(list.filter(x=>/crowd out|run long|little time|off track/.test(x)).length,16);
 assert.ok(list.some(x=>x.includes('20:30')));
 assert.ok(list.some(x=>x.includes('Loneliness')));
 assert.ok(!Coach.campaign(habit,'direct','positive').some(x=>x.includes('crowd out')));
});
test('weekly review handles an empty journal and a known risk period',()=>{
 assert.equal(Coach.review([],{}).length,2);
 assert.match(Coach.review([habit],{hardest:'Monday'}).join(' '),/Monday/);
});
