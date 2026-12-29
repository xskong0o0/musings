(function(){
'use strict';
const C=window.MusingsCore,$=id=>document.getElementById(id);
const NS='musings.v1';
const I=window.MusingsI18n;
const language=I.create({doc:document,storage:()=>localStorage,key:NS+'.cn'});
const ui=(target,text,cn)=>I.setText(typeof target==='string'?$(target):target,text,cn);
const STORE=NS+'.notebook';
const now=()=>new Date().toISOString();
const uuid=()=>globalThis.crypto?.randomUUID?.()||('n'+Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));
let notes=[],cloud=null,user=null,detailId=null,reviewSession=false,reviewSeen=[],editor=null,returnDetail=null,busy=false,actionBusy=false,cache=false,cloudReady=false,authorized=false,connectError='';
let player=null,ownedFullscreen=false,playerNoteId=null;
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
function message(text,error=false){
 const target=$('player').open?$('player-notice'):$('detail').open?$('detail-message'):$('message');
 if(!text){for(const id of ['message','detail-message','player-notice']){ui(id,'');$(id).hidden=true}}
 else{ui(target,text);target.hidden=false;target.classList.toggle('error',error)}
}
function editorError(text){ui('editor-error',text);$('editor-error').hidden=!text}
function authError(text){ui('auth-error',text);$('auth-error').hidden=!text}
function status(){ui('sync-status',user&&authorized?(cache||!navigator.onLine?'Offline · drafts local':cloudReady?'Synced':'Connecting…'):localName());}
function settingsError(text){ui('settings-error',text);$('settings-error').hidden=!text}
function updateAccount(){
 ui('account-status',user?'Signed in as '+user.email:'This notebook is stored on this device.');
 ui('login-status',connectError
   ? (user?'Unable to access this notebook. Check your account and database permissions.':'Connection unavailable. Retry to sign in.')
   : user?'Verifying notebook access…':cloud?'Sign in to your Musings account.':'Connecting securely…');
 $('auth-box').hidden=!config||!cloud||!!user;
 $('sign-out').hidden=!user;
 $('login-sign-out').hidden=!user;
 $('sync-retry').hidden=!connectError;
}
function applyCloudResult(n){if(!user||!authorized||!n)return;const i=notes.findIndex(x=>x.id===n.id);if(i>=0)notes=notes.map(x=>x.id===n.id?n:x);else notes=[...notes,n];render()}

// Notebook rendering
function make(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e}
function button(text,fn){const b=make('button','',text);I.mark(b,I.translation(text));b.type='button';b.addEventListener('click',fn);return b}
function noteMeta(n){
 const p=make('span','meta');
 const time=make('span','time',C.timeCode(n.createdAt));
 time.title='Created at '+n.createdAt;
 p.append(make('span','',C.dateCode(n.date)),time,make('span','num',C.num(n.seq)));
 p.title=n.date+' · '+C.timeCode(n.createdAt)+' · '+C.num(n.seq);
 return p;
}
function countLabel(label,value){
 const span=make('span','',label);I.mark(span,I.translation(label));
 span.append(make('strong','',String(value)));
 return span;
}
function noteRow(n){
 const row=make('button','note');
 row.type='button';row.dataset.id=n.id;
 row.setAttribute('aria-label','Open musing '+C.dateCode(n.date)+' '+C.num(n.seq));
 const content=make('span','note-content');
 const counts=make('span','note-counts');
 counts.append(countLabel('Revisit',n.revisitCount),countLabel('Apply',n.applyCount));
 content.append(make('span','note-body',n.body),counts);
 row.append(noteMeta(n),content);
 row.addEventListener('click',()=>openDetail(n.id));
 return row;
}
function empty(text,detail,withNew=false){
 const e=make('div','empty');
 e.append(ui(make('h2'),text));if(detail)e.append(ui(make('p'),detail));
 if(withNew){const b=button('New musing',()=>openEditor());b.className='primary';e.append(b)}
 return e;
}
function render(){
 const allowed=canUseNotebook();
 $('notebook-main').hidden=!allowed;
 $('login-view').hidden=allowed;
 $('settings-btn').hidden=!allowed;
 if(!allowed){
   closeDetail();closePlayer();
   $('notes').replaceChildren();
   $('total-notes').textContent='0';$('total-revisit').textContent='0';$('total-apply').textContent='0';
   status();updateAccount();return;
 }
 updateAccount();
 const totals=C.totals(notes);
 $('total-notes').textContent=totals.notes;
 $('total-revisit').textContent=totals.revisit;
 $('total-apply').textContent=totals.apply;
 $('review-tab').disabled=!notes.length;$('play-btn').disabled=!notes.length;
 const found=C.sortNotes(C.searchNotes(notes,$('search').value),$('sort').value);
 const host=$('notes');host.replaceChildren();
 if(!found.length){
   host.append(notes.length?empty('No matching musings.','Try another word, date or number.'):empty('A blank page.','',true));
 }else{
   const fragment=document.createDocumentFragment();
   for(const n of found)fragment.append(noteRow(n));
   host.append(fragment);
 }
 if(detailId)renderDetail();
 if(player?.state().active){if(notes.length)player.refresh();else closePlayer()}
 status();
}

// Reading card and its overflow menu
function setDetailMenu(open){
 $('detail-menu').hidden=!open;$('detail-menu-btn').setAttribute('aria-expanded',String(open));
}
function detailButtons(){
 const disabled=actionBusy||busy;
 for(const id of ['detail-revisit','detail-apply','detail-next','detail-edit','detail-delete','detail-confirm-delete'])$(id).disabled=disabled;
}
function renderDetail(){
 const n=notes.find(x=>x.id===detailId);
 if(!canUseNotebook()||!n){closeDetail();return}
 $('detail-meta').replaceChildren(noteMeta(n));
 if($('detail-body').textContent!==n.body)$('detail-body').textContent=n.body;
 $('detail-revisit-count').textContent=String(n.revisitCount);
 $('detail-apply-count').textContent=String(n.applyCount);
 $('detail-next').hidden=!reviewSession;
 detailButtons();
}
function openDetail(id,review=false){
 if(!canUseNotebook()||busy||!notes.some(n=>n.id===id))return;
 detailId=id;reviewSession=review;
 setDetailMenu(false);$('detail-confirm').hidden=true;$('detail-message').hidden=true;$('detail-message').textContent='';
 renderDetail();
 if(!$('detail').open)$('detail').showModal();
 $('detail-body').scrollTop=0;
}
function closeDetail(){
 detailId=null;reviewSession=false;
 setDetailMenu(false);$('detail-confirm').hidden=true;
 if($('detail').open)$('detail').close();
 $('detail-body').textContent='';$('detail-meta').replaceChildren();
 $('detail-message').hidden=true;$('detail-message').textContent='';
}
function outsideDialog(event,dialog){
 if(event.target!==dialog)return false;
 const r=dialog.getBoundingClientRect();
 return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;
}
$('detail-close').onclick=closeDetail;
$('detail-menu-btn').onclick=()=>{setDetailMenu($('detail-menu').hidden);$('detail-confirm').hidden=true};
$('detail').addEventListener('click',e=>{
 if(outsideDialog(e,$('detail'))){closeDetail();return}
 if(!$('detail-menu-wrap').contains(e.target))setDetailMenu(false);
});
$('detail').addEventListener('cancel',e=>{
 e.preventDefault();
 if(!$('detail-menu').hidden)setDetailMenu(false);
 else if(!$('detail-confirm').hidden)$('detail-confirm').hidden=true;
 else closeDetail();
});
$('detail-edit').onclick=()=>{
 if(!detailId)return;
 const target={id:detailId,review:reviewSession};
 openEditor(target.id,target);
};
$('detail-delete').onclick=()=>{setDetailMenu(false);$('detail-confirm').hidden=false};
$('detail-cancel-delete').onclick=()=>{$('detail-confirm').hidden=true};
$('detail-confirm-delete').onclick=()=>{if(detailId)deleteNote(detailId)};
$('detail-revisit').onclick=()=>{if(detailId)recordCount(detailId,'revisit')};
$('detail-apply').onclick=()=>{if(detailId)recordCount(detailId,'apply')};
$('detail-copy').onclick=()=>{const n=notes.find(x=>x.id===detailId);if(n)copy(n.body)};
$('detail-next').onclick=nextReview;

// User actions and manual counters
async function tracked(fn){
 if(!canUseNotebook()||actionBusy||busy)return;
 actionBusy=true;detailButtons();
 try{message('');await fn()}catch(e){message(e.message||String(e),true)}
 finally{actionBusy=false;detailButtons()}
}
async function recordCount(id,kind){
 await tracked(async()=>{
   if(!notes.some(n=>n.id===id))return;
   const updated=await mark(id,kind);applyCloudResult(updated);render();
   message(kind==='revisit'?'Revisit recorded.':'Application recorded.');
 });
}
async function nextReview(){
 if(!canUseNotebook()||actionBusy||busy)return;
 let n=C.selectReview(notes,reviewSeen);
 if(!n){reviewSeen=detailId?[detailId]:[];n=C.selectReview(notes,reviewSeen)||C.selectReview(notes)}
 if(!n){message('No musings to revisit.');return}
 await tracked(async()=>{
   const updated=await mark(n.id,'revisit');
   if(!reviewSeen.includes(n.id))reviewSeen.push(n.id);
   applyCloudResult(updated);openDetail(n.id,true);render();
 });
}
async function deleteNote(id){
 const n=notes.find(x=>x.id===id);if(!n)return;
 await tracked(async()=>{
   await remove(id,n.revision);
   if(user)notes=notes.filter(x=>x.id!==id);
   if(detailId===id)closeDetail();
   render();message('Musing deleted.');
 });
}
async function copy(text){
 try{
   if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(text);
   else{
     const t=make('textarea','',text);t.style.position='fixed';t.style.opacity='0';
     ($('detail').open?$('detail'):document.body).append(t);t.select();
     const ok=document.execCommand('copy');t.remove();if(!ok)throw Error('Copy is unavailable in this browser.');
   }
   message('Copied.');
 }catch(e){message(e.message||'Unable to copy.',true)}
}

// Full-screen playback. Autoplay never increments the manual counters.
function playerNotice(text){ui('player-notice',text);$('player-notice').hidden=!text}
function setPlayerMenu(open){
 $('player-menu').hidden=!open;$('player-menu-btn').setAttribute('aria-expanded',String(open));
 if(!open){$('player-settings').hidden=true;$('player-settings-toggle').setAttribute('aria-expanded','false')}
 player?.suspend(open);
}
function showPlayerNote(n){
 if(!canUseNotebook()||!n)return;
 $('player-meta').replaceChildren(noteMeta(n));
 if(playerNoteId!==n.id||$('player-body').textContent!==n.body){
   $('player-body').textContent=n.body;playerNoteId=n.id;
   const body=$('player-body');body.parentElement.scrollTop=0;
   // Restart a quiet fade on each new card.
   body.style.animation='none';void body.offsetWidth;body.style.animation='';
 }
}
function playerState(state){
 ui('player-toggle',state.playing?'Pause':'Resume');
 ui('player-sound',state.prefs.sound?'Sound: on':'Sound: off');
 $('player-order').value=state.prefs.order;
 $('player-interval').value=String(state.prefs.interval);
 $('player-rate').value=String(state.prefs.rate);
 $('player-language').value=state.prefs.language;
}
function startPlayer(){
 if(!canUseNotebook()||busy||actionBusy||!notes.length)return;
 closeDetail();playerNoteId=null;
 if(!$('player').open)$('player').showModal();
 setPlayerMenu(false);playerNotice('');
 if(!player.start()){closePlayer();return}
 // Browser Fullscreen API where available; the dialog fills the viewport even
 // when the browser (especially mobile Safari) does not allow native fullscreen.
 if(!document.fullscreenElement&&document.documentElement?.requestFullscreen){
   try{Promise.resolve(document.documentElement.requestFullscreen()).then(()=>{
     if($('player').open)ownedFullscreen=true;
     else if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
   }).catch(()=>{})}catch{}
 }
}
function closePlayer(){
 if(player?.state().active)player.stop();
 if($('player').open)$('player').close();
 $('player-menu').hidden=true;$('player-menu-btn').setAttribute('aria-expanded','false');
 $('player-settings').hidden=true;playerNoteId=null;
 $('player-body').textContent='';$('player-meta').replaceChildren();playerNotice('');
 if(ownedFullscreen&&document.fullscreenElement){try{Promise.resolve(document.exitFullscreen()).catch(()=>{})}catch{}}
 ownedFullscreen=false;
}
let savedPlayback={};try{savedPlayback=storageRead(NS+'.playback',{})}catch{}
player=window.MusingsPlayback.createPlayer({
 getNotes:()=>canUseNotebook()?notes:[],
 onShow:showPlayerNote,onState:playerState,onNotice:playerNotice,
 initial:savedPlayback,onSave:prefs=>{try{localStorage.setItem(NS+'.playback',JSON.stringify(prefs))}catch{}}
});
playerState(player.state());
$('play-btn').onclick=startPlayer;
$('player-close').onclick=closePlayer;
$('player-menu-btn').onclick=()=>setPlayerMenu($('player-menu').hidden);
$('player').addEventListener('cancel',e=>{e.preventDefault();if(!$('player-menu').hidden)setPlayerMenu(false);else closePlayer()});
$('player').addEventListener('click',e=>{if(!$('player-menu-wrap').contains(e.target)&&!$('player-menu').hidden)setPlayerMenu(false)});
$('player-toggle').onclick=()=>{player.toggle();setPlayerMenu(false)};
$('player-next').onclick=()=>{player.next();setPlayerMenu(false)};
$('player-sound').onclick=()=>{player.configure({sound:!player.state().prefs.sound});setPlayerMenu(false)};
$('player-revisit').onclick=()=>{const id=player.state().current;if(id){setPlayerMenu(false);recordCount(id,'revisit')}};
$('player-apply').onclick=()=>{const id=player.state().current;if(id){setPlayerMenu(false);recordCount(id,'apply')}};
$('player-settings-toggle').onclick=()=>{const open=$('player-settings').hidden;$('player-settings').hidden=!open;$('player-settings-toggle').setAttribute('aria-expanded',String(open))};
$('player-order').onchange=e=>player.configure({order:e.target.value});
$('player-interval').onchange=e=>player.configure({interval:Number(e.target.value)});
$('player-rate').onchange=e=>player.configure({rate:Number(e.target.value)});
$('player-language').onchange=e=>player.configure({language:e.target.value});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)ownedFullscreen=false});

