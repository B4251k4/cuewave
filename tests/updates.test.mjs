import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {generateKeyPairSync,createHash,sign} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {compareVersions,parseVersion,pickRelease,verifyManifest,signedMessage,Updater,PUBLIC_KEY} from '../updates.mjs';
import {JsonStore} from '../persistence.mjs';

const dirs=[];after(async()=>{for(const d of dirs)await rm(d,{recursive:true,force:true});});
const temp=async()=>{const d=await mkdtemp(path.join(os.tmpdir(),'cuewave-upd-'));dirs.push(d);return d;};

test('SemVer ordering including beta prereleases',()=>{
 const order=['1.4.0-beta.7','1.4.0-beta.8','1.4.0-beta.10','1.4.0-rc.1','1.4.0','1.4.1','1.5.0-beta.1','1.5.0','2.0.0'];
 for(let i=1;i<order.length;i++)assert.equal(compareVersions(order[i-1],order[i]),-1,order[i-1]+' < '+order[i]);
 assert.equal(compareVersions('v1.4.0-beta.8','1.4.0-beta.8'),0);
 for(const bad of ['1.4','latest','1.4.0-','1.4.0-beta..1','../1.0.0'])assert.equal(parseVersion(bad),null,bad);
 assert.match(PUBLIC_KEY,/BEGIN PUBLIC KEY/);assert.doesNotMatch(PUBLIC_KEY,/__PUBLIC_KEY__/);
});

const asset=(v,extra='')=>[{name:'CueWave-Beta-Setup-'+v+'.exe'+extra,browser_download_url:'https://example.test/'+v+extra,size:3}];
const release=(v,o={})=>({tag_name:'v'+v,name:'CueWave '+v,body:'notes '+v,html_url:'https://github.com/B4251k4/cuewave/releases/tag/v'+v,prerelease:/-/.test(v),draft:false,assets:[...asset(v),...asset(v,'.sig.json')],...o});

test('Release selection: newest newer release with installer and signature',()=>{
 const list=[release('1.4.0-beta.7'),release('1.4.0-beta.9'),release('1.4.0-beta.10',{draft:true}),release('1.4.0-beta.11',{assets:asset('1.4.0-beta.11')}),release('1.5.0-beta.1')];
 const best=pickRelease(list,'1.4.0-beta.8');
 assert.equal(best.version,'1.5.0-beta.1');assert.ok(best.setup);
 assert.equal(pickRelease(list,'1.4.0-beta.8',{prerelease:false}),null,'stable channel ignores betas');
 assert.equal(pickRelease([release('1.4.0-beta.8')],'1.4.0-beta.8'),null,'same version is not an update');
 assert.equal(pickRelease([release('1.4.0-beta.11',{assets:asset('1.4.0-beta.11')})],'1.4.0-beta.8').setup,null,'unsigned release cannot be auto-installed');
 assert.equal(pickRelease([release('1.4.0-beta.9',{html_url:'https://evil.example/x'})],'1.4.0-beta.8').url,'https://github.com/B4251k4/cuewave/releases');
});

test('Beta installs move to the non-beta release names (RC, then stable)',()=>{
 const plain=(v,o={})=>({tag_name:'v'+v,name:'CueWave '+v,body:'',html_url:'https://github.com/B4251k4/cuewave/releases/tag/v'+v,prerelease:/-/.test(v),draft:false,
  assets:[{name:'CueWave-Setup-'+v+'.exe',browser_download_url:'https://example.test/s'+v,size:3},{name:'CueWave-Setup-'+v+'.exe.sig.json',browser_download_url:'https://example.test/g'+v,size:3},{name:'CueWave-'+v+'-Windows-x64.zip',browser_download_url:'https://example.test/z'+v,size:3}],...o});
 const rc=pickRelease([release('1.4.0-beta.11'),plain('1.5.0-rc.1')],'1.4.0-beta.11');
 assert.equal(rc.version,'1.5.0-rc.1');assert.equal(rc.setup.name,'CueWave-Setup-1.5.0-rc.1.exe');assert.equal(rc.portable,'https://example.test/z1.5.0-rc.1');
 assert.equal(pickRelease([plain('1.5.0-rc.1'),plain('1.5.0')],'1.5.0-rc.1').version,'1.5.0');
 // Stabil verzióról már nem kínál bétát/RC-t, csak újabb stabilt.
 assert.equal(pickRelease([plain('1.6.0-rc.1')],'1.5.0',{prerelease:false}),null);
 assert.equal(pickRelease([plain('1.6.0-rc.1'),plain('1.5.1')],'1.5.0',{prerelease:false}).version,'1.5.1');
 // Idegen nevű telepítőt nem fogad el.
 assert.equal(pickRelease([plain('1.5.0',{assets:[{name:'Other-Setup-1.5.0.exe',browser_download_url:'https://x.test/a'},{name:'Other-Setup-1.5.0.exe.sig.json',browser_download_url:'https://x.test/b'}]})],'1.4.0-beta.11').setup,null);
});

