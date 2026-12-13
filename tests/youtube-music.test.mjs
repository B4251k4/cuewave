import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectTrack} from '../extension/sample.js';
import {browserFrame} from '../browser.mjs';

function fixture(){
 const media={paused:false,ended:false,duration:223.6,currentTime:41.25,readyState:4};
 const title={textContent:'A song'},byline={textContent:'Artist One & Artist Two • Album title • 2026'};
 const image={src:'https://lh3.googleusercontent.com/album-art=w120-h120',currentSrc:''};
 const bar={querySelector:s=>s==='.title'?title:s==='.byline'?byline:s.includes('img')?image:null};
 const preview={...media,currentTime:9,duration:10};
 const doc={location:new URL('https://music.youtube.com/'),title:'A song | YouTube Music',querySelector:s=>s==='ytmusic-player-bar'?bar:s==='ytmusic-player video.html5-main-video'?media:null,querySelectorAll:()=>[preview,media]};
 return {doc,media,title,byline,image};
}

test('YouTube Music reads the player bar on the home page, excludes album/year, and keeps album artwork',()=>{
 const f=fixture(),t=collectTrack(f.doc,{});
 assert.equal(t.title,'A song');assert.equal(t.artist,'Artist One & Artist Two');
 assert.equal(t.cover,f.image.src);assert.equal(t.position,41250);assert.equal(t.duration,223600);
 assert.equal(browserFrame({track:t}).track.cover,t.cover);
 f.byline.textContent='JAURI • 33 E megtekintés • 661 lájk';
 assert.equal(collectTrack(f.doc,{}).artist,'JAURI');
});

test('YouTube Music identity survives home/playlist navigation and changes for the next song',()=>{
 const f=fixture(),first=collectTrack(f.doc,{});
 f.doc.location=new URL('https://music.youtube.com/playlist?list=unrelated');
 assert.equal(collectTrack(f.doc,{}).id,first.id);
 f.title.textContent='Next song';assert.notEqual(collectTrack(f.doc,{}).id,first.id);
 f.image.src='https://i.ytimg.com/vi/KD2u-Mt0puQ/hqdefault.jpg';
 const video=collectTrack(f.doc,{});assert.equal(video.id,'youtube:KD2u-Mt0puQ');
 f.doc.location=new URL('https://music.youtube.com/watch?v=oldVideo&list=other&index=2');
 assert.equal(collectTrack(f.doc,{}).id,video.id,'Player thumbnail wins over the page being browsed');
});

test('YouTube Music uses main player for pause, seek, end and live duration rather than a playing preview',()=>{
 const f=fixture();f.media.paused=true;f.media.currentTime=170.8;
 let t=collectTrack(f.doc,{});assert.equal(t.playing,false);assert.equal(t.position,170800);
 f.media.paused=false;f.media.ended=true;assert.equal(collectTrack(f.doc,{}).playing,false);
 f.media.ended=false;f.media.duration=Infinity;assert.equal(collectTrack(f.doc,{}).duration,0);
 f.media.currentTime=NaN;assert.equal(collectTrack(f.doc,{}).position,0);
 f.media.duration=223.6;f.media.currentTime=300;assert.equal(collectTrack(f.doc,{}).position,223600);
});

test('Music artwork CDN allowlist requires exact host boundaries and HTTPS',()=>{
 const t=collectTrack(fixture().doc,{});
 for(const host of ['lh3.googleusercontent.com','yt3.googleusercontent.com','lh3.ggpht.com','yt3.ggpht.com'])assert.ok(browserFrame({track:{...t,cover:'https://'+host+'/art'}}).track.cover);
 for(const cover of ['http://lh3.googleusercontent.com/art','https://lh3.googleusercontent.com.evil.example/art','https://evilgoogleusercontent.com/art','https://user@lh3.googleusercontent.com/art','https://127.0.0.1/art'])assert.equal(browserFrame({track:{...t,cover}}).track.cover,'');
});
