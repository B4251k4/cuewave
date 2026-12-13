import {translate} from '/strings.js';
import {renderHelp} from '/help.js';
let language='hu',observer,queued=false;
const textStates=new WeakMap(),attributeStates=new WeakMap();
// Application content must never translate user-supplied names or player metadata.
const skip='[data-i18n-skip],#profile-select,#source-app,.scene-name,#obs-current-scene,#effective-profile,script,style,code';
export const getLanguage=()=>language;
export const t=value=>translate(value,language);
function localize(){
 queued=false;observer?.disconnect();
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  if(!node.parentElement||node.parentElement.closest(skip))continue;
  let state=textStates.get(node);if(!state||node.nodeValue!==state.rendered)state={source:node.nodeValue};
  state.rendered=t(state.source);if(node.nodeValue!==state.rendered)node.nodeValue=state.rendered;textStates.set(node,state);
 }
 for(const el of document.querySelectorAll('[placeholder],[title],[aria-label]')){
  if(el.closest('[data-i18n-skip]'))continue;let states=attributeStates.get(el)||{};
  for(const key of ['placeholder','title','aria-label'])if(el.hasAttribute(key)){const value=el.getAttribute(key);let state=states[key];if(!state||value!==state.rendered)state={source:value};state.rendered=t(state.source);if(value!==state.rendered)el.setAttribute(key,state.rendered);states[key]=state;}
  attributeStates.set(el,states);
 }
 document.documentElement.lang=language;document.title=language==='en'?'CueWave Beta • Music on screen':'CueWave Beta • Zene a képen';
 observer??=new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(localize);}});observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
}
export function setLanguage(value){
 language=value==='en'?'en':'hu';const picker=document.querySelector('#language');if(picker)picker.value=language;renderHelp(language);localize();document.dispatchEvent(new Event('cuewave-language'));
}
