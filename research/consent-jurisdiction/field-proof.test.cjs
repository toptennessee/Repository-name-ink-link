'use strict';
// Non-production proof: field presence only, not signatures, dates, clinical suitability,
// legal compliance, identity, storage, PDF, email, tenancy or local-law validation.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('./jurisdiction-fixtures.json');
const text = v => typeof v === 'string' && v.trim().length > 0;
function check(state, stage, record) {
  const cfg=rules.jurisdictions[state];
  if (!cfg || !['before','after'].includes(stage)) return {missing:['external reviewed workflow required'],clearedForLiveUse:false};
  const required=[...rules.shared[stage],...cfg[stage]];
  const missing=required.filter(k=>record[k]!==true);
  if(stage==='after'){
    const inks=Array.isArray(record.inks)?record.inks:[];
    if(!inks.length) missing.push('inks');
    inks.forEach((ink,i)=>{
      if(!ink || typeof ink!=='object'){missing.push('ink:'+i);return;}
      for(const k of cfg.pigmentFields) if(!text(ink[k])) missing.push('ink:'+i+':'+k);
      for(const k of cfg.conditionalPigmentFields) {
        if(!text(ink[k]) && ink[k+'Unavailable']!==true) missing.push('ink:'+i+':'+k+' or explicit unavailable');
      }
    });
  }
  return {missing,retention:cfg.retention,clearedForLiveUse:false};
}
const complete=(state,stage)=>Object.fromEntries([...rules.shared[stage],...rules.jurisdictions[state][stage]].map(k=>[k,true]));
const inks=[{color:'Synthetic black',brand:'Synthetic manufacturer',manufacturerProductId:'EX-01',lot:'LOT-A',expiration:'2029-01'},{color:'Synthetic red',brand:'Synthetic manufacturer',manufacturerProductId:'EX-02',lot:'LOT-B',expiration:'2029-01'}];
test('TX required fields before and after present; two pigments, two-year retention after last entry',()=>{
  assert.deepEqual(check('TX','before',complete('TX','before')).missing,[]);
  const r=check('TX','after',{...complete('TX','after'),inks});
  assert.deepEqual(r.missing,[]);assert.equal(r.retention.minimumYears,2);assert.equal(r.retention.anchor,'last entry');assert.equal(r.clearedForLiveUse,false);
});
test('TX requires ID type and artist review; not a substitute for ID or judgment',()=>{
  const r=complete('TX','before');delete r.idType;delete r.artistReadinessReview;
  assert.deepEqual(check('TX','before',r).missing,['idType','artistReadinessReview']);
});
test('TX catalogue identifier if available; explicit unavailable accepted for illustrative field check',()=>{
 const r={...complete('TX','after'),inks:[{color:'Black',lot:'SYN'}]};
 assert.deepEqual(check('TX','after',r).missing,['ink:0:manufacturerProductId or explicit unavailable']);
 r.inks[0].manufacturerProductIdUnavailable=true;assert.deepEqual(check('TX','after',r).missing,[]);
});
test('NJ adds emergency contact, private health history, alternatives, expected results and care plan',()=>{
 const r=check('NJ','before',complete('TX','before'));
 assert.deepEqual(r.missing,rules.jurisdictions.NJ.before);
 assert.deepEqual(check('NJ','before',complete('NJ','before')).missing,[]);
});
test('NJ rejects missing lot on second pigment and missing signed aftercare copy',()=>{
 const r={...complete('NJ','after'),inks:[inks[0],{...inks[1],lot:'  '}]};delete r.signedWrittenAftercareCopyOnFile;
 assert.deepEqual(check('NJ','after',r).missing,['signedWrittenAftercareCopyOnFile','ink:1:lot']);
});
test('NJ full illustrative fields present; three-year minimum but no invented retention start',()=>{
 const r=check('NJ','after',{...complete('NJ','after'),inks});assert.deepEqual(r.missing,[]);assert.equal(r.retention.minimumYears,3);assert.match(r.retention.anchor,/not specified/);assert.equal(r.clearedForLiveUse,false);
});
test('unknown state cannot inherit another configuration; neither reviewed sample can authorize live use',()=>{
 assert.equal(check('ZZ','before',{}).clearedForLiveUse,false);
 assert.deepEqual(check('ZZ','before',{}).missing,['external reviewed workflow required']);
 for (const state of ['TX','NJ']) assert.equal(check(state,'before',complete(state,'before')).clearedForLiveUse,false);
});
test('no ink or invalid item is not accepted',()=>{
 assert.deepEqual(check('NJ','after',{...complete('NJ','after'),inks:[]}).missing,['inks']);
 assert.deepEqual(check('NJ','after',{...complete('NJ','after'),inks:[null]}).missing,['ink:0']);
});
