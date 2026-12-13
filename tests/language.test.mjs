import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translate} from '../public/strings.js';
import {topics} from '../public/help.js';
import {restoreProfiles} from '../profiles.mjs';
import {defaults} from '../settings.mjs';
test('Translation preserves dynamic names and values',()=>{
 assert.equal(translate('Szabályok mentése','en'),'Save rules');assert.equal(translate('Szabályok mentése','hu'),'Szabályok mentése');
 assert.equal(translate('OBS-kimenet: Neon · Dumálda','en'),'OBS output: Neon · Dumálda');
 assert.equal(translate('Widget profilja: Játék','en'),'Widget profile: Játék');assert.equal(translate('  15 másodperc  ','en'),'  15 seconds  ');
 assert.equal(translate('A user-supplied title','en'),'A user-supplied title');
 assert.equal(restoreProfiles(null,defaults,'en').items[0].name,'Default profile');
});
test('Every help topic has complete Hungarian and English content',()=>{
 assert.ok(topics.length>=12);assert.equal(new Set(topics.map(t=>t.id)).size,topics.length);
 for(const topic of topics)for(const language of ['hu','en']){assert.equal(topic[language].length,2);assert.ok(topic[language][0].length>3);assert.ok(topic[language][1].length>200);}
});
