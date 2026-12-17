/* LeftWith demonstration engine. No live carrier, identity, payment or address data. */
(function(root,factory){const api=factory();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.LW=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
'use strict';
const allowed=new Set(['Ordinary sealed goods']);
const blocked={
 'Shelf-stable groceries':'Food excluded from initial whitelist, pending specialist review.',
 'Perishable groceries':'Temperature-controlled food excluded. Refer to retailer/carrier; do not redistribute.',
 'Age-restricted goods':'Restricted category. Direct carrier-approved age/ID process only.',
 'Chef knives':'Knife delivery requires specialist direct verification; excluded.',
 'Medicine':'Medicines excluded pending specialist review.',
 'High-value or hazardous':'Out of proposed risk limits; no acceptance.',
 'Unknown contents':'Eligibility cannot be established. Refuse and refer.',
};
const statusLabels={new:'Awaiting request',offered:'Offered',approved:'Ready for handover',held:'Handed over',collected:'Collected',exception:'Exception',recovery:'Carrier recovery',returned:'Returned',refused:'Refused',cancelled:'Cancelled'};
const roleLabels={recipient:'Recipient',keeper:'Keeper',carrier:'Carrier',admin:'Admin'};
const categories=['Ordinary sealed goods',...Object.keys(blocked)];
function ev(p,actor,action){p.events.push({actor,action,at:new Date().toISOString()})}
function makeParcel(id,name,category,status='new'){return{id,name,category,status,carrier:'Demo carrier',consent:false,authorised:false,accepted:false,keeper:'Keeper A (fictional)',window:'Tomorrow, 10:00–12:00',code:'2468',events:[],reason:'',reward:0,overdue:false}}
function seed(){const p=makeParcel('LW-104','Book order','Ordinary sealed goods','held');p.consent=p.authorised=p.accepted=true;ev(p,'Recipient','Nominated fictional Keeper A');ev(p,'Carrier','Confirmed category and authorised route');ev(p,'Keeper','Accepted the offer');ev(p,'Carrier','Recorded direct handover');const q=makeParcel('LW-105','Clothing order','Ordinary sealed goods');const r=makeParcel('LW-106','Grocery bag left at wrong door','Perishable groceries','exception');r.reason='Unsolicited delivery — not accepted custody';ev(r,'Recipient','Reported a wrong-door delivery without accepting custody');return{version:1,parcels:[p,q,r],available:true,capacity:2,preference:'Ask me every time',notify:true,role:'recipient',next:107,feedback:[]}}
function requirement(ok,msg){if(!ok)throw new Error(msg)}
function find(s,id){const p=s.parcels.find(x=>x.id===id);requirement(p,'Unknown fictional parcel.');return p}
function heldCount(s){return s.parcels.filter(x=>x.status==='held'||(['exception','recovery'].includes(x.status)&&x.accepted)).length}
function eligible(p){return allowed.has(p.category)}
function issue(s,id,role,action,extra={}){
 const p=find(s,id);const actor=roleLabels[role];requirement(actor,'Unknown demo role.');
 if(action==='nominate'){requirement(role==='recipient'&&p.status==='new','Recipient request not available.');requirement(eligible(p),'Category not eligible. Report to carrier.');p.consent=true;p.status='offered';ev(p,actor,'Nominated Keeper A and consented to this parcel');}
 else if(action==='authorize'){requirement(role==='carrier'&&p.status==='offered'&&p.consent,'Consent and open offer required.');requirement(eligible(p),'Category excluded.');requirement(extra.checked===true,'Confirm simulated category and route checks.');p.authorised=true;ev(p,actor,'Confirmed eligible category and authorised simulated route');if(p.accepted)p.status='approved';}
 else if(action==='accept'){requirement(role==='keeper'&&p.status==='offered'&&p.consent,'Open recipient-consented offer required.');requirement(eligible(p),'Category excluded.');requirement(s.available,'Keeper is unavailable.');requirement(s.parcels.filter(x=>x.accepted&&['offered','approved','held','exception','recovery'].includes(x.status)).length<s.capacity,'Keeper at capacity.');requirement(extra.checked===true,'Explicit voluntary acceptance required.');p.accepted=true;ev(p,actor,'Explicitly accepted fictional parcel offer');if(p.authorised)p.status='approved';}
 else if(action==='refuse'){requirement(role==='keeper'&&['offered','approved'].includes(p.status),'No offer to refuse.');p.status='refused';p.accepted=false;ev(p,actor,'Refused offer; carrier fallback required');}
 else if(action==='cancel'){requirement(role==='recipient'&&['offered','approved'].includes(p.status),'Only a pre-handover request can be cancelled.');p.status='cancelled';p.accepted=false;ev(p,actor,'Cancelled nomination before custody');}
 else if(action==='handover'){requirement(role==='carrier'&&p.status==='approved','Three approvals required before handover.');requirement(p.consent&&p.authorised&&p.accepted&&eligible(p),'Missing required consent, category or authorisation.');requirement(s.available&&heldCount(s)<s.capacity,'Keeper unavailable or at holding capacity.');requirement(extra.checked===true,'Confirm direct dual-evidence handover.');p.status='held';ev(p,actor,'Simulated direct physical handover acknowledged by driver and Keeper');}
 else if(action==='collect'){requirement(role==='keeper'&&p.status==='held','Parcel not available to collect.');requirement(extra.code===p.code,'Incorrect fictional collection code. No parcel released.');requirement(extra.checked===true,'Confirm simulated recipient entitlement and physical release.');p.status='collected';p.reward=0.0;ev(p,actor,'Simulated entitlement verified and collection completed; reward not payable');}
 else if(action==='report'){requirement(['recipient','keeper','carrier','admin'].includes(role),'Role cannot report.');requirement(!['collected','returned','refused','cancelled','exception','recovery'].includes(p.status),'Closed/already exception event cannot be reopened here.');requirement(['Wrong-door / unsolicited','Damaged parcel','Uncertain category','Wrong collection claimant','Uncollected / missed deadline','Safety incident'].includes(extra.reason),'Select an exception reason.');const wasHeld=p.status==='held';p.status='exception';p.reason=extra.reason;p.overdue=extra.reason==='Uncollected / missed deadline';ev(p,actor,'Reported '+extra.reason+(wasHeld?' during recorded custody':' before accepted custody'));if(!wasHeld)p.accepted=false;}
 else if(action==='recover'){requirement(role==='carrier'&&['exception','held'].includes(p.status),'Carrier recovery not available.');if(p.status==='held'){p.reason='Collection window missed — recovery';p.overdue=true;}p.status='recovery';ev(p,actor,'Carrier recovery queued in simulation; no resident redistribution');}
 else if(action==='return'){requirement(role==='carrier'&&p.status==='recovery','Carrier recovery must be queued.');requirement(extra.checked===true,'Confirm fictional carrier recovery evidence.');p.status='returned';p.accepted=false;ev(p,actor,'Simulated carrier recovery closed and custody ended');}
 else throw new Error('Unknown action.');
 return p;
}
function add(s,category){requirement(categories.includes(category),'Choose a demo category.');const p=makeParcel('LW-'+s.next++,'Example: '+category,category);if(!eligible(p)){p.status='exception';p.reason=blocked[category];ev(p,'System','Excluded category; carrier/retailer exception route');}else ev(p,'System','Fictional ordinary parcel created for consent simulation');s.parcels.unshift(p);return p}
function metrics(s){return{active:s.parcels.filter(p=>['new','offered','approved','held'].includes(p.status)).length,held:s.parcels.filter(p=>p.status==='held').length,closed:s.parcels.filter(p=>['collected','returned','refused','cancelled'].includes(p.status)).length,exceptions:s.parcels.filter(p=>['exception','recovery'].includes(p.status)).length,events:s.parcels.reduce((n,p)=>n+p.events.length,0)}}
return{seed,issue,add,eligible,blocked,statusLabels,roleLabels,categories,metrics,heldCount,find};
});
