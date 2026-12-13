// Fordítások beépítése: <dir>/<kód>.strings.json, <kód>.help.json, <kód>.desktop.json
//   -> public/lang/<kód>.js és native/Translations.cs
// Használat: node scripts/import-translations.mjs <fordítások mappája>
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dir=process.argv[2];
if(!dir)throw Error('Használat: node scripts/import-translations.mjs <mappa>');
const codes=['de','es','pt','fr'],load=async f=>JSON.parse((await readFile(path.join(dir,f),'utf8')).replace(/^﻿/,''));
const esc=s=>'"'+s.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\n')+'"';
let cs='';
for(const code of codes){
 const strings=await load(code+'.strings.json'),help=await load(code+'.help.json'),desktop=await load(code+'.desktop.json');
 const js='// Generált fájl: node scripts/import-translations.mjs. Kulcs = angol szöveg.\n'
  +'export const strings='+JSON.stringify(strings,null,1)+';\n'
  +'export const help='+JSON.stringify(help,null,1)+';\n';
 await writeFile(path.join(root,'public','lang',code+'.js'),js);
 cs+='  {"'+code+'",new Dictionary<string,string>{\n'+Object.entries(desktop).map(([k,v])=>'   {'+esc(k)+','+esc(v)+'}').join(',\n')+'\n  }},\n';
 console.log(code,'strings',Object.keys(strings).length,'help',Object.keys(help).length,'desktop',Object.keys(desktop).length);
}
const src='// Generált fájl: node scripts/import-translations.mjs. Angol tálca- és telepítőszövegek fordítása.\nusing System.Collections.Generic;\n\nstatic class Translations {\n internal static readonly Dictionary<string,Dictionary<string,string>> Tables=new Dictionary<string,Dictionary<string,string>>{\n'+cs+' };\n}\n';
await writeFile(path.join(root,'native','Translations.cs'),Buffer.concat([Buffer.from([0xEF,0xBB,0xBF]),Buffer.from(src,'utf8')]));
console.log('native/Translations.cs written');
