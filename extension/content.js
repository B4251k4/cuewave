(async()=>{
 if(globalThis.__cueWaveTabLink)return;globalThis.__cueWaveTabLink=true;
 // sample.js is bundled into this script by build-extension.mjs.
 const send=()=>chrome.runtime.sendMessage({type:'frame',url:location.href,tab:document.title,track:collectTrack()}).catch(()=>{clearInterval(timer);globalThis.__cueWaveTabLink=false;});
 const timer=setInterval(send,1000);send();
})();
