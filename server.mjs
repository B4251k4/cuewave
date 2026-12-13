import http from 'node:http';
import {BrowserFeed} from './browser.mjs';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {randomBytes,createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {defaults,validate} from './settings.mjs';
import {newProfile,profileName,restoreProfiles,importProfile,exportProfile,sourceConfig} from './profiles.mjs';
import {WindowsMedia,choosePlayback} from './media.mjs';
import {ObsConnection,obsConfig} from './obs.mjs';
import {JsonStore,dataDirectory,migrateAppData} from './persistence.mjs';
import {Updater,RELEASES_API} from './updates.mjs';
// Ugyanaz a lista, mint a public/languages.js-ben (a language.test.mjs ellenőrzi).
const LANGUAGE_CODES=['hu','en','de','es','pt','fr'];
const root=path.dirname(fileURLToPath(import.meta.url));
const edition=JSON.parse(await readFile(path.join(root,'edition.json'),'utf8'));
if(edition.name!=='full')throw Error('CueWave now ships as one full edition; use the current installer.');
const VERSION=JSON.parse(await readFile(path.join(root,'package.json'),'utf8')).version;
const capabilities={edition:'full',maxProfiles:50,skins:null,profileSharing:true,obsScenes:true,watermark:false};
const port=Number(process.env.PORT||3080),host=process.env.HOST||'0.0.0.0';
const data=dataDirectory(edition.name);
let stopping=false;
if(!process.env.CUEWAVE_DATA||path.resolve(process.env.CUEWAVE_DATA)===path.join(process.env.LOCALAPPDATA||'', 'CueWave')){
 if(process.platform==='win32')await migrateAppData(path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'AppData','Local'),'CueWave'),data);
 await migrateAppData(path.join(root,'data'),data);
}
await mkdir(data,{recursive:true});
const store=new JsonStore(data),read=(...args)=>store.read(...args),save=(...args)=>store.save(...args);
await store.recoverCheckpoint();
const plain=value=>{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid configuration object');return value;};
const validAuth=value=>{plain(value);if(value.clientId!==undefined&&!/^[a-z0-9]{32}$/i.test(value.clientId))throw Error('Invalid Spotify client');for(const field of ['access_token','refresh_token'])if(value[field]!==undefined&&typeof value[field]!=='string')throw Error('Invalid Spotify token');return value;};
const validKey=value=>{if(typeof value!=='string'||value.length<16||value.length>256)throw Error('Invalid overlay key');return value;};
const savedUi=await read('ui.json',{},plain),ui={language:LANGUAGE_CODES.includes(savedUi.language)?savedUi.language:'hu'};
const validProfiles=value=>{plain(value);if(!Array.isArray(value.items)||!value.items.length)throw Error('Invalid profiles');restoreProfiles(value,defaults,ui.language);return value;};
const storedProfiles=await read('profiles.json',null,validProfiles);
let settings=storedProfiles?defaults:await read('settings.json',defaults,validate);
const profileStore=restoreProfiles(storedProfiles,settings,ui.language);
const activeProfile=()=>profileStore.items.find(p=>p.id===profileStore.activeId);
settings=activeProfile().settings;
const media=new WindowsMedia(root,data);
const obs=new ObsConnection();
obs.configure(obsConfig(await read('obs.json',{},value=>obsConfig(value))));
async function startMedia(){if(profileStore.items.some(p=>['windows','auto'].includes(p.source.mode)))await media.start();}
async function commitProfiles(){await save('profiles.json',profileStore);settings=activeProfile().settings;await save('settings.json',settings).catch(()=>console.warn('CueWave: a kiegészítő settings.json mentése nem sikerült; a profiles.json mentése megtörtént.'));await startMedia();}
let profileChanges=Promise.resolve(),uiChanges=Promise.resolve();
function changeProfiles(change){const operation=profileChanges.catch(()=>{}).then(async()=>{const previous=structuredClone(profileStore);try{change();await commitProfiles();}catch(e){Object.assign(profileStore,previous);settings=activeProfile().settings;throw e;}});profileChanges=operation;return operation;}
function changeUi(patch){const operation=uiChanges.catch(()=>{}).then(async()=>{const next={...ui,...patch};await save('ui.json',next);Object.assign(ui,next);});uiChanges=operation;return operation;}
await startMedia();
const mediaTimer=setInterval(()=>{if(media.child)media.refresh().catch(()=>{});else if(!stopping)startMedia().catch(()=>{});},1000);mediaTimer.unref();
process.once('exit',()=>{media.stop();obs.stop();});
// Automatikus telepítés csak a telepítőből felrakott Windows-kiadásnál (a tálcaapp indítja,
// és a %LOCALAPPDATA%\Programs\CueWave alatt fut). Portable/forrás esetén csak értesítés + link.
const installRoot=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'AppData','Local'),'Programs','CueWave')+path.sep;
const updater=new Updater({current:VERSION,store,dataDir:data,api:process.env.CUEWAVE_UPDATE_API||RELEASES_API,
 installed:process.platform==='win32'&&process.env.CUEWAVE_DESKTOP==='1'&&path.resolve(root).toLowerCase().startsWith(installRoot.toLowerCase())});
