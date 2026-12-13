export const defaults = {skin:'boxy',cover:'square',glow:true,blur:false,magic:true,theme:'dark',tint:'#52d6b4',font:'system',enter:'original',exit:'fade',hidePause:false,hideDelay:0,changeOnly:false,visibleSeconds:15,visualizer:true,idleTitle:'Most csend van',idleArtist:'Indíts el egy zenét a Spotifyban',idleCover:'',width:760,radius:18,opacity:90};
export const options = {
 skin:['compact','boxy','gallery','minimal','macos','shell','discord','broadcast','neon','vinyl-stage','cassette','retroamp','pixel-deck','studio-rack','night-drive','night-drive-compact','apex','apex-compact','neon-district','neon-district-compact','vice-radio','vice-radio-compact','matchday','matchday-compact'],cover:['square','vinyl','none'],theme:['dark','light'],font:['system','segoe','georgia','mono'],
 enter:['original','fade','left','right','top','bottom','grow','shrink','swing-left','swing-right','tilt-left','tilt-right'],exit:['original','fade','left','right','top','bottom','grow','shrink','swing-left','swing-right','tilt-left','tilt-right']
};
export function validate(input) {
 const out={...defaults};
 for(const [k,v] of Object.entries(input)) {
  if(!Object.hasOwn(defaults,k)) throw Error('Ismeretlen beállítás: '+k);
  if(options[k]) {if(!options[k].includes(v)) throw Error('Érvénytelen választás: '+k);}
  else if(typeof defaults[k]==='boolean') {if(typeof v!=='boolean') throw Error('Logikai érték szükséges: '+k);}
  else if(typeof defaults[k]==='number') {const limits={hideDelay:[0,120],visibleSeconds:[3,120],width:[320,1200],radius:[0,48],opacity:[10,100]};const [a,b]=limits[k];if(!Number.isFinite(v)||v<a||v>b)throw Error('Tartományon kívül: '+k);}
  else if(k==='tint') {if(!/^#[0-9a-f]{6}$/i.test(v))throw Error('Érvénytelen szín');}
  else if(k==='idleCover') {if(typeof v!=='string'||(v!==''&&!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(v))||v.length>2800000)throw Error('PNG, JPG vagy WebP kép szükséges, legfeljebb 2 MB');}
  else if(typeof v!=='string'||v.length>150)throw Error('Túl hosszú szöveg');
  out[k]=k==='idleCover'?'':v;
 }
 return out;
}
