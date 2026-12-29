(function(root,factory){const c=factory();if(typeof module==='object'&&module.exports)module.exports=c;else root.MusingsCore=c;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const DAY=/^\d{4}-\d{2}-\d{2}$/;
 function dateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
 function dateCode(date){return date.slice(2).replace(/-/g,'')}
 // Keep the original clock time in the stored ISO timestamp. New timestamps
 // include the local UTC offset, so their HHMMSS remains stable across devices.
 function localTimestamp(d=new Date()){
  const pad=n=>String(n).padStart(2,'0');
  const offset=-d.getTimezoneOffset();
  const zone=(offset<0?'-':'+')+pad(Math.floor(Math.abs(offset)/60))+':'+pad(Math.abs(offset)%60);
  return dateKey(d)+'T'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(':')+'.'+String(d.getMilliseconds()).padStart(3,'0')+zone;
 }
 function timeCode(timestamp){
  const m=String(timestamp||'').match(/^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/);
  return m&&!Number.isNaN(Date.parse(timestamp))?m.slice(1,4).join(''):'------';
 }
 function num(n){return String(n).padStart(4,'0')}
 function nextSeq(previous){if(!Number.isInteger(previous)||previous<0||previous>=9999)throw Error('This day has reached 9999 musings.');return previous+1}
 function validDate(s){if(typeof s!=='string'||!DAY.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s}
 function validNote(n){return n&&typeof n.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(n.id)&&validDate(n.date)&&Number.isInteger(n.seq)&&n.seq>=1&&n.seq<=9999&&typeof n.body==='string'&&n.body.trim()&&n.body.length<=50000&&Number.isInteger(n.revision)&&n.revision>=1&&validCount(n.revisitCount)&&validCount(n.applyCount)&&typeof n.createdAt==='string'&&typeof n.updatedAt==='string'&&(!n.lastRevisitedAt||typeof n.lastRevisitedAt==='string')&&(!n.lastAppliedAt||typeof n.lastAppliedAt==='string')}
 function validCount(n){return Number.isSafeInteger(n)&&n>=0&&n<=1000000000}
 function newNote({id,date,seq,body,now}){return{id,date,seq,body,createdAt:now,updatedAt:now,revision:1,revisitCount:0,applyCount:0,lastRevisitedAt:'',lastAppliedAt:''}}
 function sortNotes(notes,mode='recent'){return [...notes].sort((a,b)=>{if(mode==='least'&&a.revisitCount!==b.revisitCount)return a.revisitCount-b.revisitCount;if(mode==='applied'&&a.applyCount!==b.applyCount)return b.applyCount-a.applyCount;let order=b.date.localeCompare(a.date)||b.seq-a.seq;return mode==='oldest'?-order:order})}
 function selectReview(notes,excluded=[]){const candidates=notes.filter(x=>!excluded.includes(x.id));if(!candidates.length)return null;return [...candidates].sort((a,b)=>a.revisitCount-b.revisitCount||a.lastRevisitedAt.localeCompare(b.lastRevisitedAt)||a.date.localeCompare(b.date)||a.seq-b.seq)[0]}
 function searchNotes(notes,q){const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean);return notes.filter(n=>terms.every(t=>[n.body,n.date,dateCode(n.date),timeCode(n.createdAt),num(n.seq)].join(' ').toLowerCase().includes(t)))}
 function totals(notes){return notes.reduce((a,n)=>({notes:a.notes+1,revisit:a.revisit+n.revisitCount,apply:a.apply+n.applyCount}),{notes:0,revisit:0,apply:0})}
 function editNote(n,body,expected,now){if(n.revision!==expected)throw Error('This musing was edited on another device. Your draft is preserved. Close and reopen the latest version before saving.');return {...n,body,updatedAt:now,revision:n.revision+1}}
 function mark(n,kind,now){if(kind==='revisit')return {...n,revisitCount:n.revisitCount+1,lastRevisitedAt:now};if(kind==='apply')return {...n,applyCount:n.applyCount+1,lastAppliedAt:now};throw Error('Unknown action')}
 return {dateKey,dateCode,localTimestamp,timeCode,num,nextSeq,validDate,validNote,newNote,sortNotes,selectReview,searchNotes,totals,editNote,mark}
});