await updater.load();
if(process.env.CUEWAVE_NO_UPDATE_CHECK!=='1')updater.start();
let auth=await read('spotify.json',{},validAuth);
const spotifyClient=await read('spotify-client.json',{clientId:auth.clientId||''},value=>{plain(value);if(typeof value.clientId!=='string'||(value.clientId!==''&&!/^[a-z0-9]{32}$/i.test(value.clientId)))throw Error('Invalid saved Client ID');return {clientId:value.clientId};});
// Migrate an already connected installation's Client ID into the independent
// preference so disconnecting the account cannot erase it on the next launch.
await save('spotify-client.json',spotifyClient);
let browserPairing=await read('browser-pairing.json',null,value=>{plain(value);if(!/^[a-f0-9]{48}$/.test(value.token))throw Error('Invalid pairing key');return value;});
if(!browserPairing){browserPairing={token:randomBytes(24).toString('hex')};await save('browser-pairing.json',browserPairing);}
const browser=new BrowserFeed(browserPairing.token);
let key=await read('overlay-key.json',null,validKey);
if(!key&&storedProfiles)throw Error('CueWave: hiányzik az OBS-kulcs és a biztonsági másolata. A program nem hoz létre új kulcsot a meglévő profilok mellé. Állítsd helyre az adatmappát a mentésből.');
if(!key){key=randomBytes(24).toString('hex');await save('overlay-key.json',key);}
if(!storedProfiles){await save('profiles.json',profileStore);await save('settings.json',settings);}
let mode='live',status='Csatlakoztasd a Spotify-fiókodat.',track=null,oauth=new Map(),busy=false,nextPoll=0,sessionRevision=0;
let demoIndex=0,demoStart=Date.now()-47000,demoPaused=false,demoPosition=47000;
const demos=[{id:'demo-1',title:'Midnight Signals',artist:'Lumen • bemutató',duration:214000,cover:'/demo-cover.svg'},{id:'demo-2',title:'After the rain',artist:'Northbound • bemutató',duration:187000,cover:'/demo-cover-2.svg'},{id:'demo-3',title:'A long way home — Live at the Observatory',artist:'Satellite Club • bemutató',duration:241000,cover:'/demo-cover.svg'}];
const local=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const localHost=h=>['127.0.0.1','localhost','[::1]'].includes(h);
const adminHost=req=>{try{const h=new URL('http://'+req.headers.host);return localHost(h.hostname)&&h.port===String(port);}catch{return false;}};
const originOK=req=>{try{let o=new URL(req.headers.origin);return localHost(o.hostname)&&o.port===String(port)&&o.protocol==='http:';}catch{return false;}};
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));}
async function body(req){let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>3000000)throw Error('Túl nagy feltöltés');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString()||'{}');}
async function tokenRequest(params,revision=sessionRevision){const previous=auth;const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(12000)});if(revision!==sessionRevision)return false;if(!r.ok)throw Error('Spotify-hitelesítés sikertelen ('+r.status+'). Csatlakozz újra.');const t=await r.json();if(revision!==sessionRevision)return false;auth={...previous,...t,expires:Date.now()+t.expires_in*1000};await save('spotify.json',auth);return true;}
// A widget borítója legfeljebb néhány száz pixel: a 640 px-es helyett a legkisebb
// legalább 300 px-es Spotify-képet kérjük (gyorsabb betöltés, kisebb dekódolás OBS-ben).
function pickImage(images){
 if(!Array.isArray(images)||!images.length)return '';
 const sized=images.filter(x=>x?.url&&x.width>=300).sort((a,b)=>a.width-b.width);
 return (sized[0]||images[0])?.url||'';
}
async function poll(){
 if(stopping||busy||mode!=='live'||!auth.refresh_token||Date.now()<nextPoll)return;
 busy=true;const revision=sessionRevision;
 try{
  if(Date.now()>(auth.expires||0)-60000){
   // Visszavont/lejárt refresh token esetén ne ostromoljuk 3 másodpercenként a Spotifyt.
   try{if(!await tokenRequest({grant_type:'refresh_token',refresh_token:auth.refresh_token,client_id:auth.clientId},revision))return;}
   catch(e){nextPoll=Date.now()+30000;throw e;}
  }
  if(revision!==sessionRevision)return;
  // additional_types=episode nélkül a Spotify podcastepizódnál item:null-t ad,
  // így a lenti i.show kezelés soha nem futott volna le.
  const r=await fetch('https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode',{headers:{Authorization:'Bearer '+auth.access_token},signal:AbortSignal.timeout(10000)});
  if(revision!==sessionRevision)return;
  if(r.status===429){nextPoll=Date.now()+Math.max(1000,Number(r.headers.get('retry-after')||30)*1000);throw Error('Spotify limit: automatikus újrapróbálkozás később.');}
  if(r.status===401){auth.expires=0;throw Error('Spotify-kapcsolat frissítése…');}
  if(r.status===204){track=null;status='Nincs aktív lejátszás.';return;}
  if(!r.ok)throw Error('Spotify hiba ('+r.status+'). Ellenőrizd a Developer app jogosultságait és a Premium-előfizetést.');
  const p=await r.json(),i=p.item;if(revision!==sessionRevision)return;
  track=i?{id:i.id||i.uri||i.name,title:i.name,artist:i.artists?.map(a=>a.name).join(', ')||i.show?.name||'Spotify',cover:pickImage(i.album?.images||i.images),duration:i.duration_ms,position:p.progress_ms||0,playing:!!p.is_playing,at:Date.now()}:null;
  status=track?(track.playing?'Élő Spotify-kapcsolat':'Spotify szüneteltetve'):'Nincs aktív lejátszás.';
 }catch(e){if(revision===sessionRevision){status=e.message;if(track)track={...track,playing:false};}}finally{busy=false;}
}
const pollTimer=setInterval(poll,3000);pollTimer.unref();poll();
function snapshot(){if(mode==='demo'){
 let pos=demoPaused?demoPosition:Date.now()-demoStart;
 if(pos>=demos[demoIndex].duration){demoIndex=(demoIndex+1)%demos.length;demoStart=Date.now();pos=0;}
 return {...demos[demoIndex],position:pos,at:Date.now(),playing:!demoPaused};
 }return track;}
