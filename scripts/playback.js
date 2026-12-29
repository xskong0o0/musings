/*
 * Playback controller: no cloud writes, no external TTS service.
 * A shuffle cycle avoids repeating a note before the cycle is exhausted.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MusingsPlayback=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const DEFAULTS={order:'random',interval:15,sound:false,rate:1,language:'auto'};
  function preferences(input={}){
    input=input&&typeof input==='object'?input:{};
    return {
      order:['random','recent','oldest'].includes(input.order)?input.order:DEFAULTS.order,
      interval:[5,10,15,20,30,60].includes(Number(input.interval))?Number(input.interval):DEFAULTS.interval,
      sound:input.sound===true,
      rate:[.8,1,1.2,1.5].includes(Number(input.rate))?Number(input.rate):DEFAULTS.rate,
      language:['auto','en','zh'].includes(input.language)?input.language:DEFAULTS.language
    };
  }
  function queueFor(notes,order,lastId=null,random=Math.random){
    const ordered=[...notes].sort((a,b)=>a.date.localeCompare(b.date)||a.seq-b.seq);
    let list=ordered.map(n=>n.id);
    if(order==='recent')list.reverse();
    if(order==='random'){
      for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
      if(list.length>1&&list[0]===lastId)[list[0],list[1]]=[list[1],list[0]];
    }
    return list;
  }
  function languageFor(text,setting){
    if(setting!=='auto')return setting;
    const han=(text.match(/[\u3400-\u9fff]/g)||[]).length;
    const latin=(text.match(/[A-Za-z]/g)||[]).length;
    return han>latin/2?'zh':'en';
  }
  function chooseLocalVoice(voices,lang){
    const choices=voices.filter(v=>v.localService===true&&String(v.lang).toLowerCase().startsWith(lang));
    return choices.find(v=>v.default)||choices[0]||null;
  }
  function createPlayer({getNotes,onShow,onState,onNotice=()=>{},onSave=()=>{},initial={},host=globalThis}){
    let prefs=preferences(initial),current=null,remaining=[],active=false,playing=false,suspended=false,timer=null,epoch=0;
    const synthesis=host.speechSynthesis;
    const snapshot=()=>({prefs:{...prefs},current,active,playing,suspended});
    const signal=()=>onState(snapshot());
    function clear(){
      epoch++;
      if(timer!==null){host.clearTimeout(timer);timer=null}
      if(synthesis){try{synthesis.cancel()}catch{}}
    }
    function schedule(ms,token){
      if(!active||!playing||suspended||token!==epoch)return;
      if(timer!==null)host.clearTimeout(timer);
      timer=host.setTimeout(()=>{if(token===epoch)next()},Math.max(0,ms));
    }
    function startCurrent(){
      clear();
      if(!active||!playing||suspended||!current)return;
      const note=getNotes().find(n=>n.id===current);
      if(!note){next();return}
      const token=epoch,start=Date.now(),duration=prefs.interval*1000;
      if(!prefs.sound){schedule(duration,token);return}
      const lang=languageFor(note.body,prefs.language);
      let voice=null;
      try{voice=chooseLocalVoice(synthesis?.getVoices()||[],lang)}catch{}
      if(!voice||!host.SpeechSynthesisUtterance){
        onNotice('No on-device '+(lang==='zh'?'Chinese':'English')+' voice is available. Playing silently.');
        schedule(duration,token);return;
      }
      try{
        const utterance=new host.SpeechSynthesisUtterance(note.body);
        utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=prefs.rate;
        utterance.onend=()=>{if(token===epoch)schedule(Math.max(800,duration-(Date.now()-start)),token)};
        utterance.onerror=()=>{if(token===epoch){onNotice('Reading unavailable. Playing silently.');schedule(duration,token)}};
        synthesis.speak(utterance);
      }catch{onNotice('Reading unavailable. Playing silently.');schedule(duration,token)}
    }
    function next(){
      clear();
      const notes=getNotes();
      if(!active)return;
      if(!notes.length){stop();onNotice('No musings to play.');return}
      const ids=new Set(notes.map(n=>n.id));remaining=remaining.filter(id=>ids.has(id));
      if(!remaining.length)remaining=queueFor(notes,prefs.order,current);
      current=remaining.shift();
      const note=notes.find(n=>n.id===current);
      if(!note){stop();return}
      onNotice('');onShow(note);signal();
      startCurrent();
    }
    function start(){
      if(!getNotes().length)return false;
      active=true;playing=true;suspended=false;current=null;remaining=[];
      next();return true;
    }
    function stop(){
      active=false;playing=false;suspended=false;clear();current=null;remaining=[];signal();
    }
    function toggle(){
      if(!active)return;
      playing=!playing;clear();signal();if(playing)startCurrent();
    }
    function suspend(value){
      if(!active||suspended===Boolean(value))return;
      suspended=Boolean(value);clear();signal();if(!suspended&&playing)startCurrent();
    }
    function configure(patch){
      const oldOrder=prefs.order;
      prefs=preferences({...prefs,...patch});
      if(oldOrder!==prefs.order)remaining=[];
      onSave({...prefs});signal();
      if(active&&!suspended&&playing)startCurrent();
    }
    function refresh(){
      if(!active)return;
      const note=getNotes().find(n=>n.id===current);
      if(!note){next();return}
      onShow(note);
    }
    return {start,stop,next,toggle,suspend,configure,refresh,state:snapshot};
  }
  return {createPlayer,preferences,queueFor,languageFor,chooseLocalVoice};
});
