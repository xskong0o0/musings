/*
 * Lightweight simulated DOM/Firestore auth test.
 * No real Firebase accounts, passwords, or network calls are used.
 */
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const elements = new Map(), storage = new Map();
const newElement = () => ({
  value: '', textContent: '', hidden: false, open: false, children: [],
  style: {}, dataset: {}, parentElement:{scrollTop:0}, classList: { toggle() {} }, events:{},
  addEventListener(name,fn){this.events[name]=fn}, setAttribute() {},
  showModal(){this.open=true}, focus(){},
  append(...items) { this.children.push(...items); },
  replaceChildren(...items) { this.children = items; },
  close() { this.open = false; }
});
const document = {
  getElementById(id) { if (!elements.has(id)) elements.set(id, newElement()); return elements.get(id); },
  createElement: newElement, createDocumentFragment: newElement, addEventListener() {}
};
let authChanged, watchCallback, watchError;
const fakeFirebase = {
  connect(config, onUser) {
    authChanged = onUser;
    return {
      watch(uid, cb, err) { watchCallback = cb; watchError = err; },
      logout() { onUser(null); return Promise.resolve(); }
    };
  }
};
const sandbox = {
  document, navigator: { onLine: true }, console, location: { protocol: 'file:' },
  localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) },
  addEventListener() {}, setTimeout:()=>1,clearTimeout(){}, __fakeFirebase: fakeFirebase
};
sandbox.window = sandbox;
const context = vm.createContext(sandbox);
const read = f => fs.readFileSync(path.join(root,f),'utf8');
const run = (f, code=read(f)) => vm.runInContext(code,context,{filename:f});
const $ = id => document.getElementById(id);
(async () => {
  run('data/config.js');
  run('scripts/core.js');
  run('data/local.js');
  run('scripts/playback.js');run('scripts/i18n.js');
  const localNote = sandbox.MusingsCore.newNote({id:'local',date:'2026-12-29',seq:1,body:'local private test',now:'now'});
  storage.set('musings.v1.notebook',JSON.stringify({notes:[localNote],days:{'2026-12-29':1}}));
  run('scripts/app.js',read('scripts/app.js').replace("await import('../data/firebase.js')","await Promise.resolve(window.__fakeFirebase)"));
  await Promise.resolve();
  await Promise.resolve();
  assert.equal($('notebook-main').hidden,true);
  assert.equal($('login-view').hidden,false);
  assert.equal($('notes').children.length,0);
  assert.equal($('total-notes').textContent,'0');
  authChanged({uid:'owner',email:'test@example.invalid'});
  const note = sandbox.MusingsCore.newNote({id:'cloud',date:'2026-12-29',seq:1,body:'cloud private test',now:'now'});
  watchCallback([note],true);
  assert.equal($('notebook-main').hidden,true,'cached snapshot must not unlock');
  watchCallback([note],false);
  assert.equal($('notebook-main').hidden,false,'server-confirmed snapshot unlocks');
  assert.equal($('total-notes').textContent,1);
  const row=$('notes').children[0].children[0];row.events.click();
  assert($('detail').open);assert.equal($('detail-body').textContent,note.body);
  $('detail-close').onclick();$('play-btn').onclick();assert($('player').open);
  authChanged(null);
  assert(!$('player').open);assert.equal($('player-body').textContent,'');assert.equal($('detail-body').textContent,'');
  assert.equal($('notebook-main').hidden,true);
  assert.equal($('notes').children.length,0);
  authChanged({uid:'other',email:'other@example.invalid'});
  watchError(new Error('Permission denied'));
  assert.equal($('notebook-main').hidden,true);
  assert.equal($('notes').children.length,0);
  console.log('Simulated sign-in, authorization, cache lock, and sign-out tests passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
