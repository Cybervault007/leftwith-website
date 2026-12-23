'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const LW=require('./model-v3.2.js');
const category='Clothing, footwear & textiles';
const issue=(s,p,role,action,extra={})=>LW.issue(s,p.id,role,action,extra);
const empty=()=>({...LW.seed(),parcels:[],capacity:1});
const offered=(s)=>{const p=LW.add(s,category);issue(s,p,'recipient','nominate');return p};
const approved=(s)=>{const p=offered(s);issue(s,p,'keeper','accept',{checked:true});issue(s,p,'carrier','authorize',{checked:true});return p};
const handed=(s)=>{const p=approved(s);issue(s,p,'carrier','handover',{checked:true});return p};
const recovery=(s,p)=>{issue(s,p,'carrier','recover');issue(s,p,'carrier','return',{checked:true});};

test('all 198 public eligibility combinations preserve the V3 rules',()=>{
 const cats=LW.catalogue.filter(c=>c.name!=='High-value or hazardous');assert.equal(cats.length,22);
 let count=0;
 for(const c of cats)for(const condition of ['sealed','damaged','unknown'])for(const requirement of ['ordinary','direct','unclear']){
  const expected=c.tier==='excluded'||condition!=='sealed'||requirement==='direct'?'excluded':c.tier==='review'||requirement!=='ordinary'?'review':'candidate';
  assert.equal(LW.assess(c.name,condition,requirement).tier,expected);count++;
 }assert.equal(count,198);
});
test('approval is not physical custody; handover requires all permissions and evidence',()=>{
 const s=empty(),p=offered(s);
 assert.equal(LW.custodyOf(p),'none');assert.equal(LW.heldCount(s),0);
 assert.throws(()=>issue(s,p,'carrier','handover',{checked:true}),/Three approvals/);
 assert.throws(()=>issue(s,p,'keeper','accept'),/Explicit voluntary acceptance/);
 issue(s,p,'keeper','accept',{checked:true});assert.equal(LW.reservedCount(s),1);
 assert.equal(LW.heldCount(s),0);
 issue(s,p,'carrier','authorize',{checked:true});
 assert.throws(()=>issue(s,p,'carrier','handover'),/dual-evidence/);
 issue(s,p,'carrier','handover',{checked:true});assert.equal(LW.custodyOf(p),'held');assert.equal(LW.heldCount(s),1);
});
test('wrong-door pre-handover referral resolves without custody',()=>{
 const s=empty(),p=LW.add(s,category);
 issue(s,p,'recipient','report',{reason:'Wrong-door / unsolicited'});assert.equal(LW.custodyOf(p),'none');
 issue(s,p,'carrier','recover');assert.equal(LW.heldCount(s),0);
 assert.throws(()=>issue(s,p,'carrier','return'),/evidence/);
 issue(s,p,'carrier','return',{checked:true});assert.equal(p.status,'resolved');
 assert.equal(LW.custodyOf(p),'none');assert.equal(LW.metrics(s).closed,1);
 assert.match(p.events.at(-1).action,/no Keeper custody was recorded/);
 assert.throws(()=>issue(s,p,'recipient','report',{reason:'Wrong-door / unsolicited'}),/Closed/);
});
test('excluded categories never enter custody, including after carrier referral',()=>{
 const s=empty(),p=LW.add(s,'Perishable groceries');
 assert.equal(p.status,'exception');assert.equal(LW.custodyOf(p),'none');
 assert.throws(()=>issue(s,p,'recipient','nominate'));
 recovery(s,p);assert.equal(p.status,'resolved');assert.equal(LW.heldCount(s),0);
});
test('incident after direct handover does not release custody or capacity',()=>{
 const s=empty(),p=handed(s);
 issue(s,p,'keeper','report',{reason:'Damaged parcel'});
 assert.equal(p.status,'exception');assert.equal(LW.metrics(s).held,1);assert.equal(LW.reservedCount(s),1);
 const q=offered(s);
 assert.throws(()=>issue(s,q,'keeper','accept',{checked:true}),/capacity/);
 issue(s,p,'carrier','recover');assert.equal(LW.metrics(s).held,1);assert.equal(LW.custodyOf(p),'held');
 assert.throws(()=>issue(s,p,'carrier','return'),/evidence/);
 issue(s,p,'carrier','return',{checked:true});assert.equal(p.status,'returned');assert.equal(LW.custodyOf(p),'ended');
 assert.equal(LW.metrics(s).held,0);assert.match(p.events.at(-1).action,/Keeper custody ended/);
 issue(s,q,'keeper','accept',{checked:true});assert.equal(LW.reservedCount(s),1);
});
test('report before physical handover frees the reserved slot without claiming custody',()=>{
 const s=empty(),p=approved(s);
 issue(s,p,'recipient','report',{reason:'Uncertain category'});
 assert.equal(LW.custodyOf(p),'none');assert.equal(LW.reservedCount(s),0);
 recovery(s,p);assert.equal(p.status,'resolved');
});
test('bad collection code preserves physical custody; successful collection ends once',()=>{
 const s=empty(),p=handed(s);
 assert.throws(()=>issue(s,p,'keeper','collect',{checked:true,code:'0000'}),/Incorrect/);assert.equal(LW.heldCount(s),1);
 assert.throws(()=>issue(s,p,'keeper','collect',{code:'2468'}),/physical release/);
 issue(s,p,'keeper','collect',{checked:true,code:'2468'});
 assert.equal(p.status,'collected');assert.equal(LW.custodyOf(p),'ended');assert.equal(LW.heldCount(s),0);assert.equal(p.reward,0);
 assert.throws(()=>issue(s,p,'keeper','collect',{checked:true,code:'2468'}));
});
test('refusal and cancellation release reservations without generating custody',()=>{
 const s=empty(),p=offered(s);issue(s,p,'keeper','accept',{checked:true});
 issue(s,p,'keeper','refuse');assert.equal(LW.custodyOf(p),'none'); assert.equal(LW.reservedCount(s),0);
 const q=approved(s);issue(s,q,'recipient','cancel');assert.equal(q.status,'cancelled');assert.equal(LW.custodyOf(q),'none');assert.equal(LW.reservedCount(s),0);
});
test('legacy records migrate without discarding their audit trail',()=>{
 const s=LW.seed();const p=s.parcels[0],r=s.parcels[2];
 delete p.custody;delete r.custody;p.status='recovery';r.status='returned';
 r.events.push({actor:'Carrier',action:'Simulated carrier recovery closed and custody ended',at:'2026-12-22T10:00:00.000Z'});
 const count=r.events.length;
 LW.migrate(s);assert.equal(LW.custodyOf(p),'held');assert.equal(r.status,'resolved');assert.equal(r.events.length,count+1);
 assert.equal(r.events[count-1].action,'Simulated carrier recovery closed and custody ended');assert.match(r.events.at(-1).action,/corrected/);
 LW.migrate(s);assert.equal(r.events.length,count+1);assert.equal(LW.metrics(s).held,1);
 p.status='returned';delete p.custody;LW.migrate(s);assert.equal(LW.custodyOf(p),'ended');assert.equal(p.status,'returned');
});
test('legacy active guide receives a stable run ID; completed and abandoned runs persist separately',()=>{
 const s=LW.seed(),store=empty(),p=offered(store);delete s.guideHistory;delete s.nextGuide;
 s.guide={kind:'ordinary',store,id:p.id};LW.migrate(s);assert.equal(s.guide.runId,'G-1');
 LW.archiveGuide(s);assert.equal(LW.guideRuns(s).length,1);assert.equal(s.guide,undefined);
 const second=empty(),q=handed(second);LW.startGuide(s,'uncollected',second,q.id);
 assert.equal(s.guide.runId,'G-2');assert.equal(LW.guideRuns(s).length,2);
 assert.equal(LW.metrics(s).held,1);
 const saved=LW.migrate(JSON.parse(JSON.stringify(s)));assert.equal(LW.guideRuns(saved).length,2);assert.equal(saved.guide.runId,'G-2');
});
function app(hash=""){
 const root={innerHTML:'',addEventListener(){},focus(){}};
 const role={value:'recipient',parentElement:{hidden:false},addEventListener(){}};
 const announcer={textContent:''};const nodes={'#app-content':root,'#role-select':role,'#announcer':announcer,'#desktop-nav':{},'#mobile-nav':{}};
 const data={};
 const context=vm.createContext({LW,LWCheck:{bind(){},markup(){return ''},groups(){return ''}},localStorage:{getItem:k=>data[k]||null,setItem:(k,v)=>data[k]=v},location:{hash},document:{querySelector:q=>nodes[q]||null,addEventListener(){}},window:{scrollTo(){}},console});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'app-v3.2.js'),'utf8'),context);
 return {run:code=>vm.runInContext(code,context),root,announcer,data};
}
test('UI controller clears both visible status and assistive announcement on transitions',()=>{
 const a=app();a.run("say('Stale message',true);render()");assert.match(a.root.innerHTML,/Stale message/);assert.equal(a.announcer.textContent,'Stale message');
 a.run("go('guide')");assert.doesNotMatch(a.root.innerHTML,/Stale message/);assert.equal(a.announcer.textContent,'');
 a.run("say('Previous run');pickGuide('wrongdoor')");assert.doesNotMatch(a.root.innerHTML,/Previous run/);assert.equal(a.announcer.textContent,'');
});
test('UI displays physical custody on records; incident closure distinguishes no-custody referral',()=>{
 const a=app();a.run("openParcel('LW-104')");assert.match(a.root.innerHTML,/In Keeper custody \(fictional\)/);
 a.run("go('guide');pickGuide('wrongdoor');guideNext();guideNext()");
 assert.match(a.root.innerHTML,/Resolved without custody/);assert.match(a.root.innerHTML,/without any recorded Keeper custody/);assert.doesNotMatch(a.root.innerHTML,/custody ended/);
 a.run("pickGuide('uncollected');guideNext();guideNext();guideNext()");assert.match(a.root.innerHTML,/Returned after custody/);assert.match(a.root.innerHTML,/Keeper custody ended/);
});
test('Activity includes previous and current guided runs without polluting workspace data',()=>{
 const a=app();a.run("go('guide');pickGuide('wrongdoor');guideNext();guideNext();LW.archiveGuide(state);pickGuide('clothes');guideNext();go('activity')");
 assert.match(a.root.innerHTML,/Workspace event log/);assert.match(a.root.innerHTML,/Guided demo event log/);
 assert.match(a.root.innerHTML,/G-1/);assert.match(a.root.innerHTML,/G-2/);assert.match(a.root.innerHTML,/no Keeper custody was recorded/);
 const saved=JSON.parse(a.data['leftwith-demo-v1']);assert.equal(saved.parcels.length,3);assert.equal(saved.guideHistory.length,1);assert.equal(saved.guide.runId,'G-2');
});

