import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm,copyFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {JsonStore,dataDirectory,migrateAppData} from '../persistence.mjs';
import {defaults} from '../settings.mjs';
const root=await mkdtemp(path.join(os.tmpdir(),'cuewave-persistence-'));
let child;
after(async()=>{if(child&&child.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill();await done;}await rm(root,{recursive:true,force:true});});
test('Windows launches share a profile folder outside AppData virtualization, including legacy startup arguments',()=>{
 const env={LOCALAPPDATA:path.join(root,'local')},home=path.join(root,'home');
 assert.equal(dataDirectory('full',env,'win32',home),path.join(home,'.cuewave'));
 assert.equal(dataDirectory('full',{...env,LOCALAPPDATA:path.join(root,'packaged-view')},'win32',home),path.join(home,'.cuewave'));
 assert.equal(dataDirectory('full',{...env,CUEWAVE_DATA:path.join(env.LOCALAPPDATA,'CueWave')},'win32',home),path.join(home,'.cuewave'));
 assert.equal(dataDirectory('demo',env,'win32'),path.join(env.LOCALAPPDATA,'CueWave Demo'));
 assert.equal(dataDirectory('full',{...env,CUEWAVE_DATA:path.join(root,'isolated')},'win32'),path.join(root,'isolated'));
});
test('Acknowledged writes have identical synced recovery snapshots; corrupted primary is restored',async()=>{
 const dir=path.join(root,'store');await mkdir(dir);const store=new JsonStore(dir);
 await store.save('profiles.json',{version:1,items:[{name:'Latest acknowledged state'}]});
 assert.equal(await readFile(path.join(dir,'profiles.json'),'utf8'),await readFile(path.join(dir,'profiles.json.bak'),'utf8'));
 await writeFile(path.join(dir,'profiles.json'),'{interrupted');
 const restored=await store.read('profiles.json',null);assert.equal(restored.items[0].name,'Latest acknowledged state');
 assert.equal(store.recovered[0],'profiles.json');assert.ok((await readdir(dir)).some(n=>n.startsWith('profiles.json.corrupt-')));
});
test('Valid pre-upgrade files receive a recovery copy before new settings are changed',async()=>{
 const dir=path.join(root,'pre-upgrade');await mkdir(dir);const store=new JsonStore(dir);
 const original={clientId:'5'.repeat(32),refresh_token:'fixture-existing'};await writeFile(path.join(dir,'spotify.json'),JSON.stringify(original));
 assert.deepEqual(await store.read('spotify.json',{}),original);assert.deepEqual(JSON.parse(await readFile(path.join(dir,'spotify.json.bak'),'utf8')),original);
 await writeFile(path.join(dir,'spotify.json.bak'),'{bad backup');assert.deepEqual(await store.read('spotify.json',{}),original);assert.deepEqual(JSON.parse(await readFile(path.join(dir,'spotify.json.bak'),'utf8')),original);
});
test('Interrupted migration resumes its saved snapshot even if the old location disappears',async()=>{
 const destination=path.join(root,'resumed'),store=new JsonStore(destination);const files={'overlay-key.json':'d'.repeat(48),'spotify-client.json':{clientId:'4'.repeat(32)}};
 await store.save('migration.json',{version:1,complete:false,files});await store.save('overlay-key.json',files['overlay-key.json']);
 assert.equal(await migrateAppData(path.join(root,'no-longer-exists'),destination),true);assert.deepEqual(await store.read('spotify-client.json',null),files['spotify-client.json']);assert.equal((await store.read('migration.json',null)).complete,true);
});
test('Unreadable data without valid recovery never silently resets; pending temp files are ignored',async()=>{
 const dir=path.join(root,'bad');await mkdir(dir);const store=new JsonStore(dir);await writeFile(path.join(dir,'ui.json'),'{broken');
 await assert.rejects(()=>store.read('ui.json',{}));assert.equal(await readFile(path.join(dir,'ui.json'),'utf8'),'{broken');
 await store.save('overlay-key.json','a'.repeat(48));await writeFile(path.join(dir,'overlay-key.json.orphan.tmp'),'{partial');assert.equal(await store.read('overlay-key.json',null),'a'.repeat(48));
 await rm(path.join(dir,'overlay-key.json'));assert.equal(await store.read('overlay-key.json',null),'a'.repeat(48));
});
test('Migration preserves source and existing identities instead of merging unrelated folders',async()=>{
 const old=path.join(root,'legacy'),destination=path.join(root,'migrated');await mkdir(old);await mkdir(destination);
 await writeFile(path.join(old,'overlay-key.json'),JSON.stringify('b'.repeat(48)));await writeFile(path.join(old,'spotify.json'),JSON.stringify({clientId:'1'.repeat(32)}));
 assert.equal(await migrateAppData(old,destination),true);assert.equal(await readFile(path.join(destination,'overlay-key.json'),'utf8'),await readFile(path.join(old,'overlay-key.json'),'utf8'));
 await writeFile(path.join(old,'overlay-key.json'),JSON.stringify('c'.repeat(48)));assert.equal(await migrateAppData(old,destination),false);assert.equal(JSON.parse(await readFile(path.join(destination,'overlay-key.json'),'utf8')),'b'.repeat(48));
 const backupOnly=path.join(root,'existing-backup');await mkdir(backupOnly);await writeFile(path.join(backupOnly,'overlay-key.json.bak'),JSON.stringify('e'.repeat(48)));
 assert.equal(await migrateAppData(old,backupOnly),false);assert.equal(await new JsonStore(backupOnly).read('overlay-key.json',null),'e'.repeat(48),'Existing recovery identity must not be replaced by migration');
});
const apps=[path.join(root,'app-a'),path.join(root,'app-b')],port=13194,base='http://127.0.0.1:'+port;
for(const app of apps){await mkdir(app);for(const f of ['server.mjs','settings.mjs','profiles.mjs','media.mjs','obs.mjs','persistence.mjs','browser.mjs','updates.mjs','package.json','edition.json'])await copyFile(new URL('../'+f,import.meta.url),path.join(app,f));}
const environment={...process.env,PORT:String(port),HOST:'127.0.0.1',LOCALAPPDATA:path.join(root,'account'),CUEWAVE_NO_MEDIA_HELPER:'1'};environment.CUEWAVE_DATA=path.join(root,'account','CueWave-test');
if(process.platform!=='win32')environment.CUEWAVE_DATA=path.join(root,'account','CueWave');
const persistent=dataDirectory('full',environment);
await writeFile(path.join(root,'offline-spotify.mjs'),`const original=globalThis.fetch;globalThis.fetch=async(url,options)=>String(url).startsWith('https://api.spotify.com/')?new Response(null,{status:204}):String(url).startsWith('https://accounts.spotify.com/')?new Response(JSON.stringify({access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600}),{status:200,headers:{'Content-Type':'application/json'}}):original(url,options);`);
async function start(index=0){
 child=spawn(process.execPath,['--import',pathToFileURL(path.join(root,'offline-spotify.mjs')).href,path.join(apps[index],'server.mjs')],{cwd:index?root:apps[index],env:environment,stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{let error='';const timeout=setTimeout(()=>reject(Error('Startup timeout')),10000);child.stderr.on('data',b=>error+=b);child.stdout.once('data',()=>{clearTimeout(timeout);resolve();});child.once('exit',c=>{clearTimeout(timeout);reject(Error('Startup '+c+': '+error));});});
}
async function crash(){const done=new Promise(r=>child.once('exit',r));child.kill('SIGKILL');await done;}
async function graceful(){const done=new Promise(r=>child.once('exit',r));assert.equal((await post('/api/shutdown',{confirm:true})).status,200);await done;}
const get=async()=>{const response=await fetch(base+'/api/admin');assert.equal(response.status,200);return response.json();};
const post=async(route,body,origin=base)=>{if(route==='/api/overlay-address'&&body.revision===undefined)body={...body,revision:(await get()).overlayAddressRevision};return fetch(base+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});};
let expected;
test('Client ID before authorization, host, profiles, source, language and OBS configuration survive abrupt exit and moved app',async()=>{
 await start();const initial=await get();assert.equal(initial.dataPath,persistent);
 assert.equal((await post('/api/spotify-config',{clientId:'2'.repeat(32)})).status,200);
 assert.equal((await post('/api/overlay-address',{address:'http://localhost:'+port})).status,200);
 const created=await post('/api/profiles',{action:'create',name:'Persistent test'});assert.equal(created.status,200);
 assert.equal((await post('/api/settings',{...defaults,skin:'neon',tint:'#ea96aa',width:680})).status,200);
 assert.equal((await post('/api/source',{mode:'windows',appId:'Chrome'})).status,200);
 const profile=(await get()).profiles.activeId;
 assert.equal((await post('/api/obs',{enabled:false,url:'ws://127.0.0.1:4455',password:'fixture-password',rules:[{scene:'Fixture',profileId:profile,visible:true}]})).status,200);
 await Promise.all([post('/api/language',{language:'en'}),post('/api/overlay-address',{address:'http://localhost:'+port})]);
 expected=await get();await crash();await start(1);const restored=await get();
 for(const field of ['clientId','key','overlayAddress','language','settings','source','profiles'])assert.deepEqual(restored[field],expected[field],field);
 assert.equal(restored.obs.hasPassword,true);assert.deepEqual(restored.obs.rules,expected.obs.rules);assert.equal(restored.dataPath,persistent);
 assert.equal((await post('/api/overlay-address',{address:'https://evil.example'})).status,400);assert.equal((await post('/api/spotify-config',{clientId:'3'.repeat(32)},'http://evil.example')).status,403);
 await graceful();await start(0);assert.equal((await get()).key,expected.key);await graceful();
});
test('Saved Spotify credentials and an unexpired connection survive process restart without external network access',async()=>{
 const store=new JsonStore(persistent);await store.save('spotify.json',{clientId:'2'.repeat(32),refresh_token:'fixture-refresh',access_token:'fixture-access',expires:Date.now()+3600000});
 await start(1);let a=await get();assert.equal(a.connected,true);assert.equal(a.clientId,expected.clientId);await crash();await start(0);a=await get();assert.equal(a.connected,true);assert.equal(a.key,expected.key);assert.equal(a.overlayAddress,expected.overlayAddress);await graceful();
});
test('Corruption recovers the most recently acknowledged key, profile, Client ID, host, credentials and OBS rules',async()=>{
 for(const name of ['overlay-key.json','profiles.json','spotify-client.json','ui.json','overlay-address.json','spotify.json','obs.json'])await writeFile(path.join(persistent,name),'{broken');
 await start(1);const a=await get();for(const field of ['clientId','key','overlayAddress','language','settings','source','profiles'])assert.deepEqual(a[field],expected[field],field);assert.equal(a.connected,true);assert.equal(a.recoveredFiles.length,7);await graceful();
});
test('Upgrading an existing Spotify account retains its Client ID even after disconnect and restart',async()=>{
 const legacy=path.join(root,'existing-account');environment.CUEWAVE_DATA=legacy;const store=new JsonStore(legacy);
 await store.save('spotify.json',{clientId:'6'.repeat(32),refresh_token:'fixture-existing',access_token:'fixture-access',expires:Date.now()+3600000});
 await start();assert.equal((await get()).clientId,'6'.repeat(32));assert.equal((await post('/api/disconnect',{})).status,200);await crash();await start(1);
 const restored=await get();assert.equal(restored.connected,false);assert.equal(restored.clientId,'6'.repeat(32));await graceful();
});

