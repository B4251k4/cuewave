let serial=Promise.resolve();
const config=()=>chrome.storage.local.get(['base','token','pin']);
function endpoint(base){const u=new URL(base);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use http://127.0.0.1:3080 or :3081');return u.origin;}
async function push(c,body){if(!c.token||!c.base)return;const r=await fetch(endpoint(c.base)+'/api/browser/feed',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.token},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('CueWave HTTP '+r.status);}
async function inject(tab){const u=new URL(tab.url);if(!['https:','http:'].includes(u.protocol))throw Error('Select a normal website');await chrome.scripting.executeScript({target:{tabId:tab.id},files:['reader.js']});}
async function restore(){const c=await config();if(!c.pin)return;const tabs=await chrome.tabs.query({});let tab=tabs.find(t=>t.id===c.pin.id&&t.url===c.pin.url);if(!tab){const matches=tabs.filter(t=>t.url===c.pin.url);if(matches.length!==1)return;tab=matches[0];await chrome.storage.local.set({pin:{id:tab.id,url:tab.url}});}await inject(tab);}
chrome.runtime.onStartup.addListener(()=>restore().catch(()=>{}));
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='complete')config().then(c=>{if(c.pin?.id===id)return chrome.tabs.get(id).then(inject);if(c.pin)return restore();}).catch(()=>{});});
chrome.tabs.onRemoved.addListener(id=>{config().then(async c=>{if(c.pin?.id===id)await push(c,{track:null,tab:'Pinned tab closed / A kijelölt lap bezárva'});}).catch(()=>{});});
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 // Content pages can only report their own metadata. Pairing and selection require our popup.
 if(message?.type==='frame'){
  if(!sender.tab||sender.frameId!==0)return;
  serial=serial.catch(()=>{}).then(async()=>{const c=await config();if(c.pin?.id!==sender.tab.id)return {ignored:true};if(message.url!==sender.tab.url)return {ignored:true};
   if(c.pin.url!==message.url)await chrome.storage.local.set({pin:{id:sender.tab.id,url:message.url}});
   await push(c,{track:message.track,tab:message.tab});await chrome.storage.session.set({lastOK:Date.now(),error:''});return {ok:true};
  });serial.then(reply,async e=>{await chrome.storage.session.set({error:e.message});reply({error:e.message});});return true;
 }
 if(sender.tab||sender.url!==chrome.runtime.getURL('popup.html'))return;
 (async()=>{
  if(message.type==='connect'){
   const base=endpoint(message.base),token=String(message.token||'').trim();if(!/^[a-f0-9]{48}$/.test(token))throw Error('Invalid pairing key / Hibás párosítási kulcs');
   // Verification does not change the current playback or the existing pairing on failure.
   const r=await fetch(base+'/api/browser/feed',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({probe:true}),signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('CueWave HTTP '+r.status);
   await chrome.storage.local.set({base,token});await restore();return {ok:true};
  }
  if(message.type==='pin'){const tab=await chrome.tabs.get(message.id),c=await config();if(!c.token)throw Error('Pair CueWave first / Előbb párosítsd a CueWave-et');await inject(tab);await chrome.storage.local.set({pin:{id:tab.id,url:tab.url}});await push(c,{track:null,tab:tab.title||''});return {ok:true};}
  if(message.type==='unpin'){const c=await config();await chrome.storage.local.remove('pin');await push(c,{track:null,tab:''});return {ok:true};}
  throw Error('Unknown action');
 })().then(reply,e=>reply({error:e.message}));return true;
});
restore().catch(()=>{});
