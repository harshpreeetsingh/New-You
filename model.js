'use strict';
const HabitModel = (() => {
  function localDay(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
  }
  function pastDays(day) {
    const end = new Date(day+'T12:00:00');
    return Array.from({length:14}, (_,i) => {
      const date = new Date(end);
      date.setDate(date.getDate()-13+i);
      return localDay(date);
    });
  }
  function quiet(time,start,end) {
    return start < end ? time >= start && time < end : start > end && (time >= start || time < end);
  }
  function suggestions(name) {
    if (/phone|scroll|screen|social/i.test(name)) return ['Put my phone in another room','Read one page'];
    if (/sleep|bed|late/i.test(name)) return ['Dim the lights','Write tomorrow’s first task'];
    return ['Take a short walk','Pause for three slow breaths'];
  }
  function recap(habits,day) {
    const logs = habits.map(h=>h.logs[day]).filter(Boolean);
    if (!logs.length) return 'No check-ins for this date.';
    const wins = logs.filter(v=>v==='win').length, setbacks = logs.length-wins;
    return wins+' '+(wins===1?'win':'wins')+' and '+setbacks+' '+(setbacks===1?'setback':'setbacks')+' across '+habits.length+' active '+(habits.length===1?'habit.':'habits.');
  }
  return {localDay,pastDays,quiet,suggestions,recap};
})();
if (typeof module !== 'undefined') module.exports = HabitModel;
