import {createHash,timingSafeEqual} from 'node:crypto';
const text=(v,max)=>typeof v==='string'?v.slice(0,max):'';
export function browserFrame(input,now=Date.now()){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid browser frame');
 if(input.track===null)return {track:null,tab:text(input.tab,200),at:now};
 const t=input.track;if(!t||typeof t.title!=='string'||!t.title.trim())throw Error('Missing track title');
 const duration=Number(t.duration),position=Number(t.position);
 if(!Number.isFinite(duration)||duration<0||duration>604800000||!Number.isFinite(position)||position<0||position>604800000||typeof t.playing!=='boolean')throw Error('Invalid playback time');
 let cover='';try{const u=new URL(t.cover);if(u.protocol==='https:'&&!u.username&&!u.password&&/^(?:(?:[a-z0-9-]+\.)*(?:ytimg\.com|scdn\.co|spotifycdn\.com|jtvnw\.net)|(?:lh3|yt3)\.googleusercontent\.com|(?:lh3|yt3)\.ggpht\.com)$/.test(u.hostname))cover=u.href.slice(0,2000);}catch{}
 const title=text(t.title,300),artist=text(t.artist,300),identity=text(t.id,1000)||title+'|'+artist;
 return {tab:text(input.tab,200),at:now,track:{id:'browser-'+createHash('sha256').update(identity).digest('hex').slice(0,32),title,artist,cover,duration,position:duration?Math.min(duration,position):position,playing:t.playing,at:now}};
}
export class BrowserFeed{
 constructor(token){this.token=token;this.frame=null;}
 authorized(header){const expected=Buffer.from('Bearer '+this.token),actual=Buffer.from(header||'');return actual.length===expected.length&&timingSafeEqual(actual,expected);}
 receive(input,now=Date.now()){this.frame=browserFrame(input,now);}
 track(now=Date.now()){return this.frame&&now-this.frame.at<15000?this.frame.track:null;}
 view(now=Date.now()){return {fresh:!!this.frame&&now-this.frame.at<15000,tab:this.frame?.tab||'',playing:!!this.track(now)?.playing};}
}
