const assert=require('node:assert/strict'),C=require('../scripts/core.js');
const n=C.newNote({id:'a',date:'2026-12-29',seq:1,body:'Example notebook entry',now:'2026-12-29T12:00:00Z'});
assert.equal(C.dateCode(n.date),'261229');assert.equal(C.num(1),'0001');assert.equal(C.num(9999),'9999');assert.equal(C.nextSeq(9998),9999);assert.throws(()=>C.nextSeq(9999));assert(C.validNote(n));assert(!C.validDate('2026-02-31'));
let r=C.mark(n,'revisit','now');r=C.mark(r,'revisit','now');r=C.mark(r,'apply','now');assert.equal(r.revisitCount,2);assert.equal(r.applyCount,1);assert.equal(r.revision,1);assert.equal(n.revisitCount,0);
const e=C.editNote(r,'new',1,'now');assert.equal(e.seq,1);assert.equal(e.revision,2);assert.equal(e.applyCount,1);assert.throws(()=>C.editNote(e,'stale',1,'now'));
assert.equal(C.searchNotes([n],'261229 0001').length,1);assert.equal(C.searchNotes([n],'EXAMPLE').length,1);assert.deepEqual(C.totals([r]),{notes:1,revisit:2,apply:1});assert.equal(C.selectReview([r,{...n,id:'b'}]).id,'b');
console.log('All core tests passed.');
