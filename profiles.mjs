import {randomUUID} from 'node:crypto';
import {validate} from './settings.mjs';
// Az első (alap) profil neve az első indításkor mentett alkalmazásnyelven.
export const DEFAULT_PROFILE_NAMES={hu:'Alapprofil',en:'Default profile',de:'Standardprofil',es:'Perfil predeterminado',pt:'Perfil padrão',fr:'Profil par défaut'};
export function sourceConfig(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Érvénytelen zenei forrás.');
 if(Object.keys(input).some(k=>!['mode','appId'].includes(k)))throw Error('Ismeretlen forrásbeállítás.');
 const mode=input.mode??'spotify',appId=input.appId??'';
 if(!['spotify','windows','auto','browser'].includes(mode)||typeof appId!=='string'||appId.length>300)throw Error('Érvénytelen zenei forrás.');
 return {mode,appId};
}
export function profileName(value){if(typeof value!=='string'||!value.trim()||value.trim().length>60)throw Error('A profilnév 1–60 karakter lehet.');return value.trim();}
export function newProfile(name,settings,source){return {id:randomUUID(),name:profileName(name),settings:validate(settings),source:sourceConfig(source)};}
export function importProfile(input){
 if(!input||!['cuewave-profile'].includes(input.format)||input.version!==1)throw Error('Nem támogatott CueWave profilfájl.');
 if(Object.keys(input).some(k=>!['format','version','name','settings','source'].includes(k)))throw Error('A profilfájl ismeretlen mezőt tartalmaz.');
 if(!input.settings||typeof input.settings!=='object'||Array.isArray(input.settings))throw Error('Hiányzó profilbeállítások.');
 return newProfile(input.name,input.settings,input.source);
}
export function exportProfile(profile){return {format:'cuewave-profile',version:1,name:profile.name,settings:validate(profile.settings),source:sourceConfig(profile.source)};}
export function restoreProfiles(input,legacy,language='hu'){
 if(!input?.items?.length)return {version:1,activeId:'default',items:[{id:'default',name:DEFAULT_PROFILE_NAMES[language]||DEFAULT_PROFILE_NAMES.hu,settings:validate(legacy),source:sourceConfig()}]};
 if(input.version!==1||input.items.length>50)throw Error('Nem támogatott profiltároló.');
 const ids=new Set();const items=input.items.map(p=>{if(typeof p.id!=='string'||p.id.length>80||ids.has(p.id))throw Error('Érvénytelen profilazonosító.');ids.add(p.id);return {id:p.id,name:profileName(p.name),settings:validate(p.settings),source:sourceConfig(p.source)};});
 return {version:1,activeId:ids.has(input.activeId)?input.activeId:items[0].id,items};
}
