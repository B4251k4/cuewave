// Runs only in the top frame of a tab explicitly selected by the user.
function collectTrack(doc=document,nav=navigator){
 const host=doc.location.hostname;
 const music=host==='music.youtube.com';
 // Prefer the actual music player over unrelated preview media on the page.
 const main=music?doc.querySelector('ytmusic-player video.html5-main-video'):null;
 const media=main||[...doc.querySelectorAll('video,audio')].filter(m=>!m.ended).sort((a,b)=>Number(!b.paused)-Number(!a.paused)||Number(b.readyState>0)-Number(a.readyState>0))[0];
 if(!media)return null;
 const meta=nav.mediaSession?.metadata;
 const find=selector=>doc.querySelector(selector)?.textContent?.trim()||'';
 const youtube=/(^|\.)youtube\.com$/.test(host);
 const bar=music?doc.querySelector('ytmusic-player-bar'):null;
 const title=(music?bar?.querySelector('.title')?.textContent?.trim():youtube?(find('ytd-watch-metadata h1')||find('h1.title')):'')||meta?.title||doc.title.replace(/\s*[-–|]\s*(YouTube|Spotify|Twitch).*$/i,'');
 if(!title)return null;
 const byline=bar?.querySelector('.byline');
 const artist=(music?(byline?.textContent?.split(/\s*[•·]\s*/)[0]?.trim()||meta?.artist):youtube?find('ytd-channel-name a'):'')||meta?.artist||host;
 const image=bar?.querySelector('.thumbnail-image-wrapper img, #thumbnail img');
 let cover=(music?(image?.currentSrc||image?.src):'')||meta?.artwork?.at(-1)?.src||'';
 let videoId='';
 if(youtube){
  // Music keeps playing on its home/playlist pages, whose URL has no video ID.
  // The player thumbnail identifies that song without depending on navigation.
  if(music)try{videoId=new URL(cover).pathname.match(/^\/vi(?:_webp)?\/([a-zA-Z0-9_-]{6,20})\//)?.[1]||'';}catch{}
  if(!music)videoId=new URL(doc.location.href).searchParams.get('v')||'';
  if(!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId))videoId='';
  if(!cover&&videoId)cover='https://i.ytimg.com/vi/'+videoId+'/hqdefault.jpg';
 }
 const duration=Number.isFinite(media.duration)?Math.max(0,Math.round(media.duration*1000)):0;
 const position=Number.isFinite(media.currentTime)?Math.max(0,Math.round(media.currentTime*1000)):0;
 const id=youtube?(videoId?'youtube:'+videoId:host+'|'+title+'|'+artist):doc.location.href.split('#')[0]+'|'+title;
 return {id,title,artist,cover,duration,position:duration?Math.min(duration,position):position,playing:!media.paused&&!media.ended};
}

(async()=>{
 if(globalThis.__cueWaveTabLink)return;globalThis.__cueWaveTabLink=true;
 // sample.js is bundled into this script by build-extension.mjs.
 const send=()=>chrome.runtime.sendMessage({type:'frame',url:location.href,tab:document.title,track:collectTrack()}).catch(()=>{clearInterval(timer);globalThis.__cueWaveTabLink=false;});
 const timer=setInterval(send,1000);send();
})();
