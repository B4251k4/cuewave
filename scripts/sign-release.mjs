// CueWave kiadás-aláíró.
//   Kulcspár létrehozása (egyszer):  node scripts/sign-release.mjs --keygen <titkos-kulcs.pem>
//   Telepítő aláírása:              node scripts/sign-release.mjs <titkos-kulcs.pem> <Setup.exe> <verzió>
// A titkos kulcs SOHA nem kerülhet a tárolóba vagy a kiadásba. A nyilvános kulcs az updates.mjs-ben van.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash,createPrivateKey,createPublicKey,generateKeyPairSync,sign} from 'node:crypto';
import path from 'node:path';
import {signedMessage,parseVersion} from '../updates.mjs';

const [a,b,c]=process.argv.slice(2);
if(a==='--keygen'){
 if(!b)throw Error('Add meg a titkos kulcs célfájlját.');
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 await writeFile(b,privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
 console.log('Titkos kulcs: '+b);
 console.log('Nyilvános kulcs (updates.mjs PUBLIC_KEY):\n'+publicKey.export({type:'spki',format:'pem'}));
}else{
 if(!a||!b||!c)throw Error('Használat: node scripts/sign-release.mjs <titkos-kulcs.pem> <Setup.exe> <verzió>');
 if(!parseVersion(c))throw Error('Érvénytelen verzió: '+c);
 const key=createPrivateKey(await readFile(a));
 const file=await readFile(b),name=path.basename(b),sha256=createHash('sha256').update(file).digest('hex');
 const signature=sign(null,Buffer.from(signedMessage(c,name,sha256)),key).toString('base64');
 const manifest={format:'cuewave-update',version:c,file:name,size:file.length,sha256,signature,publicKey:createHash('sha256').update(createPublicKey(key).export({type:'spki',format:'der'})).digest('hex').slice(0,16)};
 await writeFile(b+'.sig.json',JSON.stringify(manifest,null,2)+'\n');
 console.log('Aláírva: '+name+'.sig.json');
}
