// Frissítésfigyelő: a GitHub Releases alapján jelzi az új verziót, és a telepített
// Windows-kiadásnál letölti, ellenőrzi (ed25519 aláírás + SHA-256) és elindítja a telepítőt.
// Az aláíró titkos kulcs csak a kiadó gépén van; a program kizárólag az alábbi
// nyilvános kulccsal ellenőrzött telepítőt indít el.
import {createPublicKey,createHash,verify} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdir,writeFile,rename,unlink,readdir} from 'node:fs/promises';
import path from 'node:path';

export const REPOSITORY='B4251k4/cuewave';
export const RELEASES_API='https://api.github.com/repos/'+REPOSITORY+'/releases?per_page=20';
export const RELEASES_PAGE='https://github.com/'+REPOSITORY+'/releases';
export const PUBLIC_KEY=`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAK+B52WXe+Zpim+w9zIYkYAO3em+4BiklI2mW9IiK4F4=
-----END PUBLIC KEY-----
`;
const CHECK_DELAY=15000,CHECK_INTERVAL=12*3600000,MAX_SETUP=300*1024*1024;

export function parseVersion(value){
 const m=/^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})(?:-([0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*))?$/.exec(String(value??'').trim());
 if(!m)return null;
 return {major:+m[1],minor:+m[2],patch:+m[3],pre:m[4]?m[4].split('.'):[],text:m[1]+'.'+m[2]+'.'+m[3]+(m[4]?'-'+m[4]:'')};
}
// SemVer-sorrend: 1.4.0-beta.8 < 1.4.0-beta.9 < 1.4.0 < 1.5.0-beta.1
export function compareVersions(a,b){
 const x=typeof a==='string'?parseVersion(a):a,y=typeof b==='string'?parseVersion(b):b;
 if(!x||!y)throw Error('Invalid version');
 for(const k of ['major','minor','patch'])if(x[k]!==y[k])return x[k]<y[k]?-1:1;
 if(!x.pre.length||!y.pre.length)return x.pre.length===y.pre.length?0:x.pre.length?-1:1;
 for(let i=0;i<Math.max(x.pre.length,y.pre.length);i++){
  const p=x.pre[i],q=y.pre[i];if(p===undefined)return -1;if(q===undefined)return 1;
  const pn=/^\d+$/.test(p),qn=/^\d+$/.test(q);
  if(pn&&qn&&+p!==+q)return +p<+q?-1:1;if(pn!==qn)return pn?-1:1;if(!pn&&p!==q)return p<q?-1:1;
 }
 return 0;
}
export const signedMessage=(version,file,sha256)=>'cuewave-update\n'+version+'\n'+file+'\n'+sha256+'\n';

// A legújabb, a jelenleginél újabb, telepítőt és aláírást is tartalmazó kiadás.
export function pickRelease(releases,current,{prerelease=true}={}){
 let best=null;
 for(const r of Array.isArray(releases)?releases:[]){
  if(!r||r.draft||(r.prerelease&&!prerelease))continue;
  const v=parseVersion(r.tag_name);if(!v||(v.pre.length&&!prerelease)||compareVersions(v,current)<=0)continue;
  const assets=Array.isArray(r.assets)?r.assets:[];
  const setup=assets.find(a=>typeof a?.name==='string'&&a.name.endsWith('-Setup-'+v.text+'.exe')&&/^CueWave(-Beta)?-Setup-/.test(a.name));
  const signature=setup&&assets.find(a=>a?.name===setup.name+'.sig.json');
  const portable=assets.find(a=>typeof a?.name==='string'&&a.name.endsWith('-'+v.text+'-Windows-x64.zip'));
  const candidate={version:v.text,name:String(r.name||'CueWave '+v.text).slice(0,120),notes:String(r.body||'').slice(0,4000),url:typeof r.html_url==='string'&&r.html_url.startsWith('https://github.com/')?r.html_url:RELEASES_PAGE,publishedAt:r.published_at||null,prerelease:!!(r.prerelease||v.pre.length),
   setup:setup&&signature?{name:setup.name,url:setup.browser_download_url,size:setup.size,signature:signature.browser_download_url}:null,portable:portable?portable.browser_download_url:null};
  if(!best||compareVersions(v,best.version)>0)best=candidate;
 }
 return best;
}

export function verifyManifest(manifest,{version,file,buffer,publicKey=PUBLIC_KEY}){
 if(!manifest||manifest.format!=='cuewave-update')throw Error('Érvénytelen frissítési aláírás.');
 if(manifest.version!==version||manifest.file!==file)throw Error('Az aláírás nem ehhez a verzióhoz tartozik.');
 const sha256=createHash('sha256').update(buffer).digest('hex');
 if(manifest.size!==buffer.length||manifest.sha256!==sha256)throw Error('A letöltött telepítő sérült vagy módosult.');
 const ok=typeof manifest.signature==='string'&&verify(null,Buffer.from(signedMessage(version,file,sha256)),createPublicKey(publicKey),Buffer.from(manifest.signature,'base64'));
 if(!ok)throw Error('A frissítés digitális aláírása érvénytelen. A telepítő nem indult el.');
 return true;
}

