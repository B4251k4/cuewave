import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {defaults,validate} from '../settings.mjs';
const dir=await mkdtemp(path.join(os.tmpdir(),'cuewave-test-'));
const port=13080,base='http://127.0.0.1:'+port;
let child;
async function start(){
 child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',CUEWAVE_DATA:dir},stdio:['ignore','pipe','pipe']});
 let errors='';child.stderr.on('data',c=>errors+=c);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server startup timeout: '+errors)),8000);child.stdout.once('data',()=>{clearTimeout(timer);resolve();});child.once('error',reject);child.once('exit',code=>{clearTimeout(timer);if(code)reject(Error('Server failed: '+errors));});});
}
async function stop(){if(!child||child.exitCode!==null)return;const done=new Promise(r=>child.once('exit',r));child.kill();await done;}
after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
await start();
const post=(p,b,origin=base)=>fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(b)});
let key;
test('Settings reject scripts, invalid values and unknown keys',()=>{
 assert.throws(()=>validate({tint:'url(javascript:alert(1))'}));assert.throws(()=>validate({width:-10}));assert.throws(()=>validate({skin:'custom'}));assert.throws(()=>validate(JSON.parse('{"__proto__":"x"}')));assert.throws(()=>validate({idleCover:'data:image/svg+xml;base64,PHN2Zz4='}));assert.equal(validate({hidePause:true}).hidePause,true);
});
test('Legacy idle images are discarded and new image uploads are rejected',async()=>{
 const old='data:image/png;base64,aGVsbG8=';assert.equal(validate({...defaults,idleCover:old}).idleCover,'');
 assert.equal((await post('/api/settings',{...defaults,idleCover:old})).status,400);
 const logo=await fetch(base+'/cuewave-logo.svg');assert.equal(logo.status,200);assert.match(await logo.text(),/CueWave/);
});
test('Language is validated, protected and included in overlay output',async()=>{
 assert.equal((await post('/api/language',{language:'xx'})).status,400);assert.equal((await post('/api/language',{language:'pt-BR'})).status,400);
 assert.equal((await post('/api/language',{language:'en'},'http://evil.example')).status,403);
 assert.equal((await post('/api/language',{language:'en'})).status,200);
 const admin=await(await fetch(base+'/api/admin')).json();assert.equal(admin.language,'en');
 const output=await(await fetch(base+'/api/state?key='+admin.key)).json();assert.equal(output.language,'en');
});
test('Local admin, secret overlay key, no token or data-file exposure',async()=>{
 const r=await fetch(base+'/api/admin');assert.equal(r.status,200);const a=await r.json();key=a.key;assert.equal(key.length,48);assert.equal(a.connected,false);assert.equal(a.access_token,undefined);
 assert.equal((await fetch(base+'/api/state')).status,403);assert.equal((await fetch(base+'/api/state?key=wrong')).status,403);
 assert.equal((await fetch(base+'/data/spotify.json')).status,404);
 const s=await (await fetch(base+'/api/state?key='+key)).json();assert.equal(s.track,null);assert.equal(s.key,undefined);
});
test('Cross-origin writes rejected and malformed input bounded',async()=>{
 assert.equal((await post('/api/settings',defaults,'http://evil.example')).status,403);
 assert.equal((await post('/api/settings',{...defaults,width:-20})).status,400);
 assert.equal((await post('/api/connect',{clientId:'bad'})).status,400);
 assert.equal((await fetch(base+'/callback?state=wrong&code=wrong')).status,400);
});
test('Demo progress, pause, next and switching back to live',async()=>{
 await post('/api/mode',{mode:'demo'});let s=await (await fetch(base+'/api/state?key='+key)).json();assert.equal(s.track.id,'demo-1');assert.equal(s.track.playing,true);
 await post('/api/demo',{action:'pause'});s=await(await fetch(base+'/api/state?key='+key)).json();assert.equal(s.track.playing,false);const position=s.track.position;
 await new Promise(r=>setTimeout(r,40));s=await(await fetch(base+'/api/state?key='+key)).json();assert.equal(s.track.position,position);
 await post('/api/demo',{action:'next'});s=await(await fetch(base+'/api/state?key='+key)).json();assert.equal(s.track.id,'demo-2');
 await post('/api/mode',{mode:'live'});s=await(await fetch(base+'/api/state?key='+key)).json();assert.equal(s.track,null);assert.equal(s.mode,'live');
});
test('OAuth uses PKCE and exact loopback callback without secret',async()=>{
 const r=await post('/api/connect',{clientId:'a'.repeat(32)});assert.equal(r.status,200);const u=new URL((await r.json()).url);assert.equal(u.origin,'https://accounts.spotify.com');assert.equal(u.searchParams.get('redirect_uri'),base+'/callback');assert.equal(u.searchParams.get('code_challenge_method'),'S256');assert.equal(u.searchParams.get('scope'),'user-read-currently-playing');assert.ok(u.searchParams.get('state'));assert.equal(u.searchParams.get('client_secret'),null);
});
test('Settings and OBS key survive restart; demo never persists as live',async()=>{
 assert.equal((await post('/api/settings',{...defaults,skin:'gallery',tint:'#112233'})).status,200);await stop();await start();let s=await(await fetch(base+'/api/admin')).json();assert.equal(s.settings.skin,'gallery');assert.equal(s.settings.tint,'#112233');assert.equal(s.key,key);assert.equal(s.mode,'live');assert.equal(s.language,'en');
});
test('Shutdown requires local origin, POST and confirmation, exits cleanly and preserves data',async()=>{
 assert.equal((await fetch(base+'/api/shutdown')).status,405);
 assert.equal((await post('/api/shutdown',{confirm:true},'http://evil.example')).status,403);
 assert.equal((await post('/api/shutdown',{})).status,400);
 assert.equal((await fetch(base+'/api/admin')).status,200);
 const exited=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Shutdown timeout')),4000);child.once('exit',code=>{clearTimeout(timer);resolve(code);});});
 const r=await post('/api/shutdown',{confirm:true});assert.equal(r.status,200);assert.equal((await r.json()).stopping,true);assert.equal(await exited,0);
 await assert.rejects(()=>fetch(base+'/api/admin'));
 await start();const a=await(await fetch(base+'/api/admin')).json();assert.equal(a.key,key);assert.equal(a.settings.skin,'gallery');assert.equal(a.settings.tint,'#112233');
});
