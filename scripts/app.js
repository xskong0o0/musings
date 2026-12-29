(function(){
'use strict';
const C=window.MusingsCore,$=id=>document.getElementById(id);
const NS='musings.v1';
const STORE=NS+'.notebook';
const now=()=>new Date().toISOString();
const uuid=()=>globalThis.crypto?.randomUUID?.()||('n'+Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));
let notes=[],cloud=null,user=null,mode='notes',focusId=null,reviewSeen=[],editor=null,busy=false,actionBusy=false,cache=false,cloudReady=false,authorized=false,connectError='';
const config=window.MUSINGS_FIREBASE_CONFIG;
const localName=()=>config?'Private notebook':'Local notebook';
const canUseNotebook=()=>!config||Boolean(user&&authorized);
function storageRead(key,fallback){const s=localStorage.getItem(key);return s===null?fallback:JSON.parse(s)}
// Local notebook persistence lives in data/local.js; this file coordinates UI and services.
const local = window.MusingsLocal.createStore({
  core: C,
  key: STORE,
  storage: () => localStorage,
  locks: navigator.locks,
  onChange: data => { notes = data.notes; render(); }
});

const create=input=>user?cloud.create(user.uid,input):local.create(input);
const edit=(id,body,rev)=>user?cloud.edit(user.uid,id,body,rev,now()):local.change(id,n=>C.editNote(n,body,rev,now()));
const mark=(id,kind)=>user?cloud.mark(user.uid,id,kind,now()):local.change(id,n=>C.mark(n,kind,now()));
const remove=(id,rev)=>user?cloud.remove(user.uid,id,rev):local.change(id,n=>{if(n.revision!==rev)throw Error('This musing has changed. Reopen it before deleting.');return null});
// Status and account feedback
function message(text,error=false){$('message').textContent=text;$('message').hidden=!text;$('message').classList.toggle('error',error)}
function editorError(text){$('editor-error').textContent=text;$('editor-error').hidden=!text}
function authError(text){$('auth-error').textContent=text;$('auth-error').hidden=!text}
function status(){ $('sync-status').textContent=user&&authorized?(cache||!navigator.onLine?'Offline · drafts local':cloudReady?'Synced':'Connecting…'):localName(); }
function settingsError(text){$('settings-error').textContent=text;$('settings-error').hidden=!text}
function updateAccount(){
 $('account-status').textContent=user?'Signed in as '+user.email:'This notebook is stored on this device.';
 $('login-status').textContent=connectError
   ? (user?'Unable to access this notebook. Check your account and database permissions.':'Connection unavailable. Retry to sign in.')
   : user?'Verifying notebook access…':cloud?'Sign in to your Musings account.':'Connecting securely…';
 $('auth-box').hidden=!config||!cloud||!!user;
 $('sign-out').hidden=!user;
 $('login-sign-out').hidden=!user;
 $('sync-retry').hidden=!connectError;
}
function applyCloudResult(n){if(!user||!authorized||!n)return;const i=notes.findIndex(x=>x.id===n.id);if(i>=0)notes=notes.map(x=>x.id===n.id?n:x);else notes=[...notes,n];render()}

// Notebook rendering
function make(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e}
function button(text,fn,count){const b=make('button','',text);b.type='button';if(count!==undefined)b.append(make('span','count',String(count)));b.addEventListener('click',fn);return b}
function noteMeta(n){const p=make('div','meta');p.append(make('span','',C.dateCode(n.date)),make('span','num',C.num(n.seq)));p.title=n.date+' · '+C.num(n.seq);return p}
function actions(n,focused=false){const a=make('div','note-actions');
 a.append(button('Revisit',()=>revisit(n.id),n.revisitCount),button('Apply',()=>apply(n.id),n.applyCount),button('Copy',()=>copy(n.body)),button('Edit',()=>openEditor(n.id)),button('Delete',()=>deleteNote(n.id)));
 return a
}
function empty(text,detail,withNew=false){const e=make('div','empty');e.append(make('h2','',text),make('p','',detail));if(withNew){const b=button('Write a musing',()=>openEditor());b.className='primary';e.append(b)}return e}
function render(){
 const allowed=canUseNotebook();
 $('notebook-main').hidden=!allowed;
 $('login-view').hidden=allowed;
 $('settings-btn').hidden=!allowed;
 if(!allowed){
   $('notes').replaceChildren();$('review-content').replaceChildren();
   $('total-notes').textContent='0';$('total-revisit').textContent='0';$('total-apply').textContent='0';
   status();updateAccount();return;
 }
 updateAccount();
 const t=C.totals(notes);$('total-notes').textContent=t.notes;$('total-revisit').textContent=t.revisit;$('total-apply').textContent=t.apply;
 $('notes-tab').classList.toggle('active',mode==='notes');$('review-tab').classList.toggle('active',mode==='review');
 $('notes-tab').setAttribute('aria-pressed',mode==='notes');$('review-tab').setAttribute('aria-pressed',mode==='review');
 $('notes-view').hidden=mode!=='notes';$('review-view').hidden=mode!=='review';
 if(mode==='notes'){
  const found=C.sortNotes(C.searchNotes(notes,$('search').value),$('sort').value);const host=$('notes');host.replaceChildren();
  if(!found.length){host.append(notes.length?empty('No matching musings.','Try another word, date or number.'):empty('A blank page.','Start with a thought you want to carry forward.',true));}
  else {const fragment=document.createDocumentFragment();for(const n of found){const row=make('article','note');row.dataset.id=n.id;const content=make('div');content.append(make('div','note-body',n.body),actions(n));row.append(noteMeta(n),content);fragment.append(row)}host.append(fragment)}
 }else{
  const host=$('review-content');host.replaceChildren();const n=notes.find(x=>x.id===focusId);
  $('next-btn').disabled=!notes.length;
  if(n){const article=make('article','focus');article.append(noteMeta(n),make('div','focus-body',n.body),actions(n,true));host.append(article)}
  else{host.append(empty(notes.length?'A moment to revisit.':'No musings yet.',notes.length?'Another musing will bring back a thought you have recorded.':'Write something first, then return to it.',!notes.length))}
 }
 status();
}

// User actions and manual counters
async function tracked(fn){if(!canUseNotebook()||actionBusy||busy)return;actionBusy=true;try{message('');await fn()}catch(e){message(e.message||String(e),true)}finally{actionBusy=false}}
async function revisit(id){await tracked(async()=>{const n=notes.find(x=>x.id===id);if(!n)return;const updated=await mark(id,'revisit');mode='review';focusId=id;if(!reviewSeen.includes(id))reviewSeen.push(id);applyCloudResult(updated);render();window.scrollTo({top:0,behavior:'smooth'})})}
async function nextReview(){if(!canUseNotebook()||actionBusy||busy)return;let n=C.selectReview(notes,reviewSeen);if(!n){reviewSeen=focusId?[focusId]:[];n=C.selectReview(notes,reviewSeen)||C.selectReview(notes)}if(n)await revisit(n.id);else{mode='review';focusId=null;render()}}
async function apply(id){await tracked(async()=>{const updated=await mark(id,'apply');applyCloudResult(updated);message('Application recorded.');render()})}
async function deleteNote(id){const n=notes.find(x=>x.id===id);if(!n||!confirm('Delete '+C.dateCode(n.date)+' · '+C.num(n.seq)+'? Its number will not be reused.'))return;await tracked(async()=>{await remove(id,n.revision);if(user)notes=notes.filter(x=>x.id!==id);if(focusId===id)focusId=null;render();message('Musing deleted.')})}
async function copy(text){try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(text);else{const t=make('textarea','',text);t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();if(!ok)throw Error('Copy is unavailable in this browser.')}message('Copied.')}catch(e){message(e.message||'Unable to copy.',true)}}