// Editor and device-local drafts
function draftKey(id){return NS+'.draft.'+(user?user.uid:'local')+'.'+(id||'new')}
function saveDraft(){if(!editor)return;try{localStorage.setItem(editor.key,JSON.stringify({...editor,body:$('body').value}));ui('draft-status','Draft saved on this device')}catch{ui('draft-status','Draft could not be stored — keep this window open.')}}
function openEditor(id=null,returnTo=null){
 if(!canUseNotebook()||busy||actionBusy)return;const n=id?notes.find(x=>x.id===id):null;if(id&&!n)return;
 const key=draftKey(id);let saved=null;try{saved=storageRead(key,null)}catch{}
 const captured=new Date();
 const current=n?{id:n.id,date:n.date,revision:n.revision,body:n.body,createdAt:n.createdAt}:{id:uuid(),date:C.dateKey(captured),revision:0,body:'',createdAt:C.localTimestamp(captured)};
 if(saved&&saved.revision!==current.revision&&id){if(confirm(language.prompt('An older unsaved draft exists. Restore its text over the latest version for manual reconciliation? Cancel to open the current version.')))current.body=saved.body;}
 else if(saved){Object.assign(current,saved);if(!id&&!saved.body?.trim()){current.date=C.dateKey(captured);current.createdAt=C.localTimestamp(captured)}}
 returnDetail=returnTo;
 if($('detail').open)closeDetail();
 editor={...current,key,isNew:!id};
 ui('editor-heading',id?'Edit musing':'New musing');
 ui('editor-meta',C.dateCode(editor.date)+' · '+C.timeCode(editor.createdAt)+' · '+(n?C.num(n.seq):'Number assigned on save'));
 $('body').value=editor.body;
 ui('draft-status','Draft saved on this device');editorError('');
 $('editor').showModal();$('body').focus();
}
function closeEditor(){
 if(busy)return;
 saveDraft();$('editor').close();$('body').value='';editor=null;
 const destination=returnDetail;returnDetail=null;
 if(destination)openDetail(destination.id,destination.review);
}
$('body').addEventListener('input',saveDraft);
$('editor').addEventListener('cancel',e=>{e.preventDefault();closeEditor()});
$('close-editor').onclick=closeEditor;
$('editor-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!canUseNotebook()||!editor||busy)return;
 const body=$('body').value.trim();if(!body){editorError('Write a thought before saving.');return}
 const request=editor,account=user?.uid;
 busy=true;$('save-btn').disabled=true;ui('save-btn','Saving…');editorError('');saveDraft();
 try{
   const n=request.isNew?await create({id:request.id,date:request.date,body,now:request.createdAt}):await edit(request.id,body,request.revision);
   if(editor!==request||user?.uid!==account||!canUseNotebook())return;
   try{localStorage.removeItem(request.key)}catch{}
   const destination=returnDetail;returnDetail=null;
   $('editor').close();$('body').value='';editor=null;applyCloudResult(n);
   busy=false;
   if(destination){openDetail(n.id,destination.review);render();message('Saved.')}
   else{$('search').value='';$('sort').value='recent';render();message('Saved.');window.scrollTo({top:0,behavior:'smooth'})}
 }catch(e){if(editor===request){editorError((e.message||String(e))+' Your draft remains on this device.');saveDraft()}}
 finally{busy=false;$('save-btn').disabled=false;ui('save-btn','Save');detailButtons()}
});

