import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {BrowserFeed,browserFrame} from '../browser.mjs';
import {collectTrack} from '../extension/sample.js';
const track={id:'youtube-song-1',title:'Music tab',artist:'Test artist',cover:'https://i.ytimg.com/vi/abcdefg/hqdefault.jpg',duration:180000,position:14000,playing:true};
test('Browser metadata is bounded; stale feeds go idle instead of selecting another app',()=>{
 const feed=new BrowserFeed('a'.repeat(48));assert.equal(feed.authorized('Bearer '+ 'a'.repeat(48)),true);assert.equal(feed.authorized('Bearer wrong'),false);
 feed.receive({track,tab:'YouTube'},1000);assert.equal(feed.track(2000).title,track.title);assert.equal(feed.track(16000),null);
 assert.equal(browserFrame({track:{...track,cover:'http://127.0.0.1/private'}}).track.cover,'');
 assert.equal(browserFrame({track:{...track,position:190000}}).track.position,180000);
 for(const invalid of [{...track,position:NaN},{...track,playing:'yes'},{...track,duration:-1}])assert.throws(()=>browserFrame({track:invalid}));
 feed.receive({track:null});assert.equal(feed.track(),null);
});
test('YouTube page reader follows seek, pause and SPA track changes; live streams have no fake duration',()=>{
 const video={paused:false,ended:false,duration:180,currentTime:14,readyState:4};
 const doc={location:new URL('https://www.youtube.com/watch?v=abcdefghi'),title:'Fallback - YouTube',querySelectorAll:()=>[video],querySelector:s=>s==='ytd-watch-metadata h1'?{textContent:'Song one'}:s==='ytd-channel-name a'?{textContent:'Artist'}:null};
 const one=collectTrack(doc,{});assert.equal(one.title,'Song one');assert.equal(one.position,14000);assert.equal(one.playing,true);assert.match(one.cover,/abcdefghi/);
 video.paused=true;video.currentTime=51.5;assert.equal(collectTrack(doc,{}).position,51500);assert.equal(collectTrack(doc,{}).playing,false);
 doc.location=new URL('https://www.youtube.com/watch?v=anotherSong');assert.notEqual(collectTrack(doc,{}).id,one.id);
 video.duration=Infinity;assert.equal(collectTrack(doc,{}).duration,0);
 doc.querySelectorAll=()=>[];assert.equal(collectTrack(doc,{}),null);
});
test('Extension worker accepts only the pinned top-frame tab and persists pin across worker restarts',async()=>{
 const code=await readFile(new URL('../extension/worker.js',import.meta.url),'utf8');
 const local={base:'http://127.0.0.1:13196',token:'a'.repeat(48),pin:{id:7,url:'https://www.youtube.com/watch?v=abcdefghi'}},sent=[],injected=[];let listener;
 const storage={get:async keys=>Object.fromEntries(keys.filter(k=>k in local).map(k=>[k,local[k]])),set:async value=>Object.assign(local,value),remove:async k=>delete local[k]};
 const chrome={storage:{local:storage,session:{set:async()=>{}}},runtime:{getURL:p=>'chrome-extension://'+'b'.repeat(32)+'/'+p,onStartup:{addListener(){}},onMessage:{addListener(fn){listener=fn;}}},tabs:{query:async()=>[{id:7,url:local.pin?.url}],onUpdated:{addListener(){}},onRemoved:{addListener(){}},get:async id=>({id,url:'https://www.youtube.com/watch?v=abcdefghi'})},scripting:{executeScript:async request=>injected.push(request.target.tabId)}};
 const context={chrome,URL,AbortSignal,fetch:async(url,options)=>{sent.push(JSON.parse(options.body));return {ok:true};}};
 vm.runInNewContext(code,context);await new Promise(r=>setImmediate(r));assert.deepEqual(injected,[7]);
 const send=(msg,sender)=>new Promise(resolve=>{if(listener(msg,sender,resolve)!==true)resolve(undefined);});
 await send({type:'frame',track:{...track,title:'Other Twitch tab'},url:'https://twitch.tv/test'},{tab:{id:8,url:'https://twitch.tv/test'},frameId:0});assert.equal(sent.length,0);
 await send({type:'frame',track,url:local.pin.url},{tab:{id:7,url:local.pin.url},frameId:1});assert.equal(sent.length,0);
 await send({type:'frame',track,url:local.pin.url},{tab:{id:7,url:local.pin.url},frameId:0});assert.equal(sent.length,1);assert.equal(sent[0].track.title,track.title);
 await send({type:'unpin'},{tab:{id:8},url:'https://twitch.tv/test'});assert.equal(local.pin.id,7,'Content tabs cannot change selection');
 injected.length=0;vm.runInNewContext(code,{...context});await new Promise(r=>setImmediate(r));assert.deepEqual(injected,[7]);
});
const dir=await mkdtemp(path.join(os.tmpdir(),'cuewave-browser-')),port=13196,base='http://127.0.0.1:'+port;
let child;
async function start(){child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,CUEWAVE_DATA:dir,PORT:String(port),HOST:'127.0.0.1',CUEWAVE_NO_MEDIA_HELPER:'1'},stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{let error='';child.stderr.on('data',b=>error+=b);child.stdout.once('data',resolve);child.once('exit',c=>reject(Error('Startup '+c+': '+error)));});}
async function stop(){if(child?.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill('SIGKILL');await done;}}
after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
const admin=async()=>fetch(base+'/api/admin').then(r=>r.json());
const post=(p,b,headers={Origin:base})=>fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(b)});
test('Paired extension updates keyed OBS output; wrong origin/key rejected; pairing and source survive crash',async()=>{
 await start();let a=await admin();const pairing=a.browser.token,key=a.key,extensionOrigin='chrome-extension://'+'b'.repeat(32),headers={Origin:extensionOrigin,Authorization:'Bearer '+pairing};
 assert.equal((await post('/api/source',{mode:'browser',appId:''})).status,200);
 assert.equal((await post('/api/browser/feed',{track},{})).status,403);
 assert.equal((await post('/api/browser/feed',{track},{...headers,Origin:'http://evil.example'})).status,403);
 assert.equal((await post('/api/browser/feed',{track},{...headers,Authorization:'Bearer '+key})).status,403,'Overlay read key cannot publish');
 const preflight=await fetch(base+'/api/browser/feed',{method:'OPTIONS',headers:{Origin:extensionOrigin}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),extensionOrigin);
 assert.equal((await post('/api/browser/feed',{track,tab:'Pinned music'},headers)).status,200);
 const state=()=>fetch(base+'/api/state?key='+key).then(r=>r.json());let s=await state();assert.equal(s.track.title,track.title);assert.equal(s.source.mode,'browser');assert.equal(s.browser,undefined);assert.equal(JSON.stringify(s).includes(pairing),false);
 await post('/api/browser/feed',{track:{...track,position:51500,playing:false}},headers);s=await state();assert.equal(s.track.position,51500);assert.equal(s.track.playing,false);
 await post('/api/browser/feed',{track:{...track,id:'new-song',title:'Song two',position:0}},headers);assert.equal((await state()).track.title,'Song two');
 await stop();await start();a=await admin();assert.equal(a.browser.token,pairing);assert.equal(a.key,key);assert.equal(a.source.mode,'browser');assert.equal((await state()).track,null,'Do not replay stale data after restart');
 await post('/api/browser/feed',{track},headers);assert.equal((await state()).track.title,track.title);
 assert.equal((await post('/api/browser/reset',{})).status,200);assert.equal((await post('/api/browser/feed',{track},headers)).status,403);assert.equal((await state()).track,null);await stop();
});
