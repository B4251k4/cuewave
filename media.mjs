import {spawn} from 'node:child_process';
import {readFile,access} from 'node:fs/promises';
import path from 'node:path';
export class WindowsMedia {
 constructor(root,data){this.root=root;this.file=path.join(data,'windows-media.json');this.child=null;this.frame=null;this.starting=false;this.lastStart=0;this.message='A Windows-forrás kiválasztásakor indul.';}
 async start(){
  if(this.child||this.starting||Date.now()-this.lastStart<5000)return;
  if(process.platform!=='win32'||process.env.CUEWAVE_NO_MEDIA_HELPER==='1'){this.message='A Windows-médiafigyelő ebben a környezetben nem érhető el.';return;}
  this.starting=true;this.lastStart=Date.now();const exe=path.join(this.root,'native','CueWave-Media.exe');
  try{await access(exe);}catch{this.starting=false;this.message='Hiányzik a natív segédprogram. Futtasd a Windows-kiadást.';return;}
  this.message='Windows-lejátszók keresése…';
  const child=spawn(exe,['--output',this.file,'--parent',String(process.pid)],{windowsHide:true,stdio:'ignore'});this.child=child;this.starting=false;
  child.on('error',()=>{this.message='A Windows-médiafigyelő nem indítható.';if(this.child===child)this.child=null;});
  child.on('exit',()=>{if(this.child===child){this.child=null;this.message='A Windows-médiafigyelő leállt.';}});
 }
 async refresh(){try{const f=JSON.parse(await readFile(this.file,'utf8'));if(f.version===1&&Array.isArray(f.sessions)&&Date.now()-f.at<10000){this.frame=f;this.message=f.ok?(f.sessions.length?'Windows-médiafigyelő kapcsolódva':'Nincs aktív Windows-médiamunkamenet.'):f.message;}}catch{}}
 track(appId=''){
  if(!this.frame?.ok||Date.now()-this.frame.at>10000)return null;
  const list=this.frame.sessions.filter(s=>s&&typeof s.title==='string'&&(!appId||s.appId===appId));
  const s=list.find(s=>s.playing&&s.current)||list.find(s=>s.playing)||list.find(s=>s.current)||list[0];if(!s)return null;
  return {id:String(s.id).slice(0,200),title:s.title.slice(0,300),artist:String(s.artist||s.appId).slice(0,300),cover:/^data:image\/(png|jpeg|webp);base64,/.test(s.cover||'')?s.cover:'',duration:Math.max(0,Number(s.duration)||0),position:Math.max(0,Number(s.position)||0),playing:!!s.playing,at:Number(s.at)||this.frame.at,appId:s.appId};
 }
 view(){const fresh=!!this.frame&&Date.now()-this.frame.at<10000;return {supported:process.platform==='win32',running:!!this.child,fresh,message:fresh?this.message:(this.child?'Windows-adatokra várunk…':this.message),apps:fresh?this.frame.sessions.map(s=>({appId:s.appId,title:s.title,artist:s.artist,playing:s.playing})):[]};}
 stop(){this.child?.kill();this.child=null;}
}
export function choosePlayback(source,spotify,windows){
 if(source.mode==='windows')return {track:windows,name:'WINDOWS',status:windows?(windows.playing?'Élő Windows-lejátszás':'Windows-lejátszó szüneteltetve'):'Nincs elérhető Windows-médiaadat.'};
 if(source.mode==='auto'){
  if(spotify?.playing)return {track:spotify,name:'SPOTIFY',status:'Élő Spotify-kapcsolat'};
  if(windows?.playing)return {track:windows,name:'WINDOWS',status:'Élő Windows-lejátszás'};
  if(spotify)return {track:spotify,name:'SPOTIFY',status:'Spotify szüneteltetve'};
  if(windows)return {track:windows,name:'WINDOWS',status:'Windows-lejátszó szüneteltetve'};
 }
 return {track:spotify,name:'SPOTIFY',status:null};
}