test('Installer language writes and stale dashboard requests cannot overwrite the saved OBS address or key',async()=>{
 await start();let a=await get();const oldKey=a.key;
 assert.equal((await post('/api/overlay-address',{address:'http://localhost:'+port,revision:a.overlayAddressRevision})).status,200);
 const committed=await get();await crash();const store=new JsonStore(environment.CUEWAVE_DATA);
 await store.save('ui.json',{language:'en',address:'http://127.0.0.1:'+port}); // Older installer language file or stale legacy preference.
 await start(1);a=await get();assert.equal(a.overlayAddress,committed.overlayAddress);assert.equal(a.key,oldKey);assert.equal(a.overlayAddressRevision,committed.overlayAddressRevision);
 const stale=await post('/api/overlay-address',{address:'http://127.0.0.1:'+port,revision:'stale-tab'});assert.equal(stale.status,409);
 const legacy=await fetch(base+'/api/overlay-address',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({address:'http://127.0.0.1:'+port})});assert.equal(legacy.status,409);
 assert.equal((await get()).overlayAddress,committed.overlayAddress);
 const writes=await Promise.all([post('/api/overlay-address',{address:'http://127.0.0.1:'+port,revision:a.overlayAddressRevision}),post('/api/overlay-address',{address:'http://localhost:'+port,revision:a.overlayAddressRevision})]);assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
 const latest=await get();await graceful();await start(0);assert.equal((await get()).overlayAddress,latest.overlayAddress);assert.equal((await get()).key,oldKey);await graceful();
});


