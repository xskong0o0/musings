const assert=require('node:assert/strict');
const P=require('../scripts/playback.js');
const notes=[{id:'a',date:'2026-12-29',seq:1,body:'First note'},
 {id:'b',date:'2026-12-29',seq:2,body:'Second note'},{id:'c',date:'2026-12-30',seq:1,body:'Third note'}];
assert.deepEqual(P.queueFor(notes,'oldest'),['a','b','c']);
assert.deepEqual(P.queueFor(notes,'recent'),['c','b','a']);
const shuffled=P.queueFor(notes,'random','a',()=>.99);
assert.equal(new Set(shuffled).size,3);
assert.notEqual(shuffled[0],'a');
assert.equal(P.languageFor('读书与思考','auto'),'zh');
assert.equal(P.languageFor('Think deeply','auto'),'en');
assert.equal(P.chooseLocalVoice([{lang:'en-US',localService:false}], 'en'),null);
let timer,spoken,notice='',shown=[],cancelled=0;
const voice={localService:true,lang:'en-US',default:true};
const host={
 setTimeout(fn){timer=fn;return 1},clearTimeout(){timer=null},
 speechSynthesis:{cancel(){spoken=null;cancelled++},getVoices(){return[voice]},speak(u){spoken=u}},
 SpeechSynthesisUtterance:class{constructor(body){this.text=body}}
};
const player=P.createPlayer({getNotes:()=>notes,onShow:n=>shown.push(n.id),onState(){},onNotice:t=>notice=t,
 initial:{order:'random',interval:5},host});
assert(player.start());assert(timer);assert.equal(shown.length,1);
for(let i=0;i<2;i++){const tick=timer;tick()}
assert.equal(new Set(shown).size,3,'no repeats in first shuffle cycle');
player.suspend(true);assert.equal(timer,null);
player.suspend(false);assert(timer);
player.configure({sound:true,rate:1.2});assert(spoken);assert.equal(spoken.voice,voice);assert.equal(spoken.rate,1.2);
assert.equal(timer,null,'do not cut reading at nominal dwell time');
spoken.onend();assert(timer);
player.toggle();assert.equal(timer,null);assert.equal(player.state().playing,false);
player.toggle();assert(spoken);
player.stop();assert.equal(timer,null);assert.equal(spoken,null);assert(!player.state().active);assert(cancelled>0);
console.log('Playback, shuffle, pause, on-device voice selection and timing tests passed.');
