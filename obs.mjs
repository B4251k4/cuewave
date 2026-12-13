import {createHash,randomUUID} from 'node:crypto';
export function obsConfig(input={},previous={}){
 const enabled=input.enabled??previous.enabled??false,url=input.url??previous.url??'ws://127.0.0.1:4455',password=input.password??previous.password??'',rules=input.rules??previous.rules??[];
 if(typeof enabled!=='boolean'||typeof url!=='string'||url.length>500||typeof password!=='string'||password.length>1000||!Array.isArray(rules)||rules.length>100)throw Error('Érvénytelen OBS-beállítások.');
 let u;try{u=new URL(url);}catch{throw Error('Érvénytelen OBS WebSocket-cím.');}
 if(!['ws:','wss:'].includes(u.protocol)||u.username||u.password||u.hash||u.search||u.pathname!=='/')throw Error('OBS-címként ws:// vagy wss:// kiszolgálót adj meg.');
 const names=new Set();const clean=rules.map(r=>{if(!r||typeof r.scene!=='string'||!r.scene.trim()||r.scene.length>200||names.has(r.scene)||typeof r.profileId!=='string'||r.profileId.length>80||typeof r.visible!=='boolean')throw Error('Érvénytelen vagy ismétlődő jelenetszabály.');names.add(r.scene);return {scene:r.scene,profileId:r.profileId,visible:r.visible};});
 return {enabled,url:u.href,password,rules:clean};
}
export function obsAuthentication(password,salt,challenge){const hash=v=>createHash('sha256').update(v).digest('base64');return hash(hash(password+salt)+challenge);}
export class ObsConnection {
 constructor(){this.config=obsConfig();this.socket=null;this.connected=false;this.currentScene='';this.scenes=[];this.message='OBS-jelenetváltás kikapcsolva.';this.pending=new Map();this.retry=null;this.generation=0;}
 configure(config){this.stop();this.config=config;if(config.enabled)this.connect();else this.message='OBS-jelenetváltás kikapcsolva.';}
 connect(){
  if(!this.config.enabled)return;const generation=++this.generation;this.message='Kapcsolódás az OBS-hez…';let socket;
  try{socket=new WebSocket(this.config.url);}catch{this.message='Az OBS WebSocket-cím nem érhető el.';this.schedule(generation);return;}
  this.socket=socket;
  const timeout=setTimeout(()=>{if(generation===this.generation&&!this.connected)socket.close();},6000);timeout.unref();
  socket.addEventListener('message',async e=>{if(generation!==this.generation)return;try{
   const {op,d}=JSON.parse(typeof e.data==='string'?e.data:await e.data.text());
   if(op===0){const identify={rpcVersion:1,eventSubscriptions:4};if(d.authentication)identify.authentication=obsAuthentication(this.config.password,d.authentication.salt,d.authentication.challenge);socket.send(JSON.stringify({op:1,d:identify}));}
   if(op===2){clearTimeout(timeout);this.connected=true;this.message='OBS kapcsolódva';await this.refresh();}
   if(op===5&&d.eventType==='CurrentProgramSceneChanged'){this.currentScene=d.eventData.sceneName;}
   if(op===5&&['SceneListChanged','SceneCreated','SceneRemoved','SceneNameChanged'].includes(d.eventType))this.refresh().catch(()=>{});
   if(op===7){const task=this.pending.get(d.requestId);if(task){this.pending.delete(d.requestId);clearTimeout(task.timer);d.requestStatus.result?task.resolve(d.responseData||{}):task.reject(Error(d.requestStatus.comment||'OBS-kérés sikertelen.'));}}
  }catch(err){this.message=err.message||'Érvénytelen OBS-válasz.';}});
  socket.addEventListener('error',()=>{if(generation===this.generation)this.message='OBS nem elérhető. Ellenőrizd a címet, a portot és a jelszót.';});
  socket.addEventListener('close',e=>{clearTimeout(timeout);if(generation!==this.generation)return;this.connected=false;this.currentScene='';this.message=e.code===4009?'Hibás OBS WebSocket-jelszó.':'OBS-kapcsolat megszakadt; újrapróbálkozás…';for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('OBS-kapcsolat megszakadt.'));}this.pending.clear();this.schedule(generation);});
 }
 schedule(generation){clearTimeout(this.retry);this.retry=setTimeout(()=>{if(this.config.enabled&&generation===this.generation)this.connect();},5000);this.retry.unref();}
 request(requestType){
  if(!this.connected)return Promise.reject(Error('Előbb csatlakozz az OBS-hez.'));
  const requestId=randomUUID();return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(requestId);reject(Error('Az OBS nem válaszolt időben.'));},4000);this.pending.set(requestId,{resolve,reject,timer});this.socket.send(JSON.stringify({op:6,d:{requestType,requestId}}));});
 }
 async refresh(){const data=await this.request('GetSceneList');this.scenes=(data.scenes||[]).map(s=>s.sceneName);this.currentScene=data.currentProgramSceneName||'';return this.view();}
 view(){return {enabled:this.config.enabled,url:this.config.url,hasPassword:!!this.config.password,rules:this.config.rules,connected:this.connected,currentScene:this.currentScene,scenes:this.scenes,message:this.message};}
 stop(){this.generation++;clearTimeout(this.retry);this.connected=false;this.currentScene='';for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('OBS-kapcsolat lezárva.'));}this.pending.clear();this.socket?.close();this.socket=null;}
}