// Editor and device-local drafts
function draftKey(id){return NS+'.draft.'+(user?user.uid:'local')+'.'+(id||'new')}
function saveDraft(){if(!editor)return;try{localStorage.setItem(editor.key,JSON.stringify({...editor,body:$('body').value}));$('draft-status').textContent='Draft saved on this device'}catch{$('draft-status').textContent='Draft could not be stored — keep this window open.'}}
function openEditor(id=null){
 if(!canUseNotebook()||busy||actionBusy)return;const n=id?notes.find(x=>x.id===id):null;if(id&&!n)return;
 const key=draftKey(id);let saved=null;try{saved=storageRead(key,null)}catch{}
 const current=n?{id:n.id,date:n.date,revision:n.revision,body:n.body,createdAt:n.createdAt}:{id:uuid(),date:C.dateKey(),revision:0,body:'',createdAt:now()};
 if(saved&&saved.revision!==current.revision&&id){if(confirm('An older unsaved draft exists. Restore its text over the latest version for manual reconciliation? Cancel to open the current version.'))current.body=saved.body;}
 else if(saved){Object.assign(current,saved);if(!id&&!saved.body?.trim()){current.date=C.dateKey();current.createdAt=now()}}
 editor={...current,key,isNew:!id};
 $('editor-heading').textContent=id?'Edit musing':'New musing';
 $('editor-meta').textContent=C.dateCode(editor.date)+' · '+(n?C.num(n.seq):'Number assigned on save');
 $('body').value=editor.body;
 $('draft-status').textContent='Draft saved on this device';editorError('');
 $('editor').showModal();$('body').focus();
}
function closeEditor(){if(busy)return;saveDraft();$('editor').close();editor=null}
$('body').addEventListener('input',saveDraft);
$('editor').addEventListener('cancel',e=>{e.preventDefault();closeEditor()});
$('close-editor').onclick=closeEditor;
$('editor-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!canUseNotebook()||!editor||busy)return;
 const body=$('body').value.trim();if(!body){editorError('Write a thought before saving.');return}
 busy=true;$('save-btn').disabled=true;$('save-btn').textContent='Saving…';editorError('');saveDraft();
 try{
  const n=editor.isNew?await create({id:editor.id,date:editor.date,body,now:editor.createdAt}):await edit(editor.id,body,editor.revision);
  try{localStorage.removeItem(editor.key)}catch{}
  $('editor').close();editor=null;applyCloudResult(n);mode='notes';$('search').value='';$('sort').value='recent';render();message('Saved.');window.scrollTo({top:0,behavior:'smooth'});
 }catch(e){editorError((e.message||String(e))+' Your draft remains on this device.');saveDraft();}
 finally{busy=false;$('save-btn').disabled=false;$('save-btn').textContent='Save'}
});

