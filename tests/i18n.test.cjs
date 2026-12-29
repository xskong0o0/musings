const assert = require('node:assert/strict');
const I = require('../scripts/i18n.js');
const storage = new Map(), attrs = {};
let cnOn = false;
const button = {setAttribute(k,v){attrs[k]=v}};
const option = {dataset:{en:'Random',cn:'随机'}, textContent:'Random', value:'random'};
const search = {dataset:{enPlaceholder:'Search musings…',cnPlaceholder:'搜索笔记'},placeholder:''};
const doc = {
  body:{classList:{toggle(name,value){assert.equal(name,'cn-on');cnOn=value;}}},
  getElementById:()=>button,
  querySelectorAll:selector=>selector.startsWith('option')?[option]:[search]
};
const config={doc,key:'language',storage:()=>({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)})};
let lang = I.create(config);
assert.equal(lang.enabled(),false);
assert.equal(cnOn,false);
assert.equal(attrs['aria-pressed'],'false');
assert.equal(option.textContent,'Random');
assert.equal(search.placeholder,'Search musings…');
button.onclick();
assert.equal(cnOn,true);
assert.equal(attrs['aria-pressed'],'true');
assert.equal(option.textContent,'Random · 随机');
assert.equal(option.value,'random');
assert.equal(search.placeholder,'Search musings… · 搜索笔记');
assert.equal(storage.get('language'),'true');
assert.equal(lang.prompt('New musing'),'New musing\n\n新建笔记');
const el={dataset:{},textContent:''};
assert.equal(I.setText(el,'Revisit').textContent,'Revisit');
assert.equal(el.dataset.cn,'回看');
I.setText(el,'');
assert.equal(el.dataset.cn,undefined);
lang=I.create(config);
assert.equal(lang.enabled(),true);
button.onclick();
assert.equal(cnOn,false);
assert.equal(option.textContent,'Random');
assert.equal(option.value,'random');
assert.equal(storage.get('language'),'false');
assert.equal(lang.prompt('New musing'),'New musing');
console.log('English default, CN toggle, persistence, placeholders, and translated labels passed.');
