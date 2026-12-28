import {readFile} from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
export async function releaseSecrets(root){
 const secrets=[];
 for(const file of ['.env.production','.env.cloud']){
  let bytes;try{bytes=await readFile(path.join(root,file));}catch(e){if(e.code==='ENOENT')continue;throw e;}
  for(const [key,value] of Object.entries(dotenv.parse(bytes)))if(/SECRET|PASSWORD|TOKEN|DATABASE_URL|PRIVATE|ENCRYPTION|API_KEY/.test(key)&&value.length>=8){
   secrets.push(value);if(key==='DATABASE_URL'){try{secrets.push(decodeURIComponent(new URL(value).password));}catch{throw Error('Configuracion privada invalida.');}}
  }
 }
 return secrets;
}