test('Verified full checkpoint restores missing key/OBS files instead of creating another identity',async()=>{
 environment.CUEWAVE_DATA=path.join(root,'full-checkpoint');await start();let a=await get();
 await post('/api/obs',{enabled:false,url:'ws://127.0.0.1:4455',password:'fixture-persistent-password',rules:[]});
 assert.equal((await post('/api/save-all',{key:'stale-key'})).status,409);
 const r=await post('/api/save-all',{key:a.key});assert.equal(r.status,200);const result=await r.json();assert.equal(result.verified,true);assert.equal(result.files.length,9);
 const checkpoint=JSON.parse(await readFile(path.join(environment.CUEWAVE_DATA,'checkpoint.json'),'utf8'));assert.equal(checkpoint.files['overlay-key.json'],a.key);assert.equal(checkpoint.files['obs.json'].password,'fixture-persistent-password');
 await crash();for(const file of ['overlay-key.json','obs.json'])for(const suffix of ['', '.bak'])await rm(path.join(environment.CUEWAVE_DATA,file+suffix));
 await start();const b=await get();assert.equal(b.key,a.key);assert.equal(b.obs.hasPassword,true);assert.ok(b.recoveredFiles.includes('overlay-key.json'));await graceful();
});

test('Full checkpoint never acknowledges success when disk readback differs',async()=>{
 const dir=path.join(root,'readback-fault');const store=new JsonStore(dir),atomic=store.atomic.bind(store);
 store.atomic=async(file,text)=>atomic(file,file.endsWith('obs.json')?JSON.stringify({wrong:true}):text);
 await assert.rejects(store.checkpoint({'overlay-key.json':'a'.repeat(48),'obs.json':{enabled:false,password:'fixture'}}),/visszaolvasott/);
 await assert.rejects(readFile(path.join(dir,'checkpoint.json')),/ENOENT/);
});