function profilesView(){return {activeId:profileStore.activeId,items:profileStore.items.map(p=>({id:p.id,name:p.name,skin:p.settings.skin}))};}
function view(profileId){
 const rule=obs.connected&&obs.config.enabled?obs.config.rules.find(r=>r.scene===obs.currentScene):null;
 let profile=activeProfile();
 if(profileId){profile=profileStore.items.find(p=>p.id===profileId);if(!profile)throw Error('Nem található profil.');}
 else if(rule?.visible&&rule.profileId)profile=profileStore.items.find(p=>p.id===rule.profileId)||profile;
 const bt=browser.track(),selected=profile.source.mode==='browser'?{track:bt,name:'BROWSER',status:bt?(bt.playing?'Böngészőlap lejátszása':'Böngészőlap szüneteltetve'):'Nincs adat a kijelölt böngészőlapról.'}:choosePlayback(profile.source,track,media.track(profile.source.appId));
 return {capabilities,language:ui.language,settings:profile.settings,track:mode==='demo'?snapshot():coverUrl(selected.track),source:mode==='demo'?{name:'DEMO',mode:'demo'}:{name:selected.name,mode:profile.source.mode},mode,status:mode==='demo'?'Demómód • nem élő adatok':(selected.status||(profile.source.mode==='windows'?media.view().message:status)),forcedHidden:!profileId&&!!rule&&!rule.visible,profile:{id:profile.id,name:profile.name},serverTime:Date.now()};
}
function ips(){return Object.values(os.networkInterfaces()).flat().filter(n=>n&&n.family==='IPv4'&&!n.internal).map(n=>n.address);}
function validateAddress(value){
 if(typeof value!=='string')throw Error('Érvénytelen szervercím.');let u;try{u=new URL(value);}catch{throw Error('Érvénytelen szervercím.');}
 if(u.protocol!=='http:'||u.port!==String(port)||u.username||u.password||u.pathname!=='/'||u.search||u.hash||![...ips(),'127.0.0.1','localhost',os.hostname().toLowerCase()].includes(u.hostname))throw Error('Érvénytelen szervercím.');
 return u.origin;
}
let addressConfig=await read('overlay-address.json',null,value=>{plain(value);const u=new URL(value.address);if(u.protocol!=='http:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||typeof value.revision!=='string'||!value.revision)throw Error('Invalid saved OBS address');return value;});
if(!addressConfig){addressConfig={address:typeof savedUi.address==='string'&&savedUi.address?savedUi.address:'http://'+(ips()[0]||'127.0.0.1')+':'+port,revision:randomBytes(12).toString('hex'),updatedAt:Date.now()};await save('overlay-address.json',addressConfig);}
let addressChanges=Promise.resolve();
function changeAddress(input){const operation=addressChanges.catch(()=>{}).then(async()=>{
 if(input.revision!==addressConfig.revision){const e=Error('A szervercímet másik vagy régebbi felület módosítaná. Frissítsd az oldalt, majd válaszd ki újra a címet.');e.status=409;throw e;}
 const next={address:validateAddress(input.address),revision:randomBytes(12).toString('hex'),updatedAt:Date.now()};await save('overlay-address.json',next);addressConfig=next;
});addressChanges=operation;return operation;}
const publicFiles={'/languages.js':'languages.js','/lang/de.js':'lang/de.js','/lang/es.js':'lang/es.js','/lang/pt.js':'lang/pt.js','/lang/fr.js':'lang/fr.js','/themed-skins.css':'themed-skins.css','/theme-night-drive.svg':'theme-night-drive.svg','/theme-apex.svg':'theme-apex.svg','/theme-neon-district.svg':'theme-neon-district.svg','/theme-vice-radio.svg':'theme-vice-radio.svg','/theme-matchday.svg':'theme-matchday.svg','/obs-canvas.js':'obs-canvas.js','/':'index.html','/admin.js':'admin.js','/admin.css':'admin.css','/i18n.js':'i18n.js','/strings.js':'strings.js','/help.js':'help.js','/cuewave-logo.svg':'cuewave-logo.svg','/widget':'widget.html','/widget.js':'widget.js','/widget.css':'widget.css','/demo-cover.svg':'demo-cover.svg','/demo-cover-2.svg':'demo-cover-2.svg'};
// A statikus fájlok egyszer kerülnek beolvasásra (ETag-gel), nem minden kérésnél lemezről.
const staticCache=new Map(),staticTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
async function staticFile(name){
 let file=staticCache.get(name);
 if(!file){const body=await readFile(path.join(root,'public',name));file={body,type:staticTypes[path.extname(name)]||'application/octet-stream',etag:'"'+createHash('sha1').update(body).digest('base64url')+'"'};staticCache.set(name,file);}
 return file;
}
// A Windows-médiafigyelő base64 data: URL-ként adja a borítót (akár több száz kB).
// Ezt korábban minden OBS-forrás MÁSODPERCENKÉNT újra letöltötte az /api/state-ben.
// Most rövid, tartalom-hash alapú URL megy ki, a kép pedig egyszer, gyorsítótárazva.
const covers=new Map();let lastCover={src:'',id:''};
function coverUrl(track){
 const m=/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s.exec(track?.cover||'');
 if(!m)return track;
 if(lastCover.src!==m[2])lastCover={src:m[2],id:createHash('sha1').update(m[2]).digest('hex')};
 const id=lastCover.id;
 if(!covers.has(id)){if(covers.size>=40)covers.delete(covers.keys().next().value);covers.set(id,{type:m[1],body:Buffer.from(m[2],'base64')});}
 return {...track,cover:'/api/cover/'+id+'?key='+encodeURIComponent(key)};
}
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1:'+port),p=url.pathname;
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.scdn.co https://*.spotifycdn.com https://*.ytimg.com https://*.jtvnw.net https://lh3.googleusercontent.com https://yt3.googleusercontent.com https://lh3.ggpht.com https://yt3.ggpht.com; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
  if(stopping)return json(res,503,{error:'A szerver leállítása folyamatban van.'});
  if(p==='/api/browser/feed'){
   if(!local(req)||!adminHost(req))return json(res,403,{error:'Local browser extension only'});
   const origin=req.headers.origin;
   if(origin&&!new RegExp('^chrome-extension://[a-p]{32}$').test(origin))return json(res,403,{error:'Extension origin required'});
   if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
   if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','POST');res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type');res.writeHead(204);return res.end();}
   if(req.method!=='POST')return json(res,405,{error:'POST required'});
   if(!browser.authorized(req.headers.authorization))return json(res,403,{error:'Invalid browser pairing'});
   const b=await body(req);if(b.probe!==true)browser.receive(b);return json(res,200,{ok:true});
  }
  if(req.method==='POST'){
   if(!local(req)||!adminHost(req)||!originOK(req))return json(res,403,{error:'A beállítások csak a szervergépen módosíthatók.'});
   const b=await body(req);
   if(stopping)return json(res,503,{error:'A szerver leállítása folyamatban van.'});
   if(p==='/api/shutdown'){
    if(b.confirm!==true)throw Error('A leállítást meg kell erősíteni.');
    stopping=true;sessionRevision++;clearInterval(pollTimer);clearInterval(mediaTimer);media.stop();obs.stop();
    await store.flush().catch(()=>{});
    res.once('finish',()=>{
     server.close(()=>process.exit(0));server.closeIdleConnections();
     setTimeout(()=>{server.closeAllConnections();process.exit(0);},2000).unref();
    });
    return json(res,200,{ok:true,stopping:true});
   }
   if(p==='/api/save-all'){
    if(b.key!==key)return json(res,409,{error:'Az OBS-kulcs eltér. Frissítsd a kezelőfelületet a mentés előtt.'});
    await profileChanges;await uiChanges;await store.flush();
    const result=await store.checkpoint({'profiles.json':profileStore,'settings.json':activeProfile().settings,'spotify.json':auth,'spotify-client.json':spotifyClient,'obs.json':obs.config,'ui.json':ui,'browser-pairing.json':browserPairing,'overlay-key.json':key,'overlay-address.json':addressConfig});
    return json(res,200,{ok:true,...result,dataPath:data});
   }
   if(p==='/api/update/check')return json(res,200,await updater.check());
   if(p==='/api/update/settings'){if(typeof b.enabled!=='boolean'||Object.keys(b).some(k=>k!=='enabled'))throw Error('Érvénytelen frissítési beállítás.');await updater.saveSettings({enabled:b.enabled});if(b.enabled)updater.check().catch(()=>{});return json(res,200,updater.view());}
   if(p==='/api/update/skip'){if(typeof b.version!=='string'||b.version.length>64)throw Error('Érvénytelen verzió.');await updater.saveSettings({skipped:b.version});return json(res,200,updater.view());}
   if(p==='/api/update/install'){if(typeof b.version!=='string')throw Error('Érvénytelen verzió.');await profileChanges;await uiChanges;await store.flush();const r=await updater.install(b.version);return json(res,200,{ok:true,version:r.version});}
   if(p==='/api/language'){if(!LANGUAGE_CODES.includes(b.language)||Object.keys(b).some(k=>k!=='language'))throw Error('Érvénytelen nyelv.');await changeUi({language:b.language});return json(res,200,{ok:true,language:ui.language});}
   if(p==='/api/browser/reset'){const next={token:randomBytes(24).toString('hex')};await save('browser-pairing.json',next);browserPairing=next;browser.token=next.token;browser.frame=null;return json(res,200,{ok:true,token:next.token});}
   if(p==='/api/spotify-config'){
    if(Object.keys(b).some(k=>k!=='clientId')||typeof b.clientId!=='string'||(b.clientId!==''&&!/^[a-z0-9]{32}$/i.test(b.clientId)))throw Error('Érvényes Spotify Client ID szükséges.');
    await save('spotify-client.json',{clientId:b.clientId});spotifyClient.clientId=b.clientId;return json(res,200,{ok:true});
   }
   if(p==='/api/overlay-address'){
    if(Object.keys(b).some(k=>!['address','revision'].includes(k)))throw Error('Érvénytelen szervercím.');
    await changeAddress(b);return json(res,200,{ok:true,...addressConfig});
   }
   if(p==='/api/settings'){if(b.idleCover)throw Error('Üres állapotban kizárólag a CueWave-logó használható.');await changeProfiles(()=>{activeProfile().settings=validate(b);});return json(res,200,{ok:true});}
   if(p==='/api/source'){await changeProfiles(()=>{activeProfile().source=sourceConfig(b);});await media.refresh();return json(res,200,{ok:true,source:activeProfile().source,media:media.view()});}
   if(p==='/api/media/refresh'){await media.start();await media.refresh();return json(res,200,media.view());}
   if(p==='/api/profiles'){
    await changeProfiles(()=>{
    if(b.action==='create'||b.action==='import'){
     if(profileStore.items.length>=50)throw Error('Legfeljebb 50 profil menthető.');
     const profile=b.action==='import'?importProfile(b.profile):newProfile(b.name,activeProfile().settings,activeProfile().source);
     profileStore.items.push(profile);profileStore.activeId=profile.id;
    }else{
     const profile=profileStore.items.find(p=>p.id===b.id);if(!profile)throw Error('Nem található profil.');
     if(b.action==='activate')profileStore.activeId=profile.id;
     else if(b.action==='rename')profile.name=profileName(b.name);
     else if(b.action==='delete'){
      if(profileStore.items.length===1)throw Error('Az utolsó profil nem törölhető.');
      if(obs.config.rules.some(r=>r.profileId===profile.id))throw Error('Ezt a profilt OBS-jelenet használja. Előbb módosítsd a jelenetszabályt.');
      profileStore.items=profileStore.items.filter(p=>p!==profile);if(profileStore.activeId===profile.id)profileStore.activeId=profileStore.items[0].id;
     }else throw Error('Ismeretlen profilművelet.');
    }
    });return json(res,200,{ok:true,profiles:profilesView(),settings,source:activeProfile().source});
   }
   if(p==='/api/obs'){
    const config=obsConfig(b,obs.config);
    for(const rule of config.rules)if(rule.visible&&!profileStore.items.some(p=>p.id===rule.profileId))throw Error('A jelenetszabály profilja nem található.');
    await save('obs.json',config);obs.configure(config);return json(res,200,{ok:true,obs:obs.view()});
   }
   if(p==='/api/obs/refresh')return json(res,200,await obs.refresh());
   if(p==='/api/mode'){if(!['live','demo'].includes(b.mode))throw Error('Érvénytelen mód');mode=b.mode;await poll();return json(res,200,{ok:true});}
   if(p==='/api/demo'){
    if(mode!=='demo')throw Error('Előbb kapcsold be a demómódot.');
    if(b.action==='next'){demoIndex=(demoIndex+1)%demos.length;demoStart=Date.now();demoPosition=0;}
    else if(b.action==='pause'){if(!demoPaused)demoPosition=Date.now()-demoStart;else demoStart=Date.now()-demoPosition;demoPaused=!demoPaused;}
    else throw Error('Ismeretlen demóművelet');return json(res,200,{ok:true});
   }
   if(p==='/api/connect'){
    if(typeof b.clientId!=='string'||!(/^[a-z0-9]{32}$/i.test(b.clientId)))throw Error('Érvényes Spotify Client ID szükséges.');
    await save('spotify-client.json',{clientId:b.clientId});spotifyClient.clientId=b.clientId;
    // Lejárt, be nem fejezett bejelentkezések törlése (korábban a Map örökké nőtt).
    for(const [s,v] of oauth)if(Date.now()-v.created>600000)oauth.delete(s);
    const state=randomBytes(24).toString('hex'),verifier=randomBytes(48).toString('base64url');
    oauth.set(state,{verifier,clientId:b.clientId,created:Date.now()});
    const query=new URLSearchParams({client_id:b.clientId,response_type:'code',redirect_uri:`http://127.0.0.1:${port}/callback`,scope:'user-read-currently-playing',state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')});
    return json(res,200,{url:'https://accounts.spotify.com/authorize?'+query});
   }
   if(p==='/api/disconnect'){sessionRevision++;auth={};track=null;status='Spotify leválasztva.';await save('spotify.json',auth);return json(res,200,{ok:true});}
   return json(res,404,{error:'Nincs ilyen végpont.'});
  }
  if(req.method!=='GET')return json(res,405,{error:'Nem támogatott metódus'});
  if(p==='/api/shutdown')return json(res,405,{error:'A leállítás csak megerősített POST kéréssel használható.'});
  if(p==='/callback'){
   if(!local(req)||!adminHost(req))return json(res,403,{error:'Csak a szervergépen használható.'});
   const state=url.searchParams.get('state'),pending=oauth.get(state);oauth.delete(state);
   if(!pending||Date.now()-pending.created>600000)throw Error('Lejárt vagy érvénytelen Spotify-bejelentkezés.');
   if(url.searchParams.has('error'))throw Error('A Spotify-hozzáférés nem lett engedélyezve.');
   if(!url.searchParams.get('code'))throw Error('Hiányzó hitelesítési kód.');
   sessionRevision++;auth={clientId:pending.clientId};nextPoll=0;
   await tokenRequest({grant_type:'authorization_code',client_id:pending.clientId,code:url.searchParams.get('code'),redirect_uri:`http://127.0.0.1:${port}/callback`,code_verifier:pending.verifier});
   mode='live';await poll();res.writeHead(302,{Location:'/'});return res.end();
  }
  if(p==='/api/admin'){
   if(!local(req)||!adminHost(req))return json(res,403,{error:'A kezelőfelületet a szervergépen nyisd meg: http://127.0.0.1:'+port});
   const current=view();return json(res,200,{product:'cuewave',version:VERSION,update:updater.view(),channel:/-/.test(VERSION)?'prerelease':'stable',displayName:'CueWave',capabilities,language:ui.language,key,ips:ips(),hostname:os.hostname(),overlayAddress:addressConfig.address,overlayAddressRevision:addressConfig.revision,overlayAddressUpdatedAt:addressConfig.updatedAt,dataPath:data,recoveredFiles:store.recovered,port,connected:!!auth.refresh_token,clientId:spotifyClient.clientId,mode,status:current.status,settings,source:activeProfile().source,profiles:profilesView(),effectiveProfile:current.profile,sceneHidden:current.forcedHidden,media:media.view(),browser:{...browser.view(),token:browserPairing.token},obs:obs.view(),desktop:process.env.CUEWAVE_DESKTOP==='1'});
  }
  if(p==='/api/desktop'){
   if(!local(req)||!adminHost(req))return json(res,403,{error:'Csak a szervergépen használható.'});
   return json(res,200,{product:'cuewave',version:VERSION,updateVersion:updater.view().available||'',channel:/-/.test(VERSION)?'prerelease':'stable',displayName:'CueWave',edition:edition.name,dataPath:data,desktop:process.env.CUEWAVE_DESKTOP==='1'});
  }
  if(p==='/api/profiles/export'){
   if(!local(req)||!adminHost(req))return json(res,403,{error:'Csak a szervergépen használható.'});
   const profile=profileStore.items.find(p=>p.id===url.searchParams.get('id'));if(!profile)throw Error('Nem található profil.');
   res.setHeader('Content-Disposition','attachment; filename="CueWave-profile-'+profile.id+'.json"');return json(res,200,exportProfile(profile));
  }
  if(p==='/api/state'){
   if(url.searchParams.get('key')!==key)return json(res,403,{error:'Érvénytelen OBS-kulcs'});
   return json(res,200,view(url.searchParams.get('profile')));
  }
  if(p==='/'&&(!local(req)||!adminHost(req))){res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});return res.end('A kezelőfelület csak a szervergépen nyitható meg. Az OBS-hez a teljes /widget?key=… linket használd.');}
  if(publicFiles[p]){
   // A fájlt a fejléc elküldése ELŐTT olvassuk be: korábban egy hiányzó fájl a már
   // elküldött 200-as fejléc után dobott hibát, a catch újra fejlécet írt, és a
   // kezeletlen promise-elutasítás az egész szervert leállította.
   const file=await staticFile(publicFiles[p]);
   const fresh=req.headers['if-none-match']===file.etag;
   res.writeHead(fresh?304:200,{'Content-Type':file.type,'Cache-Control':'no-cache','ETag':file.etag});
   return res.end(fresh?undefined:file.body);
  }
  if(p.startsWith('/api/cover/')){
   if(url.searchParams.get('key')!==key)return json(res,403,{error:'Érvénytelen OBS-kulcs'});
   const cover=covers.get(p.slice(11));if(!cover)return json(res,404,{error:'Nincs ilyen borító'});
   res.writeHead(200,{'Content-Type':cover.type,'Cache-Control':'private, max-age=86400, immutable'});return res.end(cover.body);
  }
  json(res,404,{error:'Nincs ilyen oldal'});
 }catch(e){if(res.headersSent)res.destroy();else json(res,e.status||400,{error:e.message});}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`A ${port} port már foglalt. Zárd be a korábbi példányt vagy állíts be másik PORT értéket.`:e.message);process.exit(1);});
server.listen(port,host,()=>{console.log(`CueWave • Kezelőfelület: http://127.0.0.1:${port}\nLAN: ${ips().map(ip=>'http://'+ip+':'+port).join(', ')}\nLeállítás: Ctrl+C`);});
