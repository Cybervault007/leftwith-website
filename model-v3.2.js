/* LeftWith demonstration engine. No live carrier, identity, payment or address data. */
(function(root,factory){const api=factory();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.LW=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
'use strict';
// All routes are fictional. A candidate is not authorisation or a promise of cover.
const catalogue=[
 ['Clothing, footwear & textiles','candidate','Clothes, shoes, bedding and fabric accessories without restricted contents.'],
 ['Books, stationery & printed goods','candidate','Books, notebooks, paper and non-sensitive printed goods.'],
 ['Household & kitchen essentials','candidate','Non-electric, non-fragile plastic or fabric goods, storage items and non-sharp utensils.'],
 ['Toys, games, craft & sports goods','candidate','Small, non-powered items without sharp, liquid, hazardous or fragile components.'],
 ['Personal accessories & dry essentials','candidate','Bags, hair accessories and dry non-medical toiletries, without high-value or restricted contents.'],
 ['Pet accessories','candidate','Collars, leads and non-powered toys; not pet food, medicine or live animals.'],
 ['Small tools & hardware','candidate','Small non-powered, non-sharp, non-hazardous items within proposed limits.'],
 ['Electronics & devices','review','Value, batteries, fire risk, compensation and carrier terms need specific approval; no neighbour route in this demo.'],
 ['Beauty products, liquids & cosmetics','review','Contents, leakage, flammability and compensation must be assessed; not in the initial route.'],
 ['Fragile goods, glass & ceramics','review','Breakage, packaging and compensation need specialist review; not in the initial route.'],
 ['Heavy, oversized or bulky goods','review','Storage, lifting, dimensions, weight and liability limits are not agreed. Use the carrier route.'],
 ['Shelf-stable groceries & pet food','review','Non-perishable food is distinct from a chilled order, but food handling, contamination and compensation need specialist review.'],
 ['High-value goods & valuables','review','Declared value, insurance limits, fraud and security must be agreed first; not accepted.'],
 ['Returns and onward shipments','review','Outbound collection or forwarding requires a separate carrier-approved workflow; not offered.'],
 ['Perishable groceries','excluded','Fresh, chilled, frozen and hot food require controlled handling. Refer to retailer/carrier; do not redistribute.'],
 ['Chef knives','excluded','Bladed goods remain with the authorised retailer/carrier age and identity verification route.'],
 ['Age-restricted goods','excluded','Alcohol, tobacco, vapes and other age-restricted goods: use the authorised direct verification route.'],
 ['Medicine','excluded','Prescription, medical and temperature-sensitive supplies require specialist arrangements.'],
 ['Hazardous goods & batteries','excluded','Hazardous, flammable or damaged battery items are outside this MVP. Follow official carrier safety procedures.'],
 ['Cash, identity & sensitive documents','excluded','Identity documents, payment cards, cash and confidential or declared direct-only items are not accepted.'],
 ['Live animals, plants & flowers','excluded','Live, fragile or time-sensitive contents need specialist delivery arrangements.'],
 ['Unknown contents','excluded','Unknown, mixed or undeclared contents cannot establish eligibility. Do not open the parcel to check.'],
 ['High-value or hazardous','excluded','Legacy category: outside the proposed risk limits. Refer to carrier.']
].map(([name,tier,description])=>Object.freeze({name,tier,description}));
const legacy='Ordinary sealed goods';
const allowed=new Set([legacy,...catalogue.filter(c=>c.tier==='candidate').map(c=>c.name)]);
const blocked=Object.fromEntries(catalogue.filter(c=>c.tier!=='candidate').map(c=>[c.name,c.description]));
const tierLabels={candidate:'Potential candidate',review:'Needs specialist review',excluded:'Excluded'};
const tierOf=category=>category===legacy?'candidate':catalogue.find(c=>c.name===category)?.tier||'excluded';
function assess(category,condition,requirements){
 const item=catalogue.find(c=>c.name===category);
 if(!item)return {tier:'excluded',reason:'Choose a known example category. No unknown or undeclared parcel may be accepted.'};
 if(item.tier==='excluded')return {tier:item.tier,reason:item.description};
 if(condition!=='sealed')return {tier:'excluded',reason:'Unknown, damaged, leaking or unsealed goods cannot enter the proposed route. Refer to the authorised carrier; do not open the parcel.'};
 if(requirements==='direct')return {tier:'excluded',reason:'Direct-only, age/identity or other special verification must stay with the authorised carrier/retailer.'};
 if(item.tier==='review')return {tier:item.tier,reason:item.description};
 if(requirements!=='ordinary')return {tier:'review',reason:'The carrier must establish weight, dimensions, value, service terms and ordinary-delivery eligibility against agreed limits. None are approved yet.'};
 return {tier:'candidate',reason:'This fictional category could be considered only within future agreed limits, with recipient and Keeper consent, carrier authorisation and insurance. No real parcel acceptance today.'};
}
const statusLabels={new:'Awaiting request',offered:'Offered',approved:'Ready for handover',held:'Handed over',collected:'Collected',exception:'Exception',recovery:'Carrier recovery',returned:'Returned after custody',resolved:'Resolved without custody',refused:'Refused',cancelled:'Cancelled'};
const roleLabels={recipient:'Recipient',keeper:'Keeper',carrier:'Carrier',admin:'Admin'};
const categories=[legacy,...catalogue.filter(c=>c.name!=='High-value or hazardous').map(c=>c.name)];
function ev(p,actor,action){p.events.push({actor,action,at:new Date().toISOString()})}
function makeParcel(id,name,category,status='new'){return{id,name,category,status,custody:status==='held'?'held':status==='collected'?'ended':'none',carrier:'Demo carrier',consent:false,authorised:false,accepted:false,keeper:'Keeper A (fictional)',window:'Tomorrow, 10:00–12:00',code:'2468',events:[],reason:'',reward:0,overdue:false}}
function seed(){const p=makeParcel('LW-104','Household storage order','Household & kitchen essentials','held');p.consent=p.authorised=p.accepted=true;ev(p,'Recipient','Nominated fictional Keeper A');ev(p,'Carrier','Confirmed category and authorised route');ev(p,'Keeper','Accepted the offer');ev(p,'Carrier','Recorded direct handover');const q=makeParcel('LW-105','Footwear order','Clothing, footwear & textiles');const r=makeParcel('LW-106','Grocery bag left at wrong door','Perishable groceries','exception');r.reason='Unsolicited delivery — not accepted custody';ev(r,'Recipient','Reported a wrong-door delivery without accepting custody');return{version:1,parcels:[p,q,r],available:true,capacity:2,preference:'Ask me every time',notify:true,role:'recipient',next:107,feedback:[],guideHistory:[],nextGuide:1}}
function requirement(ok,msg){if(!ok)throw new Error(msg)}
function find(s,id){const p=s.parcels.find(x=>x.id===id);requirement(p,'Unknown fictional parcel.');return p}
// Consent and workflow status are separate from the physical custody lifecycle.
const custodyLabels={none:'No Keeper custody recorded',held:'In Keeper custody (fictional)',ended:'Keeper custody ended (fictional)'};
const closedStatuses=new Set(['collected','returned','resolved','refused','cancelled']);
function custodyOf(p){
 if(['none','held','ended'].includes(p.custody))return p.custody;
 // Backward compatibility: only explicit historical handover evidence, or an old
 // held/collected status, establishes physical custody. A courier referral does not.
 const handover=(p.events||[]).some(x=>['Recorded direct handover','Simulated direct physical handover acknowledged by driver and Keeper'].includes(x.action));
 if(p.status==='held')return 'held';
 if(p.status==='collected')return 'ended';
 if(p.status==='returned')return handover?'ended':'none';
 if(['exception','recovery'].includes(p.status)&&(handover||p.accepted===true))return 'held';
 return 'none';
}
function migrate(s){
 if(!s||!Array.isArray(s.parcels))return seed();
 for(const p of s.parcels){
  p.custody=custodyOf(p);
  if(p.status==='returned'&&p.custody==='none'){
   p.status='resolved';
   // Keep the original demo event and append a correction instead of rewriting it.
   ev(p,'System','Legacy record corrected: referral resolved; no Keeper custody was recorded.');
  }
 }
 if(s.guide?.store)migrate(s.guide.store);
 if(!Array.isArray(s.guideHistory))s.guideHistory=[];
 for(const g of s.guideHistory)if(g.store)migrate(g.store);
 if(!Number.isInteger(s.nextGuide)||s.nextGuide<1)s.nextGuide=1;
 if(s.guide&&!s.guide.runId)s.guide.runId='G-'+s.nextGuide++;
 return s;
}
function heldCount(s){return s.parcels.filter(x=>custodyOf(x)==='held').length}
function reservedCount(s){return s.parcels.filter(x=>custodyOf(x)==='held'||(x.accepted&&['offered','approved'].includes(x.status))).length}
function isClosed(p){return closedStatuses.has(p.status)}
function archiveGuide(s){
 if(!s.guide)return;
 if(!Array.isArray(s.guideHistory))s.guideHistory=[];
 s.guideHistory.push(s.guide);
 delete s.guide;
}
function startGuide(s,kind,store,id){
 archiveGuide(s);
 if(!Number.isInteger(s.nextGuide)||s.nextGuide<1)s.nextGuide=1;
 s.guide={kind,store,id,runId:'G-'+s.nextGuide++};
 return s.guide;
}
function guideRuns(s){return [...(s.guideHistory||[]),...(s.guide?[s.guide]:[])];}
function eligible(p){return allowed.has(p.category)&&(!p.assessment||p.assessment.tier==='candidate')}
function issue(s,id,role,action,extra={}){
 const p=find(s,id);const actor=roleLabels[role];requirement(actor,'Unknown demo role.');
 if(action==='nominate'){requirement(role==='recipient'&&p.status==='new','Recipient request not available.');requirement(eligible(p),'Category not eligible. Report to carrier.');p.consent=true;p.status='offered';ev(p,actor,'Nominated Keeper A and consented to this parcel');}
 else if(action==='authorize'){requirement(role==='carrier'&&p.status==='offered'&&p.consent&&!p.authorised,'Consent and open offer required.');requirement(eligible(p),'Category excluded.');requirement(extra.checked===true,'Confirm simulated category and route checks.');p.authorised=true;ev(p,actor,'Confirmed eligible category and authorised simulated route');if(p.accepted)p.status='approved';}
 else if(action==='accept'){requirement(role==='keeper'&&p.status==='offered'&&p.consent&&!p.accepted,'Open recipient-consented offer required.');requirement(eligible(p),'Category excluded.');requirement(s.available,'Keeper is unavailable.');requirement(reservedCount(s)<s.capacity,'Keeper at capacity.');requirement(extra.checked===true,'Explicit voluntary acceptance required.');p.accepted=true;ev(p,actor,'Explicitly accepted fictional parcel offer');if(p.authorised)p.status='approved';}
 else if(action==='refuse'){requirement(role==='keeper'&&['offered','approved'].includes(p.status),'No offer to refuse.');p.status='refused';p.accepted=false;p.authorised=false;ev(p,actor,'Refused offer; carrier fallback required');}
 else if(action==='cancel'){requirement(role==='recipient'&&['offered','approved'].includes(p.status),'Only a pre-handover request can be cancelled.');p.status='cancelled';p.accepted=false;p.authorised=false;ev(p,actor,'Cancelled nomination before custody');}
 else if(action==='handover'){requirement(role==='carrier'&&p.status==='approved','Three approvals required before handover.');requirement(p.consent&&p.authorised&&p.accepted&&eligible(p),'Missing required consent, category or authorisation.');requirement(s.available&&heldCount(s)<s.capacity,'Keeper unavailable or at holding capacity.');requirement(extra.checked===true,'Confirm direct dual-evidence handover.');p.status='held';p.custody='held';ev(p,actor,'Simulated direct physical handover acknowledged by driver and Keeper');}
 else if(action==='collect'){requirement(role==='keeper'&&p.status==='held'&&custodyOf(p)==='held','Parcel not available to collect.');requirement(extra.code===p.code,'Incorrect fictional collection code. No parcel released.');requirement(extra.checked===true,'Confirm simulated recipient entitlement and physical release.');p.status='collected';p.custody='ended';p.reward=0.0;ev(p,actor,'Simulated entitlement verified and collection completed; reward not payable');}
 else if(action==='report'){requirement(['recipient','keeper','carrier','admin'].includes(role),'Role cannot report.');requirement(!isClosed(p)&&!['exception','recovery'].includes(p.status),'Closed/already exception event cannot be reopened here.');requirement(['Wrong-door / unsolicited','Damaged parcel','Uncertain category','Wrong collection claimant','Uncollected / missed deadline','Safety incident'].includes(extra.reason),'Select an exception reason.');const wasHeld=custodyOf(p)==='held';p.custody=wasHeld?'held':'none';p.status='exception';p.reason=extra.reason;p.overdue=extra.reason==='Uncollected / missed deadline';ev(p,actor,'Reported '+extra.reason+(wasHeld?' during recorded custody':' before accepted custody'));if(!wasHeld){p.accepted=false;p.authorised=false;}}
 else if(action==='recover'){requirement(role==='carrier'&&['exception','held'].includes(p.status),'Carrier recovery not available.');p.custody=custodyOf(p);if(p.status==='held'){p.reason='Collection window missed — recovery';p.overdue=true;}p.status='recovery';ev(p,actor,'Carrier recovery queued in simulation; no resident redistribution');}
 else if(action==='return'){requirement(role==='carrier'&&p.status==='recovery','Carrier recovery must be queued.');requirement(extra.checked===true,'Confirm fictional carrier recovery evidence.');const wasHeld=custodyOf(p)==='held';p.status=wasHeld?'returned':'resolved';p.custody=wasHeld?'ended':'none';p.accepted=false;ev(p,actor,wasHeld?'Simulated carrier recovery closed and Keeper custody ended':'Simulated carrier referral resolved; no Keeper custody was recorded');}
 else throw new Error('Unknown action.');
 return p;
}
function add(s,category){requirement(categories.includes(category),'Choose a demo category.');const p=makeParcel('LW-'+s.next++,'Example: '+category,category);if(!eligible(p)){p.status='exception';p.reason=blocked[category];ev(p,'System',tierLabels[tierOf(category)]+'; carrier/retailer referral');}else ev(p,'System','Fictional candidate parcel created for consent simulation');s.parcels.unshift(p);return p}
function addChecked(s,category,condition,requirements){const result=assess(category,condition,requirements);const p=add(s,categories.includes(category)?category:'Unknown contents');p.assessment=result;if(result.tier!=='candidate'){p.status='exception';p.reason=result.reason;p.accepted=false;p.authorised=false;ev(p,'System','Eligibility screening: '+tierLabels[result.tier]);}return p}
function metrics(s){return{active:s.parcels.filter(p=>['new','offered','approved','held'].includes(p.status)).length,held:heldCount(s),closed:s.parcels.filter(isClosed).length,exceptions:s.parcels.filter(p=>['exception','recovery'].includes(p.status)).length,events:s.parcels.reduce((n,p)=>n+p.events.length,0)}}
return{seed,issue,add,eligible,blocked,statusLabels,roleLabels,categories,metrics,heldCount,find,catalogue,tierOf,tierLabels,assess,addChecked,custodyOf,custodyLabels,reservedCount,isClosed,migrate,archiveGuide,startGuide,guideRuns};
});
