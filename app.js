import { clock, defaults, meals, money, parseTime, scenarios } from './data.js';
import { activeReservation, advanceTime, assignRider, availableOffers, changeOrder, createRequest, decline, feedback, getCluster, getMeal, getOpportunities, initialState, log, pay, publishOffer, recordExisting, release, reserve, settleRefund, ticket, validateRequest, withdraw } from './engine.js';
import { demoDiscovery } from './discovery.js';
import { activity, checkoutDialog, home, howDialog, offerDialog, profileDialog, requestPage } from './student.js';
import { defaultForecast, defaultPilot, demoDialog, insightsPage, merchantPage, operationsPage, opportunityDialog, refreshForecast, refreshPilot, termsDialog } from './staff.js';
import { button, callout, esc, field, icon, option } from './ui.js';

const storageKey='demanddrop-prototype-v1';
const header=document.querySelector('#header');
const main=document.querySelector('#main');
const dialog=document.querySelector('#dialog');
const announcement=document.querySelector('#announcement');
const routes=['student','request','activity','merchant','operations','insights'];
const roles=[['student','Student','student'],['merchant','Merchant','store'],['operations','Operations','truck'],['insights','Insights','chart']];
let state=loadState();
let view=readRoute();
let insight='funnel';
let assumptions={...defaultForecast};
let pilot={...defaultPilot};
let draft=profileDraft();
let editId=null;
let discovery=null;
let natural='';
let dialogType='';
let toastTimeout;

function loadState() {
  try {
    const parsed=JSON.parse(localStorage.getItem(storageKey));
    if (parsed?.version===1 && Array.isArray(parsed.requests) && Array.isArray(parsed.reservations)) return parsed;
  } catch {}
  return initialState();
}
function saveState(updated) {
  try { localStorage.setItem(storageKey,JSON.stringify(updated)); } catch {}
  state=updated;
}
function readRoute() {
  const path=location.hash.slice(1);
  return routes.includes(path)?path:'student';
}
async function commit(mutation) {
  const apply=()=>{
    const working=structuredClone(localStorageAvailable() ? loadState() : state);
    const result=mutation(working);
    saveState(result?.version===1?result:working);
    return result;
  };
  return navigator.locks?.request ? navigator.locks.request(storageKey,apply):apply();
}
function localStorageAvailable() {
  try {return localStorage.getItem(storageKey)!==null;} catch {return false;}
}
window.addEventListener('storage',event=>{
  if (event.key!==storageKey) return;
  state=loadState();
  render({restore:true});
});
window.addEventListener('hashchange',()=>{
  const next=readRoute();
  if (next!==view) {view=next; render({focus:true});}
});

