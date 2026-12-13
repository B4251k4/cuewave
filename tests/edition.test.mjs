import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {defaults} from '../settings.mjs';
const data=await mkdtemp(path.join(os.tmpdir(),'cuewave-full-')),base='http://127.0.0.1:13088';let child;
async function start(){child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:'13088',HOST:'127.0.0.1',CUEWAVE_DATA:data,CUEWAVE_NO_MEDIA_HELPER:'1'},stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{let error='';child.stderr.on('data',c=>error+=c);child.stdout.once('data',resolve);child.once('exit',c=>reject(Error(c+': '+error)));});}
async function stop(){if(child?.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill();await done;}}
after(async()=>{await stop();await rm(data,{recursive:true,force:true});});
const get=async p=>{const r=await fetch(base+p);assert.equal(r.status,200);return r.json();};
const post=(p,b)=>fetch(base+p,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(b)});
test('One full release exposes sharing, multiple profiles and OBS without a watermark',async()=>{
 await start();const a=await get('/api/admin');assert.equal(a.capabilities.edition,'full');assert.equal(a.capabilities.watermark,false);assert.equal(a.capabilities.profileSharing,true);assert.equal(a.capabilities.obsScenes,true);
 assert.equal((await post('/api/profiles',{action:'create',name:'Streamer test'})).status,200);
 assert.equal((await get('/api/admin')).profiles.items.length,2);
});
test('Retro designs survive export, import and a real server restart',async()=>{
 for(const skin of ['retroamp','pixel-deck','studio-rack']){
  assert.equal((await post('/api/settings',{...defaults,skin})).status,200);
  const a=await get('/api/admin'),p=await get('/api/profiles/export?id='+a.profiles.activeId);
  assert.equal(p.settings.skin,skin);assert.equal((await post('/api/profiles',{action:'import',profile:p})).status,200);
 }
 const before=await get('/api/admin');await stop();await start();const a=await get('/api/admin');assert.equal(a.key,before.key);assert.equal(a.settings.skin,'studio-rack');assert.equal(a.profiles.items.length,5);
});
test('All ten themed variants retain their own exported/imported settings across restart',async()=>{
 const families=['night-drive','apex','neon-district','vice-radio','matchday'];
 const expected=[];
 for(const family of families)for(const suffix of ['', '-compact']){
  const skin=family+suffix,width=suffix?320:760;
  assert.equal((await post('/api/profiles',{action:'create',name:skin+' original'})).status,200);
  assert.equal((await post('/api/settings',{...defaults,skin,width,hidePause:true})).status,200);
  const a=await get('/api/admin'),p=await get('/api/profiles/export?id='+a.profiles.activeId);
  assert.equal(p.settings.skin,skin);assert.equal(p.settings.width,width);
  const r=await post('/api/profiles',{action:'import',profile:{...p,name:skin}});assert.equal(r.status,200);
  const imported=await get('/api/admin');expected.push([imported.profiles.activeId,skin,width]);
 }
 await stop();await start();
 const a=await get('/api/admin');
 for(const [id,skin,width]of expected){const s=await get('/api/state?key='+a.key+'&profile='+id);assert.equal(s.settings.skin,skin);assert.equal(s.settings.width,width);assert.equal(s.settings.hidePause,true);}
});
test('All themed artwork and styles are served to OBS without third-party resources',async()=>{
 for(const family of ['night-drive','apex','neon-district','vice-radio','matchday']){
  const r=await fetch(base+'/theme-'+family+'.svg');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/image\/svg\+xml/);
  const svg=await r.text();assert.match(svg,/<svg/);assert.doesNotMatch(svg,/<script|<image|<foreignObject|href=/i);
 }
 const css=await fetch(base+'/themed-skins.css');assert.equal(css.status,200);assert.match(css.headers.get('content-type'),/text\/css/);
});
test('Sample preview remains available without creating a limited product edition',async()=>{
 assert.equal((await post('/api/mode',{mode:'demo'})).status,200);
 const a=await get('/api/admin'),s=await get('/api/state?key='+a.key);
 assert.equal(s.capabilities.edition,'full');assert.equal(s.capabilities.watermark,false);
 assert.equal((await post('/api/mode',{mode:'live'})).status,200);
});