const keys=generateKeyPairSync('ed25519'),pub=keys.publicKey.export({type:'spki',format:'pem'});
function manifest(version,file,buffer,key=keys.privateKey){const sha256=createHash('sha256').update(buffer).digest('hex');return {format:'cuewave-update',version,file,size:buffer.length,sha256,signature:sign(null,Buffer.from(signedMessage(version,file,sha256)),key).toString('base64')};}

test('Signature verification rejects tampering, wrong version and foreign keys',()=>{
 const file='CueWave-Beta-Setup-1.4.0-beta.9.exe',buf=Buffer.from('installer');const m=manifest('1.4.0-beta.9',file,buf);
 assert.ok(verifyManifest(m,{version:'1.4.0-beta.9',file,buffer:buf,publicKey:pub}));
 assert.throws(()=>verifyManifest(m,{version:'1.4.0-beta.9',file,buffer:Buffer.from('installeR'),publicKey:pub}),/sérült/);
 assert.throws(()=>verifyManifest(m,{version:'1.4.0-beta.10',file,buffer:buf,publicKey:pub}),/nem ehhez/);
 const forged=manifest('1.4.0-beta.9',file,buf,generateKeyPairSync('ed25519').privateKey);
 assert.throws(()=>verifyManifest(forged,{version:'1.4.0-beta.9',file,buffer:buf,publicKey:pub}),/aláírása érvénytelen/);
 assert.throws(()=>verifyManifest(m,{version:'1.4.0-beta.9',file,buffer:buf}),/aláírása érvénytelen/,'test key is not the release key');
});

function fakeFetch(files){return async url=>{
 if(url in files){const v=files[url];const body=Buffer.isBuffer(v)?v:Buffer.from(typeof v==='string'?v:JSON.stringify(v));return new Response(body,{status:200,headers:{'content-length':String(body.length)}});}
 return new Response('missing',{status:404});
};}

test('Updater downloads, verifies and launches only a correctly signed installer',async()=>{
 const dir=await temp(),store=new JsonStore(dir),setup=Buffer.from('MZ fake installer'),v='1.4.0-beta.9',name='CueWave-Beta-Setup-'+v+'.exe';
 const files={'https://api.test/releases':[release(v)],['https://example.test/'+v]:setup,['https://example.test/'+v+'.sig.json']:manifest(v,name,setup)};
 const launched=[];const u=new Updater({current:'1.4.0-beta.8',store,dataDir:dir,installed:true,fetch:fakeFetch(files),api:'https://api.test/releases',publicKey:pub,launch:f=>launched.push(f)});
 await u.load();const view=await u.check();
 assert.equal(view.available,v);assert.equal(view.canInstall,true);assert.equal(view.latest.notes,'notes '+v);
 await assert.rejects(u.install('1.4.0-beta.10'),/nem érhető el/);
 const r=await u.install(v);assert.equal(launched.length,1);assert.equal(path.basename(launched[0]),name);assert.deepEqual(await readFile(launched[0]),setup);assert.equal(r.version,v);

 // Módosított telepítő: nem indul el semmi.
 const dir2=await temp(),bad=new Updater({current:'1.4.0-beta.8',store:new JsonStore(dir2),dataDir:dir2,installed:true,fetch:fakeFetch({...files,['https://example.test/'+v]:Buffer.from('MZ evil')}),api:'https://api.test/releases',publicKey:pub,launch:f=>launched.push(f)});
 await bad.check();await assert.rejects(bad.install(v),/sérült/);assert.equal(launched.length,1);assert.match(bad.view().error,/sérült/);

 // Portable/forrásból futtatva csak értesít.
 const dir3=await temp(),portable=new Updater({current:'1.4.0-beta.8',store:new JsonStore(dir3),dataDir:dir3,installed:false,fetch:fakeFetch(files),api:'https://api.test/releases',publicKey:pub,launch:f=>launched.push(f)});
 await portable.check();assert.equal(portable.view().canInstall,false);await assert.rejects(portable.install(v),/telepített Windows-kiadásban/);assert.equal(launched.length,1);
});

