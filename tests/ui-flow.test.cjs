/* Simulate DOM and local storage to verify interaction and counter semantics.
 * This is not a substitute for browser rendering or actual speech testing.
 */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),elements=new Map(),storage=new Map(),timers=new Map();
let timerId=0;
const element=(tag='div')=>({
 tagName:tag.toUpperCase(),value:'',textContent:'',hidden:false,open:false,children:[],dataset:{},style:{},events:{},parentElement:{scrollTop:0},offsetWidth:100,
 classList:{toggle(){}},addEventListener(name,fn){(this.events[name]??=[]).push(fn)},setAttribute(){},
 append(...items){for(const x of items){x.parentElement=this;this.children.push(x)}},replaceChildren(...items){this.children=[];this.append(...items)},
 showModal(){this.open=true},close(){this.open=false},focus(){},contains(x){return x===this||this.children.some(c=>c.contains?.(x))},
 getBoundingClientRect(){return {left:0,right:100,top:0,bottom:100}}
});
const $=id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)};
const document={getElementById:$,createElement:element,createDocumentFragment:()=>element('fragment'),addEventListener(){},activeElement:{tagName:'BODY'},fullscreenElement:null};
const sandbox={document,navigator:{onLine:true},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{protocol:'file:'},console,addEventListener(){},scrollTo(){},confirm(){return true},MUSINGS_FIREBASE_CONFIG:null,setTimeout(fn){const id=++timerId;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)}};
sandbox.window=sandbox;
const context=vm.createContext(sandbox),run=f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context,{filename:f});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const click=id=>$(id).onclick?.();
const emit=(el,event)=>el.events[event]?.forEach(fn=>fn({preventDefault(){},target:el}));
(async()=>{
 run('scripts/core.js');run('data/local.js');run('scripts/playback.js');run('scripts/i18n.js');
 const C=sandbox.MusingsCore;
 const note=C.newNote({id:'a',date:'2026-12-29',seq:1,body:'The first thought',now:'2026-12-29T12:00:00Z'});
 const another=C.newNote({id:'b',date:'2026-12-29',seq:2,body:'The second thought',now:'2026-12-29T12:01:00Z'});
 storage.set('musings.v1.notebook',JSON.stringify({notes:[note,another],days:{'2026-12-29':2}}));
 run('scripts/app.js');
 click('cn-toggle');assert.equal(storage.get('musings.v1.cn'),'true');
 const rows=$('notes').children[0].children;
 assert.equal(rows.length,2);
 emit(rows[0],'click');
 assert($('detail').open);
 assert.equal($('detail-body').textContent,'The second thought');
 click('cn-toggle');assert.equal(storage.get('musings.v1.cn'),'false');
 assert.equal($('detail-body').textContent,'The second thought');
 assert.equal($('total-revisit').textContent,0,'opening a card is not a recorded revisit');
 click('detail-revisit');await flush();assert.equal($('detail-revisit-count').textContent,'1');
 click('detail-apply');await flush();assert.equal($('detail-apply-count').textContent,'1');
 click('detail-menu-btn');assert(!$('detail-menu').hidden);
 click('detail-edit');assert($('editor').open&&!$('detail').open);
 $('body').value='The edited thought';emit($('editor-form'),'submit');await flush();
 assert($('detail').open);assert.equal($('detail-body').textContent,'The edited thought');
 assert.equal($('detail-apply-count').textContent,'1');
 click('detail-menu-btn');click('detail-delete');assert(!$('detail-confirm').hidden);
 click('detail-cancel-delete');assert($('detail-confirm').hidden);
 click('detail-menu-btn');click('detail-delete');click('detail-confirm-delete');await flush();
 assert(!$('detail').open);assert.equal($('total-notes').textContent,1);
 const revisitBefore=$('total-revisit').textContent;
 click('play-btn');assert($('player').open);assert.equal($('player-body').textContent,'The first thought');assert(timers.size);
 click('player-menu-btn');assert(!$('player-menu').hidden);assert.equal(timers.size,0);
 click('player-next');assert($('player-menu').hidden);assert.equal($('total-revisit').textContent,revisitBefore);
 click('player-close');assert(!$('player').open);assert.equal(timers.size,0);
 console.log('Card, edit/delete, manual counters, and playback UI tests passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
