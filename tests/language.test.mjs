import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {translate,english,patterns} from '../public/strings.js';
import {topics,helpTopic} from '../public/help.js';
import {LANGUAGES,LANGUAGE_CODES} from '../public/languages.js';
import * as de from '../public/lang/de.js';
import * as es from '../public/lang/es.js';
import * as pt from '../public/lang/pt.js';
import * as fr from '../public/lang/fr.js';
import {restoreProfiles,DEFAULT_PROFILE_NAMES} from '../profiles.mjs';
import {defaults} from '../settings.mjs';
const translated={de,es,pt,fr};
const tags=html=>(html.match(/<[^>]+>/g)||[]).join('');
const holes=s=>(s.match(/\{\d\}/g)||[]).sort().join();

test('Translation preserves dynamic names and values',()=>{
 assert.equal(translate('Szabályok mentése','en'),'Save rules');assert.equal(translate('Szabályok mentése','hu'),'Szabályok mentése');
 assert.equal(translate('OBS-kimenet: Neon · Dumálda','en'),'OBS output: Neon · Dumálda');
 assert.equal(translate('Widget profilja: Játék','en'),'Widget profile: Játék');assert.equal(translate('  15 másodperc  ','en'),'  15 seconds  ');
 assert.equal(translate('A user-supplied title','en'),'A user-supplied title');
 assert.equal(translate('A user-supplied title','de'),'A user-supplied title');
 assert.equal(translate('Tartományon kívül: width','en'),'Value out of range: width');
 assert.equal(restoreProfiles(null,defaults,'en').items[0].name,'Default profile');
 for(const code of LANGUAGE_CODES)assert.ok(restoreProfiles(null,defaults,code).items[0].name.length>3,code);
});

test('Language lists match in the dashboard, server and Windows apps',async()=>{
 assert.deepEqual(LANGUAGE_CODES,['hu','en','de','es','pt','fr']);assert.equal(new Set(LANGUAGES.map(l=>l.locale)).size,LANGUAGES.length);
 const server=await readFile(new URL('../server.mjs',import.meta.url),'utf8');
 assert.match(server,new RegExp("const LANGUAGE_CODES="+JSON.stringify(LANGUAGE_CODES).replace(/"/g,"'").replace(/[[\]]/g,'\\$&')));
 const tray=await readFile(new URL('../native/TrayApp.cs',import.meta.url),'utf8');
 assert.ok(tray.includes('LanguageCodes={'+LANGUAGE_CODES.map(c=>'"'+c+'"').join(',')+'}'));
 assert.deepEqual(Object.keys(DEFAULT_PROFILE_NAMES),LANGUAGE_CODES);
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const l of LANGUAGES)assert.ok(html.includes('<option value="'+l.code+'">'+l.name+'</option>'),l.code);
});

test('Every UI string and message template is translated into every language',()=>{
 const sources=[...new Set([...Object.values(english),...patterns.map(p=>p[1])])];
 for(const [code,lang] of Object.entries(translated)){
  const missing=sources.filter(s=>typeof lang.strings[s]!=='string'||!lang.strings[s].trim());
  assert.deepEqual(missing,[],code+' missing strings');
  for(const s of sources){const v=lang.strings[s];
   assert.equal(holes(v),holes(s),code+' placeholders: '+s);
   assert.equal(v.match(/^\s*/)[0]+'|'+v.match(/\s*$/)[0],s.match(/^\s*/)[0]+'|'+s.match(/\s*$/)[0],code+' whitespace: '+s);
  }
  assert.equal(translate('Szabályok mentése',code),lang.strings['Save rules']);
  assert.equal(translate('15 másodperc',code),lang.strings['{1} seconds'].replace('{1}','15'));
 }
});

test('Every help topic exists in all six languages with the same HTML structure',()=>{
 assert.ok(topics.length>=15);assert.equal(new Set(topics.map(t=>t.id)).size,topics.length);
 for(const topic of topics){
  for(const language of ['hu','en']){assert.equal(topic[language].length,2);assert.ok(topic[language][0].length>3);assert.ok(topic[language][1].length>200);}
  for(const [code,lang] of Object.entries(translated)){
   const local=lang.help[topic.id];assert.ok(Array.isArray(local)&&local.length===2,code+' help '+topic.id);
   assert.ok(local[0].length>3&&local[1].length>150,code+' help text '+topic.id);
   assert.equal(tags(local[1]),tags(topic.en[1]),code+' help HTML '+topic.id);
   assert.equal(helpTopic(topic,code),local);
  }
 }
});