test('Skip and disable settings persist; network errors are reported, not thrown',async()=>{
 const dir=await temp(),store=new JsonStore(dir);
 const u=new Updater({current:'1.4.0-beta.8',store,dataDir:dir,fetch:fakeFetch({'https://api.test/r':[release('1.4.0-beta.9')]}),api:'https://api.test/r'});
 await u.load();await u.check();assert.equal(u.view().available,'1.4.0-beta.9');
 await u.saveSettings({skipped:'1.4.0-beta.9'});assert.equal(u.view().available,null);assert.equal(u.view().latest.version,'1.4.0-beta.9');
 await u.saveSettings({enabled:false});
 const again=new Updater({current:'1.4.0-beta.8',store:new JsonStore(dir),dataDir:dir,fetch:async()=>{throw new TypeError('fetch failed');}});
 await again.load();assert.equal(again.view().enabled,false);assert.equal(again.view().skipped,'1.4.0-beta.9');
 const v=await again.check();assert.match(v.error,/Nincs kapcsolat/);assert.equal(v.available,null);
 const missing=new Updater({current:'1.4.0-beta.8',store,dataDir:dir,fetch:fakeFetch({}),api:'https://api.test/none'});
 assert.match((await missing.check()).error,/nem nyilvános/);
});

test('Server exposes update state and endpoints from the release feed',async()=>{
 const feed=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify([release('9.0.0-beta.1')]));});
 await new Promise(r=>feed.listen(0,'127.0.0.1',r));const dir=await temp(),port=13087,base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',CUEWAVE_DATA:dir,CUEWAVE_NO_UPDATE_CHECK:'1',CUEWAVE_NO_MEDIA_HELPER:'1',CUEWAVE_UPDATE_API:'http://127.0.0.1:'+feed.address().port+'/releases'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('timeout')),8000);child.stdout.once('data',()=>{clearTimeout(t);resolve();});child.once('exit',c=>reject(Error('exit '+c)));});
  const post=(p,b)=>fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify(b)});
  let a=await (await fetch(base+'/api/admin')).json();
  assert.equal(a.version,JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version);assert.equal(a.update.available,null);assert.equal(a.update.enabled,true);
  const c=await (await post('/api/update/check',{})).json();assert.equal(c.available,'9.0.0-beta.1');assert.equal(c.canInstall,false);
  assert.equal((await (await fetch(base+'/api/desktop')).json()).updateVersion,'9.0.0-beta.1');
  assert.equal((await post('/api/update/install',{version:'9.0.0-beta.1'})).status,400,'portable/source run never auto-installs');
  assert.equal((await (await post('/api/update/skip',{version:'9.0.0-beta.1'})).json()).available,null);
  assert.equal((await (await post('/api/update/settings',{enabled:false})).json()).enabled,false);
  assert.equal((await post('/api/update/settings',{enabled:'yes'})).status,400);
  assert.equal((await fetch(base+'/api/update/check',{method:'POST',headers:{'Content-Type':'application/json',Origin:'http://evil.example'},body:'{}'})).status,403);
 }finally{child.kill();feed.close();}
});
