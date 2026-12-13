import {recommendedCanvas} from '/obs-canvas.js';
import {setLanguage,t,getLanguage} from '/i18n.js';
import {localeOf} from '/languages.js';
const $=s=>document.querySelector(s);let admin,settings,clientSaveTimer,clientDirty=false,clientSave=Promise.resolve(),addressSave=Promise.resolve(),addressDirty=false,saveTimer,saveSequence=0,savedSequence=0,toastTimer,previewMetrics,statusTimer,shuttingDown=false,obsDraft=[],obsSavedRules='',obsSceneSignature='',mediaSignature='';
function toast(text){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,5000);}
async function api(p,b){const r=await fetch(p,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),keepalive:['/api/spotify-config','/api/overlay-address'].includes(p)});const d=await r.json();if(!r.ok)throw Error(d.error||'Kapcsolódási hiba');return d;}
const skins=[['compact','Compact'],['boxy','Boxy'],['gallery','Gallery'],['minimal','Minimal'],['macos','Desktop Window'],['shell','Shell'],['discord','Chat Card'],['broadcast','Broadcast'],['neon','Neon'],['vinyl-stage','Vinyl Stage'],['cassette','Cassette'],['retroamp','RetroAmp'],['pixel-deck','Pixel Deck'],['studio-rack','Studio Rack'],["night-drive","Night Drive"],["night-drive-compact","Night Drive Compact"],["apex","Apex"],["apex-compact","Apex Compact"],["neon-district","Neon District"],["neon-district-compact","Neon District Compact"],["vice-radio","Vice Radio"],["vice-radio-compact","Vice Radio Compact"],["matchday","Matchday"],["matchday-compact","Matchday Compact"]];
const animations=[['original','Eredeti'],['fade','Áttűnés'],['left','Csúszás balról / balra'],['right','Csúszás jobbról / jobbra'],['top','Csúszás fentről / felfelé'],['bottom','Csúszás lentről / lefelé'],['grow','Növekedés'],['shrink','Zsugorodás'],['swing-left','Fordulás balra'],['swing-right','Fordulás jobbra'],['tilt-left','Billenés balra'],['tilt-right','Billenés jobbra']];
function choice(container,key,items,draw=false){for(const [v,label]of items){const b=document.createElement('button');b.type='button';b.dataset.value=v;b.setAttribute('aria-pressed',String(settings[key]===v));b.className=(draw?'skin-option ':'')+(settings[key]===v?'selected':'');if(draw)b.innerHTML='<span><div class="skin-drawing draw-'+v+'"><i></i><b></b><em></em></div></span>';b.append(document.createTextNode(label));b.onclick=()=>{settings[key]=v;for(const x of container.children){x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b));}scheduleSave();};container.append(b);}}
function swatches(){const c=$('#swatches');c.replaceChildren();for(const color of ['#52d6b4','#64b6e6','#7779da','#bf85d7','#ea96aa','#e9b46a','#d9dbe0']){let b=document.createElement('button');b.className='swatch'+(settings.tint===color?' selected':'');b.style.background=color;b.setAttribute('aria-label','Szín: '+color);b.setAttribute('aria-pressed',String(settings.tint===color));b.textContent=settings.tint===color?'✓':'';b.onclick=()=>{settings.tint=color;swatches();scheduleSave();};c.append(b);}let custom=document.createElement('input');custom.type='color';custom.value=settings.tint;custom.setAttribute('aria-label','Egyéni kiemelőszín');custom.oninput=()=>{settings.tint=custom.value;scheduleSave();};custom.onchange=swatches;c.append(custom);}
function scheduleSave(){saveSequence++;$('#save-state').textContent='• Mentés…';clearTimeout(saveTimer);saveTimer=setTimeout(flushSave,250);syncDependencies();scale();}
let saving=false;
async function flushSave(){if(saving)return;saving=true;const sequence=saveSequence;try{await api('/api/settings',settings);savedSequence=sequence;if(sequence===saveSequence)$('#save-state').textContent='✓ Minden változás mentve';}catch(e){$('#save-state').textContent='⚠ A mentés nem sikerült';toast(e.message);}finally{saving=false;if(sequence!==saveSequence)flushSave();}}
function updateURL(){const address=admin.overlayAddress,url=address+'/widget?key='+admin.key;$('#obs-url').value=url;$('#open-overlay').href=url;
 const hostname=new URL(address).hostname;$('#address-warning').hidden=[...admin.ips,admin.hostname,'127.0.0.1','localhost'].some(v=>v?.toLowerCase()===hostname);
}
function applyAddress(d){
 admin.overlayAddress=d.overlayAddress;admin.overlayAddressRevision=d.overlayAddressRevision;admin.overlayAddressUpdatedAt=d.overlayAddressUpdatedAt;
 if(![...$('#address').options].some(o=>o.value===d.overlayAddress)){const o=document.createElement('option');o.value=d.overlayAddress;o.textContent=t('Mentett cím · ')+d.overlayAddress;$('#address').append(o);}
 $('#address').value=d.overlayAddress;addressDirty=false;$('#address-save-state').textContent='Szervercím mentve a szerveren.';updateURL();
}
function saveAddress(){const address=$('#address').value;addressDirty=true;$('#address-save-state').textContent='Szervercím mentése…';
 const operation=addressSave.catch(()=>{}).then(async()=>{const result=await api('/api/overlay-address',{address,revision:admin.overlayAddressRevision});admin.overlayAddress=result.address;admin.overlayAddressRevision=result.revision;admin.overlayAddressUpdatedAt=result.updatedAt;updateURL();if($('#address').value===address){addressDirty=false;$('#address-save-state').textContent='Szervercím mentve a szerveren.';}}).catch(async e=>{try{applyAddress(await api('/api/admin'));}catch{}$('#address-save-state').textContent='A szervercím mentése nem sikerült.';toast(e.message);throw e;});addressSave=operation;return operation;
}
function saveClientId(){clearTimeout(clientSaveTimer);const clientId=$('#client-id').value.trim();
 if(clientId!==''&&!/^[a-z0-9]{32}$/i.test(clientId)){const error=Error(t('Érvényes Spotify Client ID szükséges.'));$('#client-save-state').textContent=error.message;return Promise.reject(error);}
 const operation=clientSave.catch(()=>{}).then(async()=>{await api('/api/spotify-config',{clientId});if($('#client-id').value.trim()===clientId){clientDirty=false;$('#client-save-state').textContent='Client ID mentve a szerveren.';}}).catch(e=>{$('#client-save-state').textContent='A Client ID mentése nem sikerült.';throw e;});clientSave=operation;return operation;
}
function scale(){if(!settings)return;const w=$('#preview-stage').clientWidth,caps={gallery:270,discord:480,macos:520,shell:600};const pw=previewMetrics?.width||Math.min(settings.width,caps[settings.skin]||1200),ph=previewMetrics?.height||(settings.skin==='gallery'?470:150);const zoom=Math.max(.05,Math.min((w-40)/(pw+72),($('#preview-stage').clientHeight-48)/(ph+72),1));$('#preview').style.transform='scale('+zoom+')';$('#preview-scale').textContent=Math.round(zoom*100)+'%';const canvas=previewMetrics?.canvas;$('#obs-width').textContent=canvas?canvas.width:'…';$('#obs-height').textContent=canvas?canvas.height:'…';}
function syncDependencies(){$('#hideDelay').disabled=!settings.hidePause;$('#visibleSeconds').disabled=!settings.changeOnly;}
function status(d){
 if(updatingFrom&&d.version&&d.version!==updatingFrom){location.reload();return;}
 if(d.update)renderUpdate(d.update);
 if(!addressDirty&&d.overlayAddressRevision!==admin.overlayAddressRevision)applyAddress(d);
 if(d.language&&d.language!==getLanguage())setLanguage(d.language);
 $('#status').textContent=d.status;$('#demo').checked=d.mode==='demo';$('#demo-controls').hidden=d.mode!=='demo';$('#demo-label').textContent=d.mode==='demo'?'DEMÓADATOK':admin.source.mode==='browser'?'BROWSER':/Windows/.test(d.status)?'WINDOWS':'SPOTIFY';
 $('#connection-badge').textContent=d.connected?'Csatlakoztatva':'Nincs csatlakoztatva';$('#disconnect').disabled=!d.connected;$('#connect').textContent=d.connected?'Spotify újracsatlakoztatása ↗':'Spotify csatlakoztatása ↗';
 const state=d.mode==='demo'?'demo':/hiba|sikertelen|limit|fetch failed/i.test(d.status)?'error':/szüneteltetve|Nincs aktív|Nincs elérhető|Nincs adat/.test(d.status)?'paused':/Élő Windows|Böngészőlap lejátszása/.test(d.status)?'playing':!d.connected?'unlinked':'playing';
 $('.now-row').dataset.state=state;
 if(d.profiles){lastOutput=d;renderOutputLabel();}
 if(d.media)renderMedia(d.media);if(d.browser){admin.browser=d.browser;$('#browser-token').value=d.browser.token;$('#browser-status').textContent=t(d.browser.fresh?'Bővítmény kapcsolódva':'A bővítmény adataira várunk…')+(d.browser.tab?' · '+d.browser.tab:'');}
 if(d.obs)renderObsStatus(d.obs);
}
let lastOutput;
function renderOutputLabel(){const d=lastOutput;if(d)$('#effective-profile').textContent=t(d.sceneHidden?'OBS-kimenet: elrejtve · '+d.obs.currentScene:'OBS-kimenet: '+d.effectiveProfile.name+(d.obs.currentScene?' · '+d.obs.currentScene:''));}
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==$('#preview').contentWindow||e.data?.type!=='cuewave-preview')return;
 const d=e.data;if(!Number.isFinite(d.width)||!Number.isFinite(d.height))return;previewMetrics={width:d.width,height:d.height,canvas:d.canvas&&Number.isFinite(d.canvas.width)&&Number.isFinite(d.canvas.height)?d.canvas:recommendedCanvas(d.width,d.height,settings)};scale();
 $('#preview-empty').hidden=d.shown;
 $('#preview-empty-title').textContent='Az overlay most rejtve van';
 $('#preview-empty-text').textContent=d.reason==='scene'?'Az aktív OBS-jelenet szabálya elrejti a widgetet.':d.reason==='pause'?'A szüneteltetéskori elrejtés be van kapcsolva. Lejátszáskor ismét megjelenik.':'A dalváltás utáni megjelenítési idő lejárt. Új számnál ismét megjelenik.';
});
function navigation(){
 const links=[...document.querySelectorAll('.nav-item')];
 const refresh=()=>{let target='#profiles';for(const id of ['sources','appearance','connection','scene-rules','obs','help'])if($('#'+id).getBoundingClientRect().top<=innerHeight*.55)target='#'+id;for(const a of links){const active=a.getAttribute('href')===target;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}};
 addEventListener('scroll',refresh,{passive:true});addEventListener('resize',refresh);refresh();
}
async function init(){
 admin=await api('/api/admin');settings=admin.settings;setLanguage(admin.language||'hu');renderUpdate(admin.update);
 initRelease();
 choice($('#skins'),'skin',skins.filter(([id])=>!admin.capabilities?.skins||admin.capabilities.skins.includes(id)),true);choice($('#covers'),'cover',[['square','▧ Négyzet'],['vinyl','◉ Vinyl'],['none','× Nincs']]);choice($('#themes'),'theme',[['dark','◐ Sötét'],['light','◑ Világos']]);swatches();
 for(const sel of ['enter','exit'])for(const [v,t]of animations){const o=document.createElement('option');o.value=v;o.textContent=t;$('#'+sel).append(o);}
 for(const el of document.querySelectorAll('[data-setting]')){const k=el.dataset.setting;el.type==='checkbox'?el.checked=settings[k]:el.value=settings[k];if($('#'+k+'-value'))$('#'+k+'-value').textContent=settings[k]+(k==='opacity'?'%':' px');el.addEventListener('input',()=>{settings[k]=el.type==='checkbox'?el.checked:typeof settings[k]==='number'?Number(el.value):el.value;if($('#'+k+'-value'))$('#'+k+'-value').textContent=settings[k]+(k==='opacity'?'%':' px');scheduleSave();});}
 $('#client-id').value=admin.clientId;$('#client-save-state').textContent=admin.clientId?'Client ID mentve a szerveren.':'A Client ID automatikusan mentődik.';$('#data-path').textContent=admin.dataPath;$('#storage-warning').hidden=!admin.recoveredFiles?.length;$('#redirect').textContent='http://127.0.0.1:'+admin.port+'/callback';
 for(const ip of [...new Set([...admin.ips,admin.hostname,'127.0.0.1'].filter(Boolean))]){const o=document.createElement('option');o.value='http://'+ip+':'+admin.port;o.textContent=ip==='127.0.0.1'?'Ezen a gépen · '+ip:ip===admin.hostname?'Gépnév · '+ip:'LAN · '+ip;$('#address').append(o);}
 applyAddress(admin);
 $('#address').onchange=()=>saveAddress().catch(()=>{});updateURL();syncDependencies();navigation();$('#connection .connection-help').open=!admin.connected;
 updatePreview();new ResizeObserver(scale).observe($('#preview-stage'));scale();status(admin);
 statusTimer=setInterval(async()=>{try{const d=await api('/api/admin');if(!shuttingDown)status(d);}catch{if(updatingFrom){$('#status').textContent=t('Frissítés telepítése… A CueWave rövidesen újraindul.');return;}if(!shuttingDown){$('#status').textContent='A szerver nem érhető el. Újrapróbálkozás…';$('.now-row').dataset.state='error';}}},3000);
}
function previewPath(){return '/widget?key='+admin.key+($('#preview-mode').value==='editing'?'&profile='+encodeURIComponent(admin.profiles.activeId):'');}
function updatePreview(replay=false){if(!admin)return;previewMetrics=null;const path=previewPath();$('#preview').src=path+(replay?'&replay='+Date.now():'');$('#large-preview').href=path;scale();}
async function pendingSave(){await clientSave.catch(()=>{});if(clientDirty)await saveClientId();await addressSave.catch(()=>{});if(addressDirty)await saveAddress();clearTimeout(saveTimer);while(saving)await new Promise(r=>setTimeout(r,40));if(saveSequence!==savedSequence)await flushSave();if(saveSequence!==savedSequence)throw Error('Előbb sikeresen mentsd a beállításokat.');}
let profileBusy=false;
async function profileAction(action,extra={}){if(profileBusy)return;profileBusy=true;$('main').inert=true;try{await pendingSave();await api('/api/profiles',{action,...extra});location.reload();}catch(e){profileBusy=false;$('main').inert=false;toast(e.message);}}
function initRelease(){


 for(const p of admin.profiles.items){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;$('#profile-select').append(option);}
 $('#profile-select').value=admin.profiles.activeId;$('#profile-name').value=admin.profiles.items.find(p=>p.id===admin.profiles.activeId).name;
 if(admin.capabilities?.profileSharing!==false)$('#profile-export').href='/api/profiles/export?id='+encodeURIComponent(admin.profiles.activeId);
 $('#profile-delete').disabled=admin.profiles.items.length<2;
 $('#source-mode').value=admin.source.mode;$('#windows-source-fields').hidden=!['windows','auto'].includes(admin.source.mode);$('#browser-source-fields').hidden=admin.source.mode!=='browser';$('#windows-source-note').hidden=!['windows','auto'].includes(admin.source.mode);$('#source-policy').hidden=admin.source.mode!=='auto';$('#media-badge').textContent=admin.source.mode==='auto'?'AUTO':admin.source.mode.toUpperCase();
 $('#obs-enabled').checked=admin.obs.enabled;$('#obs-url-input').value=admin.obs.url;$('#obs-password').placeholder=admin.obs.hasPassword?'Mentett jelszó · üresen hagyva megmarad':'OBS WebSocket-jelszó';obsDraft=structuredClone(admin.obs.rules);obsSavedRules=JSON.stringify(obsDraft);renderRules();
}
function renderMedia(media){
 admin.media=media;
 $('#media-status').textContent=media.message;
 const selected=$('#source-app').value||admin.source.appId,signature=JSON.stringify(media.apps.map(a=>[a.appId,a.title,a.playing]));
 if(signature===mediaSignature||document.activeElement===$('#source-app'))return;mediaSignature=signature;
 $('#source-app').replaceChildren();const automatic=document.createElement('option');automatic.value='';automatic.textContent=t('Aktív lejátszó automatikusan');$('#source-app').append(automatic);
 const ids=new Set();for(const app of media.apps){if(ids.has(app.appId))continue;ids.add(app.appId);const option=document.createElement('option');option.value=app.appId;option.textContent=(app.playing?'▶ ':'Ⅱ ')+app.appId+' · '+app.title;$('#source-app').append(option);}
 if(selected&&!ids.has(selected)){const option=document.createElement('option');option.value=selected;option.textContent=t('Nem elérhető: '+selected);$('#source-app').append(option);}$('#source-app').value=selected;
}
async function saveSource(){
 const source={mode:$('#source-mode').value,appId:['windows','auto'].includes($('#source-mode').value)?$('#source-app').value||'':''};
 try{await api('/api/source',source);admin.source=source;$('#windows-source-fields').hidden=!['windows','auto'].includes(source.mode);$('#browser-source-fields').hidden=source.mode!=='browser';$('#windows-source-note').hidden=!['windows','auto'].includes(source.mode);$('#source-policy').hidden=source.mode!=='auto';$('#media-badge').textContent=source.mode==='auto'?'AUTO':source.mode.toUpperCase();toast('Zenei forrás mentve.');updatePreview();}catch(e){$('#source-mode').value=admin.source.mode;toast(e.message);}
}
function renderObsStatus(obs){
 admin.obs=obs;
 $('#obs-status').textContent=obs.message;$('#obs-badge').textContent=obs.connected?'KAPCSOLÓDVA':obs.enabled?'VÁRAKOZÁS':'KIKAPCSOLVA';$('#obs-current-scene').textContent=obs.currentScene||'—';
 const signature=JSON.stringify(obs.scenes);if(signature!==obsSceneSignature){obsSceneSignature=signature;renderRules();}
 for(const row of $('#obs-rules').children){const active=obs.connected&&row.dataset.scene===obs.currentScene;row.classList.toggle('active-scene',active);const badge=row.querySelector('.scene-active');if(badge)badge.hidden=!active;}
}
function ruleSaveStatus(){const dirty=JSON.stringify(obsDraft)!==obsSavedRules;$('#obs-rules-save-state').textContent=dirty?'● Nem mentett módosítások':'✓ Jelenetszabályok mentve';$('#obs-rules-save-state').classList.toggle('unsaved',dirty);}
function renderRules(){
 $('#obs-rules').replaceChildren();
 const available=new Set(admin.obs.scenes),names=[...available,...obsDraft.map(r=>r.scene).filter(name=>!available.has(name))];
 $('#obs-scene-count').textContent=available.size+' jelenet';
 $('#obs-rules-empty').hidden=names.length>0;$('#obs-rules-empty').textContent=admin.obs.connected?'Az OBS jelenleg nem küldött jeleneteket. Kattints a Jelenetek frissítése gombra.':'Csatlakozz az OBS-hez a jelenetek betöltéséhez. A mentett hozzárendelések megmaradnak.';
 $('#obs-scene-table').hidden=names.length===0;
 for(const name of names){
  const rule=obsDraft.find(r=>r.scene===name),row=document.createElement('tr');row.dataset.scene=name;row.classList.toggle('missing-scene',!available.has(name));row.classList.toggle('active-scene',admin.obs.connected&&name===admin.obs.currentScene);
  const scene=document.createElement('th');scene.scope='row';const label=document.createElement('span');label.className='scene-name';label.textContent=name;scene.append(label);
  const badge=document.createElement('span');badge.className='scene-active';badge.textContent='AKTÍV';badge.hidden=!(admin.obs.connected&&name===admin.obs.currentScene);scene.append(badge);
  if(!available.has(name)){const missing=document.createElement('span');missing.className='scene-missing';missing.textContent='Nem található az OBS-ben';scene.append(missing);}
  const cell=document.createElement('td'),target=document.createElement('select');target.setAttribute('aria-label','Widget profilja: '+name);
  const fallback=document.createElement('option');fallback.value='__default__';fallback.textContent='Alapprofil használata';target.append(fallback);
  const hide=document.createElement('option');hide.value='__hidden__';hide.textContent='Widget elrejtése';target.append(hide);
  for(const p of admin.profiles.items){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;option.dataset.i18nSkip='';target.append(option);}target.value=rule?(rule.visible?rule.profileId:'__hidden__'):'__default__';
  target.onchange=()=>{obsDraft=obsDraft.filter(r=>r.scene!==name);if(target.value!=='__default__')obsDraft.push({scene:name,profileId:target.value==='__hidden__'?'':target.value,visible:target.value!=='__hidden__'});ruleSaveStatus();};
  cell.append(target);row.append(scene,cell);$('#obs-rules').append(row);
 }
 ruleSaveStatus();
}
async function saveObs(force=false){
 const value={enabled:$('#obs-enabled').checked,url:$('#obs-url-input').value.trim(),rules:structuredClone(obsDraft)};if($('#obs-password').value)value.password=$('#obs-password').value;
 try{const result=await api('/api/obs',value);admin.obs=result.obs;obsSavedRules=JSON.stringify(result.obs.rules);renderRules();$('#obs-password').value='';$('#obs-password').placeholder=result.obs.hasPassword?'Mentett jelszó · üresen hagyva megmarad':'OBS WebSocket-jelszó';renderObsStatus(result.obs);toast('OBS-beállítások mentve.');}catch(e){toast(e.message);if(force===true)throw e;}
}
$('#profile-select').onchange=()=>profileAction('activate',{id:$('#profile-select').value});
$('#profile-create').onclick=()=>{const current=admin.profiles.items.find(p=>p.id===admin.profiles.activeId).name;const typed=$('#profile-name').value.trim();profileAction('create',{name:typed===current?typed+' '+t('másolat'):typed});};
$('#profile-rename').onclick=()=>profileAction('rename',{id:admin.profiles.activeId,name:$('#profile-name').value});
$('#profile-delete').onclick=()=>{if(confirm(t('Törlöd a kiválasztott profilt? Az OBS-jelenethez rendelt profilok előbb leválasztandók.')))profileAction('delete',{id:admin.profiles.activeId});};
$('#profile-export').onclick=async e=>{e.preventDefault();if(admin.capabilities?.profileSharing===false)return;try{await pendingSave();location.href=$('#profile-export').href;}catch(err){toast(err.message);}};
$('#profile-import-button').onclick=()=>$('#profile-import').click();
$('#profile-import').onchange=async()=>{const file=$('#profile-import').files[0];if(!file)return;try{if(file.size>3000000)throw Error('A profilfájl legfeljebb 3 MB lehet.');await profileAction('import',{profile:JSON.parse(await file.text())});}catch(e){toast(e.message);}};
$('#browser-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#browser-token').value);toast('Párosítási kulcs másolva.');}catch{toast('A másolás nem sikerült.');}};
$('#browser-reset').onclick=async()=>{if(!confirm(t('Új kulcsot készítesz? A bővítményt újra párosítani kell.')))return;try{const r=await api('/api/browser/reset',{});$('#browser-token').value=r.token;toast('Új párosítási kulcs elkészült.');}catch(e){toast(e.message);}};
$('#source-mode').onchange=saveSource;$('#source-app').onchange=saveSource;
$('#media-refresh').onclick=async()=>{try{renderMedia(await api('/api/media/refresh',{}));toast('Windows-lejátszók keresése elindult.');}catch(e){toast(e.message);}};
$('#preview-mode').onchange=()=>updatePreview();
$('#obs-save').onclick=saveObs;$('#obs-save-rules').onclick=saveObs;
$('#obs-refresh').onclick=async()=>{try{renderObsStatus(await api('/api/obs/refresh',{}));toast('Jelenetek frissítve.');}catch(e){toast(e.message);}};
$('#demo').onchange=async()=>{try{await api('/api/mode',{mode:$('#demo').checked?'demo':'live'});status(await api('/api/admin'));}catch(e){toast(e.message);}};
$('#next').onclick=()=>api('/api/demo',{action:'next'}).catch(e=>toast(e.message));
$('#pause').onclick=()=>api('/api/demo',{action:'pause'}).catch(e=>toast(e.message));
$('#replay').onclick=()=>updatePreview(true);
for(const [id,cls] of [['bg-grid','grid-bg'],['bg-dark',''],['bg-light','light-bg']])$('#'+id).onclick=()=>{for(const b of document.querySelectorAll('.mini button'))b.classList.toggle('selected',b.id===id);$('#preview-stage').className='preview-stage '+cls;};
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#obs-url').value);toast('Az OBS-link a vágólapon.');}catch{$('#obs-url').select();toast('A link kijelölve. Másolás: Ctrl+C');}};
$('#client-id').addEventListener('input',()=>{clientDirty=true;clearTimeout(clientSaveTimer);const value=$('#client-id').value.trim();if(value!==''&&!/^[a-z0-9]{32}$/i.test(value)){$('#client-save-state').textContent='A Client ID 32 betűből és számból áll.';return;}$('#client-save-state').textContent='Client ID mentése…';clientSaveTimer=setTimeout(()=>saveClientId().catch(e=>toast(e.message)),350);});
$('#client-id').addEventListener('change',()=>{if(clientDirty)saveClientId().catch(e=>toast(e.message));});
$('#connect').onclick=async()=>{try{await saveClientId();const d=await api('/api/connect',{clientId:$('#client-id').value.trim()});location.href=d.url;}catch(e){toast(e.message);}};
$('#disconnect').onclick=async()=>{try{await api('/api/disconnect',{});status(await api('/api/admin'));toast('Spotify leválasztva.');}catch(e){toast(e.message);}};
$('#shutdown-open').onclick=()=>{$('#shutdown-error').hidden=true;$('#shutdown-dialog').showModal();$('#shutdown-cancel').focus();};
$('#shutdown-cancel').onclick=()=>$('#shutdown-dialog').close();
$('#shutdown-dialog').addEventListener('cancel',e=>{if(shuttingDown)e.preventDefault();});
$('#shutdown-confirm').onclick=async()=>{
 if(shuttingDown)return;
 shuttingDown=true;$('#shutdown-confirm').disabled=true;$('#shutdown-cancel').disabled=true;$('#shutdown-confirm').textContent='Leállítás…';$('#shutdown-error').hidden=true;
 try{
  await pendingSave();clearTimeout(saveTimer);
  while(saving)await new Promise(r=>setTimeout(r,40));
  if(saveSequence!==savedSequence)await flushSave();
  if(saveSequence!==savedSequence)throw Error('A beállítások mentése nem sikerült. A szerver továbbra is fut; próbáld újra.');
  await api('/api/shutdown',{confirm:true});
  clearInterval(statusTimer);clearTimeout(toastTimer);$('#toast').hidden=true;$('#preview').removeAttribute('src');$('#shutdown-dialog').close();
  document.querySelectorAll('main button,main input,main select').forEach(el=>el.disabled=true);
  $('main').inert=true;$('.sidebar').inert=true;
  $('#server-stopped').hidden=false;$('#check-restart').focus();
 }catch(e){shuttingDown=false;$('#shutdown-error').textContent='Nem sikerült megerősíteni a leállást: '+e.message;$('#shutdown-error').hidden=false;$('#shutdown-confirm').disabled=false;$('#shutdown-cancel').disabled=false;$('#shutdown-confirm').textContent='Szerver leállítása';}
};
$('#check-restart').onclick=async()=>{try{$('#check-restart').disabled=true;await api('/api/admin');location.reload();}catch{$('#restart-status').textContent='A szerver még nem érhető el. Előbb indítsd el a tálcaikon menüjéből vagy a start.cmd fájllal.';$('#check-restart').disabled=false;}};
addEventListener('beforeunload',e=>{if(saveSequence!==savedSequence||clientDirty||addressDirty){e.preventDefault();e.returnValue='';}});
document.addEventListener('cuewave-language',()=>{renderOutputLabel();mediaSignature='';if(admin?.media)renderMedia(admin.media);});
$('#language').onchange=async()=>{const language=$('#language').value;try{await api('/api/language',{language});setLanguage(language);}catch(e){$('#language').value=getLanguage();toast(e.message);}};
init().catch(e=>{$('#status').textContent=e.message;toast(e.message);});