async function download(fetchImpl,url,limit){
 const u=new URL(url);if(u.protocol!=='https:')throw Error('Csak HTTPS-letöltés engedélyezett.');
 const r=await fetchImpl(url,{headers:{'User-Agent':'CueWave-Updater',Accept:'application/octet-stream'},redirect:'follow',signal:AbortSignal.timeout(600000)});
 if(!r.ok)throw Error('A letöltés sikertelen ('+r.status+').');
 const length=Number(r.headers.get('content-length')||0);if(length>limit)throw Error('A letöltés túl nagy.');
 const chunks=[];let size=0;for await(const chunk of r.body){size+=chunk.length;if(size>limit)throw Error('A letöltés túl nagy.');chunks.push(chunk);}
 return Buffer.concat(chunks.map(c=>Buffer.from(c)));
}

export class Updater{
 constructor({current,store,dataDir,installed=false,fetch:fetchImpl=globalThis.fetch,api=RELEASES_API,publicKey=PUBLIC_KEY,launch}){
  this.current=parseVersion(current).text;this.store=store;this.dataDir=dataDir;this.installed=installed;this.fetch=fetchImpl;this.api=api;this.publicKey=publicKey;
  this.launch=launch||(file=>spawn(file,['--update'],{detached:true,stdio:'ignore',windowsHide:false}).unref());
  this.settings={enabled:true,skipped:''};this.latest=null;this.checkedAt=0;this.error='';this.checking=null;this.busy='';this.timers=[];
 }
 async load(){
  this.settings=await this.store.read('updates.json',{enabled:true,skipped:''},v=>{if(!v||typeof v.enabled!=='boolean'||typeof v.skipped!=='string'||v.skipped.length>64)throw Error('Invalid update settings');return {enabled:v.enabled,skipped:v.skipped};});
 }
 async saveSettings(patch){const next={...this.settings,...patch};await this.store.save('updates.json',next);this.settings=next;}
 view(){
  const latest=this.latest,newer=!!latest&&compareVersions(latest.version,this.current)>0;
  return {current:this.current,enabled:this.settings.enabled,skipped:this.settings.skipped,checkedAt:this.checkedAt||null,checking:!!this.checking,busy:this.busy,error:this.error,canInstall:this.installed&&!!latest?.setup,releasesPage:RELEASES_PAGE,
   latest:newer?{version:latest.version,name:latest.name,notes:latest.notes,url:latest.url,publishedAt:latest.publishedAt,prerelease:latest.prerelease,portable:latest.portable}:null,
   available:newer&&latest.version!==this.settings.skipped?latest.version:null};
 }
 check(){
  this.checking??=(async()=>{
   try{
    const r=await this.fetch(this.api,{headers:{'User-Agent':'CueWave-Updater',Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(15000)});
    if(r.status===404)throw Error('A frissítési csatorna még nem nyilvános.');
    if(r.status===403||r.status===429)throw Error('A GitHub átmenetileg korlátozza a lekérdezést; később újrapróbálja.');
    if(!r.ok)throw Error('A frissítések nem ellenőrizhetők ('+r.status+').');
    this.latest=pickRelease(await r.json(),this.current,{prerelease:parseVersion(this.current).pre.length>0});this.error='';
   }catch(e){this.error=e.name==='TimeoutError'||/fetch failed/.test(e.message)?'Nincs kapcsolat a GitHubbal; később újrapróbálja.':e.message;}
   finally{this.checkedAt=Date.now();this.checking=null;}
   return this.view();
  })();
  return this.checking;
 }
 start(){
  const run=()=>{if(this.settings.enabled)this.check().catch(()=>{});};
  const first=setTimeout(run,CHECK_DELAY),every=setInterval(run,CHECK_INTERVAL);first.unref();every.unref();this.timers=[first,every];
 }
 stop(){for(const t of this.timers){clearTimeout(t);clearInterval(t);}this.timers=[];}
 async install(version){
  if(this.busy)throw Error('A frissítés már folyamatban van.');
  const latest=this.latest;
  if(!latest||latest.version!==version||compareVersions(version,this.current)<=0)throw Error('Ez a verzió nem érhető el frissítésként. Ellenőrizd újra a frissítéseket.');
  if(!this.installed||!latest.setup)throw Error('Az automatikus frissítés csak a telepített Windows-kiadásban érhető el. Töltsd le kézzel a kiadási oldalról.');
  this.busy='download';this.error='';
  try{
   const manifest=JSON.parse((await download(this.fetch,latest.setup.signature,65536)).toString('utf8'));
   const buffer=await download(this.fetch,latest.setup.url,MAX_SETUP);
   this.busy='verify';verifyManifest(manifest,{version,file:latest.setup.name,buffer,publicKey:this.publicKey});
   const dir=path.join(this.dataDir,'updates');await mkdir(dir,{recursive:true});
   for(const old of await readdir(dir))if(old!==latest.setup.name)await unlink(path.join(dir,old)).catch(()=>{});
   const file=path.join(dir,latest.setup.name),temp=file+'.download';
   await writeFile(temp,buffer);await rename(temp,file);
   this.busy='install';this.launch(file);
   return {ok:true,version,file};
  }catch(e){this.busy='';this.error=e.message;throw e;}
 }
}