function profileDraft() {
  const profile=state.profile;
  const meal=profile.diet==='jain'?'jain':profile.diet==='chicken'?'chicken':'thali';
  return {...defaults,cluster:profile.cluster,diet:profile.diet,budget:profile.budget,meal,mode:meal==='chicken'?'delivery':'pickup'};
}
function renderHeader() {
  const active=['student','request','activity'].includes(view)?'student':view;
  header.innerHTML=`<div class="header-inner shell">
    <a class="brand" href="#student" data-action="home" aria-label="DemandDrop student home"><span class="brand-mark">${icon('bolt')}</span><span><strong>DemandDrop<span>.</span></strong><small>CAMPUS MEALS</small></span></a>
    <nav class="role-nav" aria-label="Prototype workspaces">${roles.map(([id,label,glyph])=>`<a href="#${id}" data-action="role" data-id="${id}" ${active===id?'aria-current="page"':''}>${icon(glyph)}<span>${label}</span></a>`).join('')}</nav>
    <div class="header-tools"><button class="btn demo-button" type="button" data-action="demo">${icon('flask')} <span>Demo controls</span></button><button type="button" class="profile-button" aria-label="Student preferences" title="Student preferences" data-action="profile">S</button></div>
  </div>`;
}
function render({focus=false,restore=false}={}) {
  const focused=restore&&document.activeElement?.dataset?.action;
  const focusId=restore&&document.activeElement?.dataset?.id;
  renderHeader();
  const pages={student:()=>home(state),request:()=>requestPage(draft,discovery,state,editId),activity:()=>activity(state),merchant:()=>merchantPage(state),operations:()=>operationsPage(state),insights:()=>insightsPage(state,insight,assumptions,pilot)};
  main.innerHTML=pages[view]();
  if (view==='request') {
    const input=document.querySelector('#natural');
    if (input) input.value=natural;
  }
  if (focus) main.focus({preventScroll:true});
  else if (focused && !dialog.open) {
    const replacement=[...document.querySelectorAll('[data-action]')].find(item=>item.dataset.action===focused&&item.dataset.id===focusId);
    replacement?.focus({preventScroll:true});
  }
}
function navigate(next) {
  view=next;
  if (readRoute()!==next) location.hash=next;
  render({focus:true});
  window.scrollTo(0,0);
}
function showEditor(form=profileDraft(),id=null) {
  closeDialog();
  draft={...form,day:form.day===0 && state.now>=form.deadline ? 1 : form.day};
  discovery=null;
  editId=id;
  natural='';
  navigate('request');
}
function toast(message,error=false) {
  window.clearTimeout(toastTimeout);
  if (error && dialog.open) {
    const wrapper=dialog.querySelector('.dialog-main');
    wrapper.querySelector('.dialog-error')?.remove();
    const alert=document.createElement('p');
    alert.className='dialog-error';
    alert.setAttribute('role','alert');
    alert.textContent=message;
    wrapper.prepend(alert);
    alert.scrollIntoView({block:'nearest'});
  }
  announcement.textContent=message;
  announcement.className=`toast visible ${error?'error':''}`;
  toastTimeout=window.setTimeout(()=>announcement.classList.remove('visible'),4500);
}
function openDialog(name,title,body) {
  dialogType=name;
  dialog.innerHTML=`<div class="dialog-header"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="close-button" data-action="close" aria-label="Close dialog">${icon('x')}</button></div><div class="dialog-main">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('.close-button').focus();
}
function closeDialog() {
  if (dialog.open) dialog.close();
  dialogType='';
}
function showDemo() {openDialog('demo','Demo controls',demoDialog(state));}
function showTerms() {openDialog('terms','Merchant standing terms',termsDialog(state));}
function captureDraft(form) {
  const data=Object.fromEntries(new FormData(form));
  const {natural:note,...inputs}=data;
  natural=note??'';
  for (const time of ['from','to','deadline']) inputs[time]=parseTime(inputs[time]);
  for (const number of ['budget','day']) inputs[number]=Number(inputs[number]);
  return inputs;
}
function refreshDiscovery(next) {
  discovery=next;
  render();
  const result=document.querySelector('#discovery');
  result?.focus();
}
function alignDefaults(form,mealId) {
  const meal=getMeal(mealId);
  const schedule={
    thali:{mode:'pickup',from:1155,to:1170,deadline:1050,budget:110},
    chicken:{mode:'delivery',from:1160,to:1180,deadline:1050,budget:125},
    jain:{mode:'pickup',from:1140,to:1160,deadline:950,budget:155},
    roll:{mode:'either',from:960,to:980,deadline:940,budget:105},
  };
  return {...form,...schedule[mealId],meal:mealId,diet:meal.diet,occasion:meal.occasion};
}

function parseQuickFill() {
  const form=document.querySelector('#request-form');
  const current=captureDraft(form);
  const note=natural.toLowerCase();
  if (!note.trim()) throw new Error('Enter a short meal description to use quick fill.');
  let result={...current};
  if (/jain/.test(note)) result=alignDefaults(result,'jain');
  else if (/chicken|bowl/.test(note)) result=alignDefaults(result,'chicken');
  else if (/roll|snack/.test(note)) result=alignDefaults(result,'roll');
  else if (/thali|veg/.test(note)) result=alignDefaults(result,'thali');
  const budget=note.match(/(?:₹|rs\.?\s*|under\s+|budget(?: of)?\s+)(\d{2,3})(?!\d)/);
  if (budget) result.budget=Number(budget[1]);
  const time=note.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (time && Number(time[1])>=1 && Number(time[1])<=12 && Number(time[2]??0)<60) {
    const minutes=(Number(time[1])%12+(time[3]==='pm'?12:0))*60+Number(time[2]??0);
    result.from=Math.max(0,minutes-10);
    result.to=Math.min(1439,minutes+10);
    result.deadline=Math.max(0,minutes-60);
  }
  if (/tomorrow/.test(note)) result.day=1;
  if (/collect|pickup|pick up/.test(note)) result.mode='pickup';
  else if (/deliver/.test(note)) result.mode='delivery';
  draft=result;
  discovery=null;
  render();
  document.querySelector('#natural')?.focus();
  toast('Review the filled details, then check existing meals.');
}
function setMealFields(event) {
  if (!event.target.closest('#request-form')) return;
  const name=event.target.name;
  if (name==='natural') return;
  draft=captureDraft(event.target.form);
  if (name==='budget' || name==='restrictions') return;
  if (name==='occasion' || name==='meal') {
    const mealId=name==='occasion'?meals.find(meal=>meal.occasion===draft.occasion).id:draft.meal;
    const updated=alignDefaults(draft,mealId);
    draft={...updated,budget:draft.budget};
    discovery=null;
    render();
    document.querySelector(`#request-form [name="${name}"]`)?.focus();
  } else if (discovery) {
    discovery=null;
    document.querySelector('#discovery')?.remove();
  }
}
document.addEventListener('change',setMealFields);
document.addEventListener('input',event=>{
  if (event.target.closest('#request-form') && event.target.name!=='natural' && discovery) {
    discovery=null;
    document.querySelector('#discovery')?.remove();
  }
  if (event.target.closest('#pilot-form') && event.target.validity.valid && event.target.value!=='') {
    pilot[event.target.name]=event.target.type==='number'?Number(event.target.value):event.target.value;
    document.querySelector('#pilot-stats').innerHTML=refreshPilot(pilot);
  }
  if (event.target.closest('#forecast-form') && event.target.validity.valid && event.target.value!=='') {
    assumptions[event.target.name]=Number(event.target.value);
    document.querySelector('#forecast-stats').innerHTML=refreshForecast(assumptions);
  }
});
dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  runAction('close',{},null).catch(error=>toast(error.message,true));
});
document.addEventListener('click',event=>{
  const control=event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  if (control.tagName==='A' && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
  event.preventDefault();
  runAction(control.dataset.action,control.dataset,control).catch(error=>toast(error.message,true));
});

function requireMatchForOffer(offerId) {
  const offer=state.offers.find(item=>item.id===offerId);
  const request=state.requests.find(item=>item.student==='student'&&availableOffers(state,item).includes(offer));
  if (!request) throw new Error('This offer is no longer available.');
  return {offer,request};
}
function confirmDialog(name,heading,copy,action,id,label) {
  openDialog(name,heading,`<p class="dialog-copy">${esc(copy)}</p><div class="actions dialog-actions">${button(label,action,{id,kind:'primary'})}${button('Go back','close',{kind:'text'})}</div>`);
}
async function advanceDemo(amount) {
  await commit(current=>advanceTime(current,amount));
  if (view==='request') discovery=null;
  render();
  showDemo();
  toast(`Demo clock advanced to ${clock(state.now)} IST.`);
}
async function runAction(action,{id,request}={},control) {
  switch (action) {
    case 'home': closeDialog(); navigate('student'); break;
    case 'role': closeDialog(); navigate(id); break;
    case 'activity': closeDialog(); navigate('activity'); break;
    case 'demo': {
      if (dialogType==='checkout') await commit(current=>release(current));
      showDemo(); break;
    }
    case 'profile': openDialog('profile','Student preferences',profileDialog(state)); break;
    case 'how': openDialog('how','How DemandDrop works',howDialog()); break;
    case 'new': showEditor(); break;
    case 'sample': showEditor(alignDefaults(profileDraft(),id)); break;
    case 'parse': parseQuickFill(); break;
    case 'edit':
    case 'repeat': {
      const item=state.requests.find(req=>req.id===id && req.student==='student');
      if (!item) throw new Error('This request is no longer available.');
      const form=Object.fromEntries(Object.keys(defaults).map(key=>[key,item[key]]));
      showEditor(form,action==='edit'?id:null); break;
    }
    case 'submit-request': {
      if (discovery?.status!=='unmet') throw new Error('Check existing options again.');
      const created=await commit(current=>createRequest(current,draft,discovery.status,'student',editId));
      discovery=null; editId=null;
      navigate('activity'); toast(`${created.id} is matching nearby requests.`); break;
    }
    case 'existing-choice': {
      await commit(current=>recordExisting(current,id,draft));
      openDialog('existing','Standard ordering handoff',callout('check','Existing meal selected','The ordinary Swiggy ordering journey would continue from this point. The demo has recorded an existing-supply match.','success')); break;
    }
    case 'offer': {
      const items=requireMatchForOffer(id);
      openDialog('offer','Review your meal offer',offerDialog(state,items.offer,items.request)); break;
    }
    case 'decline': await commit(current=>decline(current,id));closeDialog();render();toast('Offer declined.');break;
    case 'reserve': {
      await commit(current=>reserve(current,id,request));
      openDialog('checkout','Demo checkout',checkoutDialog(state,state.offers.find(item=>item.id===id))); break;
    }
    case 'pay':
    case 'fail-pay': {
      const order=await commit(current=>pay(current,id,'student',action==='pay'));
      if (!order) {
        const items=requireMatchForOffer(id);
        render();
        openDialog('offer','Payment failed · Try again',`${callout('alert','Capacity released','No demo payment was taken. Reopen checkout if a meal remains available.','warning')}${offerDialog(state,items.offer,items.request)}`);
        toast('Test payment failed. The checkout hold was released.',true);
      } else {
        closeDialog(); navigate('activity'); toast(`Order ${order.id} confirmed.`);
      }
      break;
    }
    case 'close': {
      if (dialogType==='checkout') {await commit(current=>release(current));render();}
      closeDialog(); break;
    }
    case 'withdraw-confirm': confirmDialog('confirm','Withdraw this request?','Its checkout hold will be released and it will stop contributing to merchant demand.','withdraw',id,'Withdraw request'); break;
    case 'withdraw': await commit(current=>withdraw(current,id)); closeDialog(); render(); toast('Request withdrawn.'); break;
    case 'terms': showTerms(); break;
    case 'opportunity': {
      const item=getOpportunities(state).find(option=>option.key===id);
      if (!item) throw new Error('This opportunity is no longer available.');
      openDialog('opportunity','Review merchant offer',opportunityDialog(item)); break;
    }
    case 'pause-offer':
      await commit(current=>{
        const offer=current.offers.find(item=>item.id===id);
        if (!offer) throw new Error('Offer not found.');
        offer.paused=!offer.paused;
        if (offer.paused) current.reservations=current.reservations.filter(item=>item.offerId!==id);
        log(current,offer.paused?'Offer paused':'Offer resumed',id);
      }); render({restore:true}); toast('Offer availability updated.'); break;
    case 'pause-merchant':
      await commit(current=>{
        const isPaused=current.settings.paused.includes(id);
        current.settings.paused=isPaused?current.settings.paused.filter(item=>item!==id):[...current.settings.paused,id];
        if (!isPaused) current.reservations=current.reservations.filter(item=>!current.offers.some(offer=>offer.id===item.offerId&&offer.merchantId===id));
        log(current,isPaused?'Merchant resumed':'Merchant paused',id);
      }); render(); showTerms(); toast('Merchant availability updated.'); break;
    case 'toggle-auto':
      await commit(current=>{current.settings.auto=!current.settings.auto;advanceTime(current,0);});
      render();showTerms();toast(state.settings.auto?'Standing terms enabled.':'Standing terms require manual review.');break;
    case 'assign': await commit(current=>assignRider(current,id)); render({restore:true}); toast('Demo delivery partner assigned.');break;
    case 'advance-order': await commit(current=>changeOrder(current,id,'next')); render({restore:true}); toast('Order status updated.');break;
    case 'delay': await commit(current=>changeOrder(current,id,'delay')); render({restore:true}); toast('Delay reported. Student tracking updated.');break;
    case 'verify':
      openDialog('verify','Verify individual handover',`<form id="handover-form" data-id="${esc(id)}">${field('Handover code','<input name="code" required pattern="[0-9]{4,6}" inputmode="numeric" autocomplete="off">','Find the demo code in the student order.')}${button('Confirm handover','',{type:'submit',kind:'primary',glyph:'check'})}</form>`); break;
    case 'cancel-confirm':
      confirmDialog('confirm','Cancel this accepted order?','Use this only for a fulfilment exception. The prototype will initiate a demo refund.','cancel',id,'Cancel and refund'); break;
    case 'cancel': await commit(current=>changeOrder(current,id,'cancel'));closeDialog();render();toast('Order cancelled. Demo refund initiated.');break;
    case 'refund': await commit(current=>settleRefund(current,id));render();toast('Demo refund completed.');break;
    case 'support':
      openDialog('support','Report an order issue',`<form id="support-form" data-id="${esc(id)}">${field('What happened?','<textarea name="reason" minlength="3" maxlength="250" required placeholder="Describe the issue without personal details"></textarea>')}${button('Send support ticket','',{type:'submit',kind:'primary',glyph:'arrow'})}</form>`);break;
    case 'rate':
      openDialog('rate','Rate this meal',`<form id="rate-form" data-id="${esc(id)}">${field('Overall experience',`<select name="score">${[5,4,3,2,1].map(n=>option(n,`${n} / 5`,state.feedback.find(item=>item.orderId===id)?.score??5)).join('')}</select>`)}${button('Save rating','',{type:'submit',kind:'primary',glyph:'check'})}</form>`);break;
    case 'resolve':
      await commit(current=>{const item=current.cases.find(entry=>entry.id===id);if (item) item.resolved=true; log(current,'Support resolved',id);});render();toast('Ticket resolved.');break;
    case 'insight': insight=id;render({restore:true});break;
    case 'reset-pilot': pilot={...defaultPilot};render({restore:true});break;
    case 'reset-forecast': assumptions={...defaultForecast};render({restore:true});break;
    case 'time': await advanceDemo(Number(id));break;
    case 'deadline': {
      const upcoming=[
        ...state.requests.filter(item=>item.student==='student'&&!item.withdrawn).map(item=>item.day*1440+item.deadline),
        ...state.offers.map(item=>item.closesAt),
      ].filter(time=>time>state.now);
      if (!upcoming.length) throw new Error('There is no upcoming student decision or offer cutoff.');
      await advanceDemo(Math.min(...upcoming)-state.now);break;
    }
    case 'toggle-outage':
    case 'restore-mcp': {
      await commit(current=>{current.settings.mcpOffline=action==='restore-mcp'?false:!current.settings.mcpOffline;});
      discovery=null;render();
      if (dialog.open) showDemo();
      toast(state.settings.mcpOffline?'Demo discovery outage enabled.':'Demo catalogue restored. Run the menu check again.');break;
    }
    case 'scenario': {
      const scenario=scenarios.find(item=>item.id===id);
      if (!scenario) throw new Error('Scenario unavailable.');
      await commit(()=>initialState(id));
      if (id==='underfill') {closeDialog();navigate('merchant');}
      else if (id==='capacity'||id==='payment') {closeDialog();navigate('activity');}
      else showEditor(scenario.form);
      toast(`${scenario.name} loaded.`);break;
    }
    case 'reset-confirm':
      confirmDialog('confirm','Reset the demo?','This clears the current browser’s requests, orders and support tickets.','reset','success','Reset session');break;
    case 'reset': await commit(()=>initialState());discovery=null;editId=null;assumptions={...defaultForecast};pilot={...defaultPilot};closeDialog();navigate('student');toast('Demo reset.');break;
    default: if (control) throw new Error('This action is unavailable.');
  }
}

document.addEventListener('submit',event=>{
  const form=event.target;
  if (!form.id) return;
  event.preventDefault();
  submitForm(form).catch(error=>toast(error.message,true));
});
async function submitForm(form) {
  const data=new FormData(form);
  const id=form.dataset.id;
  if (form.id==='request-form') {
    draft=captureDraft(form);
    const result=await commit(current=>{
      validateRequest(current,draft);
      const found=demoDiscovery(draft,current);
      current.searches.unshift({when:current.now,tool:found.tool,query:found.query,status:found.status,source:found.source});
      log(current,'Menu discovery',found.status);
      return found;
    });
    refreshDiscovery(result);
    return;
  }
  switch(form.id) {
    case 'publish-form':
      await commit(current=>publishOffer(current,id,Number(data.get('capacity'))));
      toast('Offer published to eligible student requests.');break;
    case 'handover-form':
      await commit(current=>changeOrder(current,id,'next',String(data.get('code'))));
      toast('Handover verified. Order complete.');break;
    case 'support-form': await commit(current=>ticket(current,id,String(data.get('reason'))));toast('Support ticket opened.');break;
    case 'rate-form': await commit(current=>feedback(current,id,Number(data.get('score'))));toast('Meal rating saved.');break;
    case 'profile-form':
      await commit(current=>{current.profile={...current.profile,cluster:String(data.get('cluster')),budget:Number(data.get('budget')),diet:String(data.get('diet'))};});
      toast('Student preferences saved.');break;
    default: return;
  }
  closeDialog();render({restore:true});
}

render();
