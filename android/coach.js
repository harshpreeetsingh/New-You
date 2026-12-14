'use strict';

// Local planning rules. No model request, network access or profile storage.
const Coach = (() => {
  const ideas = {
    focus: ['Open one task and finish its first step', 'Gives you a clear place to begin when the task feels too big.', 'Set a five-minute timer after breakfast.'],
    plan: ['Write the next step on a card', 'Leaves a visible cue for your next session.', 'Spend one minute when you finish work today.'],
    screen: ['Park your phone away from your seat', 'Adds a pause before you reach for the screen.', 'Try it for ten minutes after dinner.'],
    book: ['Read one page of a book', 'Gives you a short break with a clear stopping point.', 'Leave a book by your bed and open it tonight.'],
    rest: ['Put on one quiet track', 'Offers a short break from what feels demanding.', 'Try one song at the next break.'],
    calm: ['Pause and name what feels difficult', 'Gives you a moment to choose how to respond.', 'Take one minute the next time tension rises.'],
    friend: ['Send a friend a voice note', 'Opens a conversation when you want company.', 'Try one short hello at lunch today.'],
    meet: ['Arrange a short check-in with someone you trust', 'Puts time for support on your calendar.', 'Pick one ten-minute slot this week.'],
    social: ['Rehearse a reply that feels comfortable', 'Gives you words to use when someone puts you on the spot.', 'Practice once before your next gathering.'],
    fresh: ['Sketch something nearby', 'Offers a change of pace without needing much equipment.', 'Give yourself three minutes at your next break.'],
    move: ['Take a short walk or movement break', 'Creates a change of scene between activities.', 'Start with two comfortable minutes after lunch.'],
    ready: ['Lay out your gear', 'Makes the first step easy to see.', 'Put it where you will see it tomorrow morning.'],
    food: ['Prepare a snack you enjoy', 'Makes a planned option convenient when you get hungry.', 'Prepare one before your usual afternoon break.'],
    menu: ['Choose a meal and list its ingredients', 'Reduces the number of decisions at mealtime.', 'Take five minutes before your next grocery trip.'],
    care: ['Plan a conversation with a qualified clinician', 'Ask for help choosing a safe plan, especially before changing heavy alcohol use.', 'Write down one question today and arrange a call.'],
    hands: ['Give your hands a small task', 'Offers another familiar movement during a craving.', 'Carry a pen and doodle for a minute at your usual break.'],
    practice: ['Review one concept from memory', 'Lets you spot what to practice next.', 'Try one example before opening your notes today.'],
    journal: ['Write down the cue and your next choice', 'Captures what was happening before the urge.', 'Write one line when the next urge appears.']
  };
  const patterns = [
    [/alcohol|drink(?:ing)? alcohol|beer|liquor|wine|vodka|whisk|booze/, ['care','meet']],
    [/smok|vap(e|ing)|nicotine|cigarette|tobacco/, ['hands','meet']],
    [/scroll|social media|screen|phone|gaming|porn|instagram|youtube/, ['screen','book']],
    [/sleep|bedtime|stay.*up late/, ['rest','screen']],
    [/study|exam|learn|class|skill|coding/, ['practice','focus']],
    [/procrast|delay|work\b|focus/, ['focus','plan']],
    [/read|book/, ['book','screen']],
    [/walk|exercise|gym|running|workout|fitness|sport/, ['move','ready']],
    [/food|sugar|snack|eat|diet/, ['food','menu']],
    [/meditat|mindful|stress/, ['calm','journal']]
  ];
  const triggers = [
    [/bored|idle/, ['fresh','book']],
    [/stress|anx|anger|overwhelm/, ['calm','rest']],
    [/lonel|isolat/, ['friend','meet']],
    [/escape|avoid/, ['rest','focus']],
    [/pressure|social|peer/, ['social','friend']],
    [/tired|fatigue/, ['rest','plan']]
  ];
  const match = (rules,text) => rules.find(([re]) => re.test(String(text).toLowerCase()))?.[1] || [];
  const clean = value => String(value || '').trim().replace(/\s+/g,' ').slice(0,70);

  function context(habit) {
    const dates = Object.keys(habit.logs || {}).sort().reverse();
    const setback = dates.find(day => habit.logs[day] === 'setback' && habit.notes?.[day]?.trigger);
    const note = habit.notes?.[setback];
    return {trigger:clean(note?.trigger || habit.trigger), last:habit.logs?.[dates[0]], time:clean(note?.time)};
  }

  function suggestions(habit,offset=0) {
    const base = match(patterns,habit.name);
    const cues = match(triggers,context(habit).trigger);
    const pool = [...new Set([base[0], ...cues, base[1], 'journal','move','plan','rest','friend'].filter(Boolean))];
    const start = Math.max(0,Math.floor(Number(offset)||0)) % pool.length;
    return [start,(start+1)%pool.length].map(index => {
      const [action,why,schedule] = ideas[pool[index]];
      return {action,why,schedule};
    });
  }

  function campaign(habit,tone='gentle',category='balanced') {
    const {trigger,last,time} = context(habit);
    const action = clean(habit.action) || suggestions(habit)[0].action;
    const direct = tone === 'direct';
    const goal = clean(habit.goal || habit.name);
    const prompt = tone==='stoic'?'Record the cue, action and outcome.':direct ? 'Take the first step.' : 'What feels doable right now?';
    const cues = [
      last === 'setback' ? 'A fresh start is available.' : last === 'win' ? 'Carry your last win forward.' : 'Start small today.',
      trigger ? 'Watch for your cue · '+trigger+'.' : 'Notice what came just before this moment.',
      goal ? 'Your intention · '+goal+'.' : 'Take a moment for your plan.',
      time ? 'Plan ahead for '+time+'.' : 'Choose where to practice next.',
      'Make the next step easier to see.',
      'Pick a stopping point before you begin.',
      'Take a minute to clear a distraction.',
      'Choose a time for your next check-in.'
    ];
    const support = [prompt,'A brief try counts.','What helped last time?','Set up a cue for tomorrow.','Give yourself room to adjust.','Notice one thing that went well.'];
    const tradeoffs = ['Waiting can crowd out your plan.','An open-ended break can run long.','A busy hour can leave little time for practice.','A familiar cue can pull you off track.'];
    const messages = [];
    for(let i=0;i<48;i++){
      const cue = cues[i%8];
      const ending = category !== 'positive' && i%3===2 ? tradeoffs[Math.floor(i/12)] : support[Math.floor(i/8)];
      messages.push(`${direct ? "Act now. " : tone==="stoic"?"Observe the pattern. ":""}${cue} ${i%2===0 ? action+'. ' : ''}${ending}`);
    }
    // Revisit three earlier prompts in a 48-message cycle.
    for(const index of [16,31,45]) messages[index]=messages[index-15];
    return messages;
  }

  function review(habits,report={}) {
    if(!habits.length) return ['Choose one small habit to practice this week.','Set a check-in time that fits your day.'];
    const trigger=clean(report.trigger);
    const target=habits.find(h=>trigger && context(h).trigger===trigger) || habits.find(h=>context(h).last==='setback') || habits[0];
    const choice=suggestions({...target,trigger:trigger || target.trigger})[0];
    const first=report.hardest && report.hardest!=='—' ? 'Before '+clean(report.hardest)+', prepare for '+clean(target.name)+'.' : 'Plan your first step for '+clean(target.name)+'.';
    const second=report.best && report.best!=='—' ? 'Repeat a successful action twice this week · '+clean(report.best)+'.' : 'After three check-ins, review which cue helped and adjust your reminder.';
    return [first+' '+choice.action+'. '+choice.schedule,second];
  }
  return {suggestions,campaign,review};
})();
if(typeof module!=='undefined') module.exports=Coach;
