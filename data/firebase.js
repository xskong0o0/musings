// Only loaded when a Firebase configuration is supplied.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { getFirestore,collection,doc,onSnapshot,runTransaction } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const C=window.MusingsCore;
export function connect(config,onUser,onError){
 const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app);let stop=null;
 onAuthStateChanged(auth,user=>{if(stop)stop();stop=null;onUser(user?{uid:user.uid,email:user.email}:null);},onError);
 function refs(uid,id,date){return {note:doc(db,'musings',uid,'notes',id),day:doc(db,'musings',uid,'days',date)}}
 return {
  watch(uid,callback,error){if(stop)stop();stop=onSnapshot(collection(db,'musings',uid,'notes'),{includeMetadataChanges:true},snap=>callback(snap.docs.map(d=>({...d.data(),id:d.id})).filter(C.validNote),snap.metadata.fromCache),error)},
  login:(email,password)=>signInWithEmailAndPassword(auth,email,password),
  register:(email,password)=>createUserWithEmailAndPassword(auth,email,password),
  logout:()=>signOut(auth),
  async create(uid,input){
   const {note,day}=refs(uid,input.id,input.date);
   return runTransaction(db,async tx=>{
    const existing=await tx.get(note);if(existing.exists())return existing.data();
    const d=await tx.get(day);const seq=C.nextSeq(d.exists()?d.data().last:0);
    const n={...C.newNote({...input,seq}),...(input.imported?{createdAt:input.imported.createdAt,updatedAt:input.imported.updatedAt,revisitCount:input.imported.revisitCount,applyCount:input.imported.applyCount,lastRevisitedAt:input.imported.lastRevisitedAt||'',lastAppliedAt:input.imported.lastAppliedAt||''}:{})};
    tx.set(day,{last:seq});tx.set(note,n);return n;
   })
  },
  async edit(uid,id,body,expected,now){const n=doc(db,'musings',uid,'notes',id);return runTransaction(db,async tx=>{const snap=await tx.get(n);if(!snap.exists())throw Error('This musing no longer exists.');const changed=C.editNote(snap.data(),body,expected,now);tx.set(n,changed);return changed;})},
  async mark(uid,id,kind,now){const n=doc(db,'musings',uid,'notes',id);return runTransaction(db,async tx=>{const snap=await tx.get(n);if(!snap.exists())throw Error('This musing no longer exists.');const changed=C.mark(snap.data(),kind,now);tx.set(n,changed);return changed;})},
  async remove(uid,id,revision){const n=doc(db,'musings',uid,'notes',id);return runTransaction(db,async tx=>{const snap=await tx.get(n);if(!snap.exists())return;if(snap.data().revision!==revision)throw Error('This musing has changed on another device. Reopen it before deleting.');tx.delete(n);})}
 }
}
