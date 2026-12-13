import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../extension/',import.meta.url);
await writeFile(new URL('reader.js',root),(await readFile(new URL('sample.js',root),'utf8')).replace('export function','function')+'\n'+await readFile(new URL('content.js',root),'utf8'));
console.log('CueWave extension reader built');
