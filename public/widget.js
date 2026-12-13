import {translate} from '/strings.js';
import {recommendedCanvas} from '/obs-canvas.js';
import {normalizeLanguage,localeOf} from '/languages.js';
const $=s=>document.querySelector(s),player=$('#player'),key=new URLSearchParams(location.search).get('key');
let requestedCover;
const circuitPath=$('#circuit-path'),circuitLength=circuitPath.getTotalLength();
function artProgress(played){player.style.setProperty('--played',played);if(player.dataset.design==='apex'){const point=circuitPath.getPointAtLength(played*circuitLength);$('#circuit-dot').setAttribute('cx',point.x);$('#circuit-dot').setAttribute('cy',point.y);}}

let language='hu';const tr=value=>translate(value,language);
for(let i=0;i<7;i++){let b=document.createElement('i');b.style.animationDelay=(-i*.17)+'s';$('#bars').append(b);}
let config=null,current=null,lastId,changedAt=Date.now(),pausedAt=0,shown=false,anim=null,received=0,failures=0,clockSkew=0,lastPreview='',forcedHidden=false;
const font={system:'Inter, Segoe UI, Arial, sans-serif',segoe:'Segoe UI, Arial, sans-serif',georgia:'Georgia, serif',mono:'Consolas, monospace'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pose={original:{opacity:0,transform:'translateY(18px) scale(.94)'},fade:{opacity:0},left:{opacity:0,transform:'translateX(-120px)'},right:{opacity:0,transform:'translateX(120px)'},top:{opacity:0,transform:'translateY(-90px)'},bottom:{opacity:0,transform:'translateY(90px)'},grow:{opacity:0,transform:'scale(.4)'},shrink:{opacity:0,transform:'scale(1.5)'},'swing-left':{opacity:0,transform:'perspective(700px) rotateY(-70deg)'},'swing-right':{opacity:0,transform:'perspective(700px) rotateY(70deg)'},'tilt-left':{opacity:0,transform:'translateY(30px) rotate(-12deg)'},'tilt-right':{opacity:0,transform:'translateY(30px) rotate(12deg)'}};
player.style.opacity='0';player.setAttribute('aria-hidden','true');
let switching=false;
async function transition(show){
 anim?.cancel();shown=show;player.setAttribute('aria-hidden',String(!show));emitPreview();
 if(show)player.classList.remove('is-hidden');
 const a=player.animate(show?[pose[config.enter],{opacity:1,transform:'none'}]:[{opacity:1,transform:'none'},pose[config.exit]],{duration:reduced?0:480,easing:'cubic-bezier(.22,.75,.22,1)',fill:'forwards'});anim=a;
 await a.finished.catch(()=>{});
 // Elrejtett állapotban a végtelen CSS-animációk (vinyl, kazetta, ekvalizer) is álljanak meg,
 // különben az OBS láthatatlan widgetre is folyamatosan GPU-t/CPU-t éget.
 if(!show&&anim===a&&!shown)player.classList.add('is-hidden');
}
function overflow(){for(const el of [$('#title'),$('#artist')]){const distance=el.scrollWidth-el.parentElement.clientWidth;el.classList.toggle('overflow',distance>3);el.style.setProperty('--overflow',(-distance)+'px');el.style.setProperty('--scroll-duration',Math.max(10,distance/22)+'s');}}
function style(s){
 const classes=['player','skin-'+s.skin,s.theme,s.glow?'glow':'',s.blur?'blur':'',s.cover==='vinyl'?'vinyl':'',s.cover==='none'?'no-cover':'',!s.visualizer?'no-viz':'',shown?'':'is-hidden'];
 const family=s.skin.replace(/-compact$/,'');player.dataset.design=['night-drive','apex','neon-district','vice-radio','matchday'].includes(family)?family:'';player.dataset.variant=s.skin.endsWith('-compact')?'compact':'showcase';
 player.className=classes.join(' ');player.style.width=s.width+'px';player.style.fontFamily=font[s.font];player.style.setProperty('--radius',s.radius+'px');
 player.style.setProperty('--tint',s.tint);const rgb=s.theme==='light'?'241,247,245':'17,23,29';player.style.setProperty('--panel',`rgba(${rgb},${s.opacity/100})`);
}
function tintFromCover(){
 if(!config?.magic)return;
 try{let c=document.createElement('canvas');c.width=c.height=8;let ctx=c.getContext('2d');ctx.drawImage($('#cover'),0,0,8,8);let pixels=ctx.getImageData(0,0,8,8).data,r=0,g=0,b=0;for(let i=0;i<pixels.length;i+=4){r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];}let rgb=[r,g,b].map(x=>Math.round(x/64));const max=Math.max(...rgb);rgb=rgb.map(x=>Math.min(245,Math.round(x+(230-max)*.7)));player.style.setProperty('--tint',`rgb(${rgb.join(',')})`);}catch{ /* A külső borító CORS-korlátja esetén marad a választott szín. */ }
}
$('#cover').onload=tintFromCover;
$('#cover').onerror=()=>{$('#cover').removeAttribute('src');};
async function update(data){
 config=data.settings;forcedHidden=!!data.forcedHidden;const t=data.track,id=t?.id||'idle',different=lastId!==id;
 language=normalizeLanguage(data.language);document.documentElement.lang=localeOf(language).slice(0,2);document.title='CueWave Beta • OBS overlay';player.setAttribute('aria-label',tr('Aktuális zene'));
 // Dalváltáskor a kilépő animáció alatt a 100 ms-os ütemező visibility() hívása korábban
 // azonnal visszahozta (és megszakította) a RÉGI dalt, így az „előző kimegy, új bejön”
 // effekt sosem működött. A switching zár ezt megakadályozza.
 if(different&&shown){switching=true;try{await transition(false);}finally{switching=false;}}
 if(different){requestedCover=undefined;changedAt=Date.now();lastId=id;pausedAt=0;}
 if(t?.playing)pausedAt=0;else if(!pausedAt)pausedAt=Date.now();
 current=t;style(config);player.classList.toggle('narrow',player.offsetWidth<600);
 player.classList.toggle('no-duration',!!t&&!t.duration);
 player.classList.toggle('paused',!t?.playing);
 $('#title').textContent=t?.title||(config.idleTitle==='Most csend van'?tr(config.idleTitle):config.idleTitle);$('#artist').textContent=t?.artist||(['Indíts el egy zenét a Spotifyban','Indíts el egy zenét'].includes(config.idleArtist)?tr(config.idleArtist):config.idleArtist);
 if(data.mode==='demo')$('#artist').textContent=$('#artist').textContent.replace(/ • bemutató$/,' • '+tr('bemutató'));
 const source=data.source?.name||'SPOTIFY';$('#source').textContent=data.mode==='demo'?tr('DEMO • BEMUTATÓ'):(t?.playing?source+' • '+tr('MOST SZÓL'):source);
 const cover=t?(t.cover||''):'/cuewave-logo.svg';$('#cover').alt=t?tr('Albumborító'):'CueWave';player.classList.toggle('idle',!t);
 if(($('#cover').getAttribute('src')||'')!==cover){$('#cover').crossOrigin='anonymous';if(cover)$('#cover').src=cover;else $('#cover').removeAttribute('src');$('#backdrop').style.backgroundImage=cover?'url('+JSON.stringify(cover)+')':'none';}
 else if(config.magic&&$('#cover').complete&&$('#cover').naturalWidth)tintFromCover();
 overflow();visibility();emitPreview();
}
function emitPreview(){
 if(!config||parent===window)return;
 const message={type:'cuewave-preview',width:player.offsetWidth,height:player.offsetHeight,canvas:recommendedCanvas(player.offsetWidth,player.offsetHeight,config),shown,reason:forcedHidden?'scene':config.hidePause&&!current?.playing?'pause':'duration'};
 const serialized=JSON.stringify(message);if(serialized===lastPreview)return;lastPreview=serialized;parent.postMessage(message,location.origin);
}
function visibility(){if(!config||switching)return;const hide=forcedHidden||(config.hidePause&&!current?.playing&&Date.now()-pausedAt>=config.hideDelay*1000)||(config.changeOnly&&Date.now()-changedAt>=config.visibleSeconds*1000);if(shown===hide)transition(!hide);}
const time=ms=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
// Csak a ténylegesen változott értékeket írjuk a DOM-ba (korábban 10×/s minden mező
// újraírása felesleges stílusszámítást/újrarajzolást okozott az OBS böngészőforrásában).
const elapsedEl=$('#elapsed'),durationEl=$('#duration'),fillEl=$('#fill');let lastTick='';
setInterval(()=>{
 let elapsed='0:00',total='0:00',played=0;
 if(current){const raw=current.position+(current.playing?Math.max(0,Date.now()-clockSkew-current.at):0);const p=current.duration>0?Math.min(current.duration,raw):raw;elapsed=time(p);total=current.duration>0?time(current.duration):'—:—';played=current.duration?Math.min(1,p/current.duration):0;}
 const key=elapsed+'|'+total+'|'+played.toFixed(4)+'|'+player.dataset.design;
 if(key!==lastTick){lastTick=key;if(elapsedEl.textContent!==elapsed)elapsedEl.textContent=elapsed;if(durationEl.textContent!==total)durationEl.textContent=total;fillEl.style.width=played*100+'%';artProgress(played);}
 visibility();
},100);
async function refresh(){
 try{const profile=new URLSearchParams(location.search).get('profile');const r=await fetch('/api/state?key='+encodeURIComponent(key)+(profile?'&profile='+encodeURIComponent(profile):''));if(!r.ok)throw Error(r.status===403?'Hibás OBS-link. Másold ki újra a kezelőfelületről.':'A szerver átmenetileg nem elérhető.');const d=await r.json();clockSkew=Date.now()-d.serverTime;failures=0;received=Date.now();$('#error').hidden=true;await update(d);}
 catch(e){failures++;if(!config){$('#error').textContent=tr(e.message);$('#error').hidden=false;}if(current&&Date.now()-received>10000){current.playing=false;player.classList.add('paused');}}
 finally{setTimeout(refresh,failures?3000:1000);}
}
new ResizeObserver(()=>{overflow();emitPreview();}).observe(player);
addEventListener('resize',overflow);refresh();
