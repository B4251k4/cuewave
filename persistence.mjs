import {open,readFile,mkdir,rename,copyFile,unlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import os from 'node:os';
import path from 'node:path';

export function dataDirectory(edition,env=process.env,platform=process.platform,home=os.homedir()){
 const legacy=path.join(env.LOCALAPPDATA||path.join(home,'AppData','Local'),'CueWave');
 if(env.CUEWAVE_DATA&&(platform!=='win32'||path.resolve(env.CUEWAVE_DATA).toLowerCase()!==path.resolve(legacy).toLowerCase()))return path.resolve(env.CUEWAVE_DATA);
 if(platform==='win32'&&edition==='full')return path.join(home,'.cuewave');
 const name=edition==='demo'?'CueWave Demo':'CueWave';
 return path.join(platform==='win32'?(env.LOCALAPPDATA||path.join(home,'AppData','Local')):path.join(home,'.local','share'),name);
}

// A portable/source launch uses the same persistent location as its installed edition.
// Import an older app-local folder only into a wholly empty destination; never mix identities.
export async function migrateAppData(source,target){
 if(path.resolve(source)===path.resolve(target))return false;
 const names=['profiles.json','settings.json','spotify.json','spotify-client.json','overlay-key.json','overlay-address.json','obs.json','ui.json','browser-pairing.json'];
 const store=new JsonStore(target);
 let migration=await store.read('migration.json',null);
 if(migration?.complete)return false;
 if(!migration){
 for(const name of names)for(const candidate of [name,name+'.bak']){try{await readFile(path.join(target,candidate));return false;}catch(e){if(e.code!=='ENOENT')throw e;}}
 const found=[];
 for(const name of names){try{const text=await readFile(path.join(source,name),'utf8');JSON.parse(text);found.push([name,text]);}catch(e){if(e.code!=='ENOENT')throw Error('CueWave: a korábbi adatmappa nem olvasható: '+name,{cause:e});}}
 if(!found.length)return false;
 // Save a complete migration journal before copying any configuration. Restart
 // resumes the same snapshot, even if the source directory has since moved.
 migration={version:1,complete:false,files:Object.fromEntries(found.map(([n,t])=>[n,JSON.parse(t)]))};
 await store.save('migration.json',migration);
 }
 if(migration.version!==1||!migration.files||Object.keys(migration.files).some(n=>!names.includes(n)))throw Error('Invalid CueWave migration');
 for(const [name,value] of Object.entries(migration.files))await store.save(name,value);
 await store.save('migration.json',{version:1,complete:true});
 return true;
}

export class JsonStore {
 constructor(directory){this.directory=directory;this.queue=Promise.resolve();this.recovered=[];}
 file(name){if(!/^[a-z0-9-]+\.json$/.test(name))throw Error('Invalid configuration filename');return path.join(this.directory,name);}
 async read(name,fallback,validate=value=>value){
  const file=this.file(name);let failure,primary,valid=false;
  try{primary=validate(JSON.parse(await readFile(file,'utf8')));valid=true;}catch(e){failure=e;}
  if(valid){
   // Existing installations predate recovery files. Give their valid settings
   // the same protection before accepting new requests; primary is authoritative.
   const serialized=JSON.stringify(primary,null,2);let backup;
   try{backup=await readFile(file+'.bak','utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
   if(backup!==serialized)await this.atomic(file+'.bak',serialized);
   return primary;
  }
  let recovered;
  try{recovered=validate(JSON.parse(await readFile(file+'.bak','utf8')));}catch(e){
   if(failure.code==='ENOENT'&&e.code==='ENOENT')return fallback;
   throw Error('CueWave: nem olvasható a mentés ('+name+'). Az eredeti fájl megmaradt; a program nem írja felül üres beállításokkal.',{cause:failure});
  }
  if(failure.code!=='ENOENT')await copyFile(file,file+'.corrupt-'+Date.now()+'-'+randomBytes(3).toString('hex'),constants.COPYFILE_EXCL);
  await this.atomic(file,JSON.stringify(recovered,null,2));
  this.recovered.push(name);console.warn('CueWave: biztonsági másolatból helyreállítva: '+name);
  return recovered;
 }
 async replace(temp,file){
  for(let attempt=0;;attempt++){
   try{await rename(temp,file);return;}catch(e){if(!['EPERM','EACCES','EBUSY'].includes(e.code)||attempt===5)throw e;await delay(25*2**attempt);}
  }
 }
 async prepared(file,text){
  await mkdir(this.directory,{recursive:true});
  const temp=file+'.'+randomBytes(8).toString('hex')+'.tmp';
  const handle=await open(temp,'wx',0o600);
  try{await handle.writeFile(text,'utf8');await handle.sync();}catch(e){await handle.close();await unlink(temp).catch(()=>{});throw e;}
  await handle.close();return temp;
 }
 async atomic(file,text){const temp=await this.prepared(file,text);try{await this.replace(temp,file);}finally{await unlink(temp).catch(()=>{});}}
 save(name,value){
  const serialized=JSON.stringify(value,null,2),file=this.file(name);
  const operation=this.queue.catch(()=>{}).then(async()=>{
   const temp=await this.prepared(file,serialized);
   try{
    // The synced recovery snapshot is committed before replacing the primary.
    // Once the API acknowledges success both files contain the acknowledged state.
    await this.atomic(file+'.bak',serialized);
    await this.replace(temp,file);
   }finally{await unlink(temp).catch(()=>{});}
  });
  this.queue=operation;return operation;
 }
 async flush(){await this.queue;}
 checkpoint(files){
  const snapshot=JSON.parse(JSON.stringify(files));for(const name of Object.keys(snapshot))this.file(name);
  const operation=this.queue.catch(()=>{}).then(async()=>{
   for(const [name,value]of Object.entries(snapshot)){
    const text=JSON.stringify(value,null,2);await this.atomic(this.file(name)+'.bak',text);await this.atomic(this.file(name),text);
   }
   for(const [name,value]of Object.entries(snapshot))for(const suffix of ['', '.bak']){
    if(JSON.stringify(JSON.parse(await readFile(this.file(name)+suffix,'utf8')))!==JSON.stringify(value))throw Error('CueWave: a lemezről visszaolvasott mentés eltér: '+name);
   }
   const record={version:1,savedAt:new Date().toISOString(),id:randomBytes(12).toString('hex'),files:snapshot};
   const text=JSON.stringify(record,null,2);await this.atomic(this.file('checkpoint.json')+'.bak',text);await this.atomic(this.file('checkpoint.json'),text);
   if(await readFile(this.file('checkpoint.json'),'utf8')!==text)throw Error('CueWave: a teljes mentés nem ellenőrizhető.');
   return {savedAt:record.savedAt,files:Object.keys(snapshot),verified:true};
  });this.queue=operation;return operation;
 }
 async recoverCheckpoint(){
  const allowed=['profiles.json','settings.json','spotify.json','spotify-client.json','obs.json','ui.json','browser-pairing.json','overlay-key.json','overlay-address.json'];
  const record=await this.read('checkpoint.json',null,value=>{if(value?.version!==1||!value.files||Object.keys(value.files).some(n=>!allowed.includes(n)))throw Error('Invalid CueWave checkpoint');return value;});
  if(!record)return;
  for(const [name,value]of Object.entries(record.files)){
   let usable=false;for(const suffix of ['', '.bak'])try{JSON.parse(await readFile(this.file(name)+suffix,'utf8'));usable=true;break;}catch{}
   if(usable)continue;
   for(const suffix of ['', '.bak'])try{await copyFile(this.file(name)+suffix,this.file(name)+suffix+'.corrupt-'+Date.now(),constants.COPYFILE_EXCL);}catch(e){if(e.code!=='ENOENT')throw e;}
   await this.save(name,value);this.recovered.push(name);
  }
 }
}