$('#save-all').onclick=async()=>{
 const button=$('#save-all');button.disabled=true;$('main').inert=true;$('#save-all-status').textContent=t('Teljes mentés és ellenőrzés…');
 try{await pendingSave();await saveObs(true);const result=await api('/api/save-all',{key:admin.key});$('#save-all-status').textContent=t('Lemezről ellenőrzött teljes mentés: ')+new Date(result.savedAt).toLocaleString(localeOf(getLanguage()));$('#save-state').textContent=t('✓ Minden változás mentve');}
 catch(e){$('#save-all-status').textContent=t('A teljes mentés sikertelen: ')+t(e.message);toast(e.message);}
 finally{$('main').inert=false;button.disabled=false;}
};

// ---- Frissítések (GitHub Releases) ----
// var: a status() már a modul végének kiértékelése előtt is hívódhat (top-level await).
var updatingFrom='',updateState=null;
const updateBusy={download:'Frissítés letöltése…',verify:'Digitális aláírás ellenőrzése…',install:'A telepítő elindult. A CueWave rövidesen újraindul…'};
function renderUpdate(u){
 if(!u)return;updateState=u;
 const latest=u.latest,later=sessionStorage.getItem('cuewave-update-later');
 $('#update-pill').textContent='v'+u.current;$('#update-unskip').hidden=!(latest&&!u.available);$('#update-enabled').checked=u.enabled;
 $('#update-banner').hidden=!(updatingFrom||(u.available&&later!==u.available));
 if(latest){
  $('#update-current').textContent=u.current;$('#update-version').textContent=latest.version;
  $('#update-notes').textContent=latest.notes||t('Ehhez a kiadáshoz nincs jegyzet.');
  $('#update-install').hidden=!u.canInstall;$('#update-download').hidden=u.canInstall;$('#update-download').href=latest.portable||latest.url;
 }
 // A kártyán is legyen közvetlen frissítés/letöltés, ne csak a lap tetején lévő sávban.
 $('#update-install-card').hidden=!(u.available&&u.canInstall);$('#update-download-card').hidden=!(u.available&&!u.canInstall);if(latest)$('#update-download-card').href=latest.portable||latest.url;
 const busy=updatingFrom||u.busy;$('#update-install').disabled=!!busy;$('#update-install-card').disabled=!!busy;$('#update-skip').disabled=!!busy;$('#update-later').disabled=!!busy;
 $('#update-progress').textContent=u.busy?t(updateBusy[u.busy]||''):updatingFrom?t(updateBusy.install):(u.error&&u.available?t(u.error):'');
 const when=u.checkedAt?new Date(u.checkedAt).toLocaleString(localeOf(getLanguage())):'';
 $('#update-status').textContent=u.checking?t('Frissítések keresése…'):u.error?t(u.error):latest?(u.available?t('Új verzió érhető el:')+' '+latest.version:t('Kihagyott verzió:')+' '+latest.version):u.checkedAt?t('A CueWave naprakész.')+' '+t('Utolsó ellenőrzés:')+' '+when:t('Még nem történt ellenőrzés.');
}
$('#update-check').addEventListener('click',async()=>{
 $('#update-check').disabled=true;$('#update-status').textContent=t('Frissítések keresése…');
 try{const u=await api('/api/update/check',{});sessionStorage.removeItem('cuewave-update-later');renderUpdate(u);if(!u.error&&!u.latest)toast(t('A CueWave naprakész.'));}catch(e){toast(t(e.message));}finally{$('#update-check').disabled=false;}
});
$('#update-enabled').addEventListener('change',async e=>{try{renderUpdate(await api('/api/update/settings',{enabled:e.target.checked}));toast(t(e.target.checked?'Automatikus frissítéskeresés bekapcsolva.':'Automatikus frissítéskeresés kikapcsolva.'));}catch(err){e.target.checked=!e.target.checked;toast(t(err.message));}});
$('#update-later').addEventListener('click',()=>{if(updateState?.available)sessionStorage.setItem('cuewave-update-later',updateState.available);$('#update-banner').hidden=true;});
$('#update-skip').addEventListener('click',async()=>{const v=updateState?.available;if(!v)return;try{renderUpdate(await api('/api/update/skip',{version:v}));toast(t('Ezt a verziót nem ajánljuk fel újra. A Frissítések kártyán később is telepítheted.'));}catch(e){toast(t(e.message));}});
$('#update-install-card').addEventListener('click',()=>$('#update-install').click());
$('#update-install').addEventListener('click',async()=>{
 const v=updateState?.available;if(!v)return;
 if(!confirm(t('A CueWave letölti és telepíti az új verziót, majd újraindul. Közben az OBS-widget néhány másodpercre eltűnhet. Élő adás alatt inkább később frissíts. Folytatod?')))return;
 $('#update-install').disabled=true;$('#update-progress').textContent=t(updateBusy.download);
 try{await pendingSave();await api('/api/update/install',{version:v});updatingFrom=updateState.current;renderUpdate({...updateState,busy:'install'});}
 catch(e){$('#update-install').disabled=false;$('#update-progress').textContent=t(e.message);toast(t(e.message));}
});$('#update-unskip').addEventListener('click',async()=>{try{sessionStorage.removeItem('cuewave-update-later');renderUpdate(await api('/api/update/skip',{version:''}));$('#update-banner').scrollIntoView({behavior:'smooth',block:'center'});}catch(e){toast(t(e.message));}});