// Navigation and keyboard shortcuts
$('new-btn').onclick=()=>openEditor();
function showNotebook(){mode='notes';render()}
$('home').onclick=e=>{e.preventDefault();showNotebook()};$('notes-tab').onclick=showNotebook;$('back-btn').onclick=showNotebook;
$('review-tab').onclick=()=>{if(mode==='review')return;reviewSeen=[];nextReview()};$('next-btn').onclick=nextReview;
$('search').addEventListener('input',render);$('sort').addEventListener('change',render);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&$('editor').open){e.preventDefault();$('editor-form').requestSubmit()}else if(e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!$('editor').open&&!$('settings').open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();openEditor()}});
$('settings-btn').onclick=()=>{if(!canUseNotebook())return;settingsError('');updateAccount();$('settings').showModal()};$('close-settings').onclick=()=> $('settings').close();

// Export and import
function fileDownload(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=make('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('export-json').onclick=()=>fileDownload('Musings_'+C.dateCode(C.dateKey())+'.json',JSON.stringify({format:'musings-v1',exportedAt:now(),notes:C.sortNotes(notes,'oldest'),...(!user?{days:local.read().days}:{})},null,2),'application/json');
$('export-md').onclick=()=>fileDownload('Musings_'+C.dateCode(C.dateKey())+'.md','# Musings\n\n'+C.sortNotes(notes,'oldest').map(n=>'## '+C.dateCode(n.date)+' · '+C.num(n.seq)+'\n\n'+n.body+'\n\n_Revisit: '+n.revisitCount+' · Apply: '+n.applyCount+'_').join('\n\n---\n\n'),'text/markdown');
$('import-json-btn').onclick=()=> $('import-json').click();
$('import-json').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{
 const data=JSON.parse(await file.text());if(data.format!=='musings-v1'||!Array.isArray(data.notes)||!data.notes.every(C.validNote))throw Error('Invalid Musings backup.');
 if(!confirm('Import '+data.notes.length+' musings into this '+(user?'synced':'local')+' notebook? Existing IDs will be skipped.'))return;
 $('settings').close();await tracked(async()=>{let imported=0;let known=new Set(notes.map(n=>n.id));for(const n of C.sortNotes(data.notes,'oldest')){if(known.has(n.id))continue;const stored=await create({id:n.id,date:n.date,body:n.body,now:n.createdAt,imported:n});known.add(n.id);imported++;applyCloudResult(stored)}message('Imported '+imported+' musings. Existing IDs were skipped.');render()})
 }catch(err){settingsError(err.message||String(err))}};

// Authentication and real-time synchronization
async function authAction(){
 authError('');if(!cloud)return;
 const email=$('email').value.trim(),pass=$('password').value;
 if(!email||!pass){authError('Enter your email and password.');return}
 $('sign-in').disabled=true;
 try{await cloud.login(email,pass);$('password').value=''}
 catch(e){authError(e.message||String(e))}
 finally{$('sign-in').disabled=false}
}
$('auth-box').addEventListener('submit',e=>{e.preventDefault();authAction()});
async function logout(){
 if(busy||actionBusy)return;
 try{await cloud.logout()}
 catch(e){if(canUseNotebook())settingsError(e.message||String(e));else authError(e.message||String(e))}
}
$('sign-out').onclick=logout;$('login-sign-out').onclick=logout;
function onUser(u){
 // Clear previously rendered content when the authenticated account changes.
 if(editor){saveDraft();$('editor').close();$('body').value='';editor=null}
 if($('settings').open)$('settings').close();
 user=u;authorized=false;cloudReady=false;cache=false;connectError='';
 focusId=null;reviewSeen=[];mode='notes';notes=[];$('search').value='';message('');authError('');
 render();
 if(!u)return;
 cloud.watch(u.uid,(data,fromCache)=>{
   if(user?.uid!==u.uid)return;
   notes=data;cache=fromCache;cloudReady=!fromCache;
   // Do not display cached notes until Firestore confirms this account has access.
   if(!fromCache)authorized=true;
   render();
 },e=>{
   if(user?.uid!==u.uid)return;
   connectError=e.message||String(e);authorized=false;cache=true;notes=[];
   if(editor){saveDraft();$('editor').close();$('body').value='';editor=null}
   if($('settings').open)$('settings').close();
   render();
 });
}
async function connect(){
 if(!config)return;
 try{
   connectError='';
   cloud=(await import('../data/firebase.js')).connect(config,onUser,e=>{connectError=e.message||String(e);authorized=false;notes=[];render()});
   render();
 }catch(e){connectError=e.message||String(e);authorized=false;notes=[];render()}
}
$('sync-retry').onclick=()=>{if(!cloud)connect();else location.reload()};
window.addEventListener('online',status);window.addEventListener('offline',status);
window.addEventListener('storage',e=>{if(!config&&e.key===STORE){try{notes=local.read().notes;render()}catch(err){message(err.message,true)}}});
if(!config){try{notes=local.read().notes}catch(e){message(e.message,true)}}
render();connect();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
