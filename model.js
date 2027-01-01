'use strict';
const HabitModel = (() => {
  function localDay(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
  }
  function pastDays(day) {
    const end = new Date(day+'T12:00:00');
    if (Number.isNaN(end.getTime())) return [];
    return Array.from({length:14}, (_,i) => {
      const date = new Date(end);
      date.setDate(date.getDate()-13+i);
      return localDay(date);
    });
  }
  function recap(habits,day) {
    const logs = (habits||[]).map(h=>h?.logs?.[day]).filter(Boolean);
    if (!logs.length) return 'No check-ins for this date.';
    const wins = logs.filter(v=>v==='win').length, setbacks = logs.length-wins;
    const count = (habits||[]).length;
    return wins+' '+(wins===1?'win':'wins')+' and '+setbacks+' '+(setbacks===1?'setback':'setbacks')+' across '+count+' active '+(count===1?'habit.':'habits.');
  }
  return {localDay,pastDays,recap};
})();
if (typeof module !== 'undefined') module.exports = HabitModel;