test('V3.2 home is task-first with quick tracking and incident entry',()=>{
 const a=app();assert.match(a.root.innerHTML,/Track a demo reference/);assert.match(a.root.innerHTML,/data-action="track"/);assert.match(a.root.innerHTML,/data-action="incident"/);assert.match(a.root.innerHTML,/Check eligibility/);
 assert.equal(a.run("trackDemo(' lw-104 ')"),true);assert.match(a.root.innerHTML,/LW-104/);assert.match(a.root.innerHTML,/Physical custody/);
 a.run("go('home')");assert.equal(a.run("trackDemo('REAL-REFERENCE')"),false);assert.match(a.root.innerHTML,/No matching fictional reference/);
});
test('Direct deep link opens only an existing demo parcel',()=>{
 const a=app('#parcel-LW-105');assert.match(a.root.innerHTML,/LW-105/);assert.match(a.root.innerHTML,/My parcels|Custody record/);
 const b=app('#parcel-LW-999');assert.match(b.root.innerHTML,/Track a demo reference/);
});
test('Shortcut for parcel issues runs corrected no-custody recovery',()=>{
 const a=app('#incident');assert.match(a.root.innerHTML,/Unsolicited delivery/);a.run("guideNext();guideNext()");assert.match(a.root.innerHTML,/Resolved without custody/);
});
test('Versioned entrypoints use V3.2 assets; no stale V3 JS or CSS references',()=>{
 for(const f of ['index.html','app.html']){const h=fs.readFileSync(path.join(__dirname,f),'utf8');assert.match(h,/leftwith-mvp-v3\.2\.css/);assert.match(h,/model-v3\.2\.js/);assert.match(h,/check-v3\.2\.js/);assert.doesNotMatch(h,/src="(?:model|app|check)-v3\.js"/);assert.doesNotMatch(h,/href="leftwith-mvp-v3\.css"/);}
});