// Navigation and keyboard shortcuts
$('new-btn').onclick=()=>openEditor();
function showNotebook(){closeDetail();closePlayer();$('search').value='';render();window.scrollTo({top:0,behavior:'smooth'})}
$('home').onclick=e=>{e.preventDefault();if(canUseNotebook())showNotebook()};
$('notes-tab').onclick=showNotebook;
$('review-tab').onclick=()=>{reviewSeen=[];nextReview()};
$('search').addEventListener('input',render);$('sort').addEventListener('change',render);
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&$('editor').open){e.preventDefault();$('editor-form').requestSubmit()}
 else if(e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!$('editor').open&&!$('settings').open&&!$('detail').open&&!$('player').open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();openEditor()}
});
$('settings-btn').onclick=()=>{if(!canUseNotebook())return;settingsError('');updateAccount();$('settings').showModal()};
$('close-settings').onclick=()=> $('settings').close();

// Export and import
function fileDownload(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=make('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('export-json').onclick=()=>fileDownload('Musings_'+C.dateCode(C.dateKey())+'.json',JSON.stringify({format:'musings-v1',exportedAt:now(),notes:C.sortNotes(notes,'oldest'),...(!user?{days:local.read().days}:{})},null,2),'application/json');
$('export-md').onclick=()=>fileDownload('Musings_'+C.dateCode(C.dateKey())+'.md','# Musings\n\n'+C.sortNotes(notes,'oldest').map(n=>'## '+C.dateCode(n.date)+' · '+C.timeCode(n.createdAt)+' · '+C.num(n.seq)+'\n\n'+n.body+'\n\n_Revisit: '+n.revisitCount+' · Apply: '+n.applyCount+'_').join('\n\n---\n\n'),'text/markdown');
$('import-json-btn').onclick=()=> $('import-json').click();
$('import-json').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{
 const data=JSON.parse(await file.text());if(data.format!=='musings-v1'||!Array.isArray(data.notes)||!data.notes.every(C.validNote))throw Error('Invalid Musings backup.');
 if(!confirm(language.prompt('Import '+data.notes.length+' musings into this '+(user?'synced':'local')+' notebook? Existing IDs will be skipped.')))return;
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
 closeDetail();closePlayer();returnDetail=null;
 if(editor){saveDraft();$('editor').close();$('body').value='';editor=null}
 if($('settings').open)$('settings').close();
 user=u;authorized=false;cloudReady=false;cache=false;connectError='';
 reviewSeen=[];notes=[];$('search').value='';message('');authError('');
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
