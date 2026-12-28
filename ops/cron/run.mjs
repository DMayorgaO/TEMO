import {S3Client,GetObjectCommand,PutObjectCommand,ListObjectsV2Command} from '@aws-sdk/client-s3';
import {createHash,createPublicKey,X509Certificate} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runSlot,slotId} from '../../scripts/lib/backup-b.mjs';

const bucket='temo-respaldos';
const cap=22_000_000;
const hash=b=>createHash('sha256').update(b).digest('hex');
function requireOk(ok,code){if(!ok)throw Error(code)}
export function adapter(client,Bucket=bucket){
  function args(Key){
    requireOk(/^backups\/v1\/\d{4}-\d\d-\d\dT(06|08|10|12|14|16|18|20)00\.sealed$/.test(Key),'SLOT');
    return {Bucket,Key};
  }
  return {
    async read(id,{signal,limit}){
      let obj;
      try{obj=await client.send(new GetObjectCommand(args(id)),{abortSignal:signal})}
      catch(e){if(e.name==='NoSuchKey')return null;throw e}
      if(!(obj.ContentLength>419&&obj.ContentLength<=limit)){obj.Body.destroy();throw Error('SIZE')}
      const body=Buffer.from(await obj.Body.transformToByteArray());
      requireOk(body.length===obj.ContentLength,'SIZE');
      return {body,sha256:obj.Metadata?.sha256};
    },
    async createIfAbsent(id,{body,sha256},{signal}){
      const list=await client.send(new ListObjectsV2Command({Bucket,MaxKeys:500}),{abortSignal:signal});
      requireOk(!list.IsTruncated&&(list.Contents||[]).reduce((s,x)=>s+x.Size,body.length)<=6500000000,'QUOTA');
      await client.send(new PutObjectCommand({...args(id),IfNoneMatch:'*',Body:body,Metadata:{sha256},ContentType:'application/octet-stream'}),{abortSignal:signal});
    }
  };
}
export async function extract(env,{signal,limit}){
  const result=await promisify(execFile)('pg_dump',['--no-password','--schema=temo','--strict-names','--no-owner','--no-acl','--format=custom','--compress=9','--lock-wait-timeout=5000'],{env,signal,timeout:120000,maxBuffer:limit,encoding:'buffer',windowsHide:true});
  if(result.stderr.length){result.stdout.fill(0);throw Error('DUMP_WARNING')}
  return result.stdout;
}
async function backup(){
  const e=process.env, now=new Date();
  if(!slotId(now)){console.log('OUTSIDE_WINDOW');process.exitCode=1;return}
  requireOk(e.RENDER==='true'&&e.TEMO_BACKUP==='enabled'&&!e.DATABASE_URL&&!e.AUTH_SECRET&&!e.MFA_ENCRYPTION_KEY&&!e.BATCH_DRAFT_KEY&&e.NODE_TLS_REJECT_UNAUTHORIZED!=='0','ENV');
  requireOk(/^[0-9a-f]{32}$/.test(e.R2_ACCOUNT_ID)&&e.R2_ACCESS_KEY_ID&&e.R2_SECRET_ACCESS_KEY,'R2');
  requireOk(/^aws-\d+-us-west-2\.pooler\.supabase\.com$/.test(e.BACKUP_HOST)&&/^[a-z0-9]{20}$/.test(e.BACKUP_PROJECT)&&e.BACKUP_PASSWORD,'READER');
  const keyBytes=Buffer.from(e.BACKUP_PUBLIC_DER_B64,'base64');
  const publicKey=createPublicKey({key:keyBytes,type:'spki',format:'der'});
  requireOk(publicKey.asymmetricKeyType==='rsa'&&publicKey.asymmetricKeyDetails.modulusLength===3072&&hash(keyBytes)===e.BACKUP_PUBLIC_SHA256,'KEY');
  const cert=Buffer.from(e.BACKUP_CA_B64,'base64');
  requireOk(new X509Certificate(cert).ca,'CA');
  const client=new S3Client({region:'auto',endpoint:'https://'+e.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com',forcePathStyle:true,maxAttempts:1,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',credentials:{accessKeyId:e.R2_ACCESS_KEY_ID,secretAccessKey:e.R2_SECRET_ACCESS_KEY}});
  const dir=await mkdtemp(join(tmpdir(),'temo-'));
  try{
    const ca=join(dir,'root.crt');
    await writeFile(ca,cert,{mode:0o600});
    const env={PATH:e.PATH,PGHOST:e.BACKUP_HOST,PGPORT:'5432',PGDATABASE:'postgres',PGUSER:'temo_backup.'+e.BACKUP_PROJECT,PGPASSWORD:e.BACKUP_PASSWORD,PGCONNECT_TIMEOUT:'12',PGSSLMODE:'verify-full',PGSSLROOTCERT:ca,PGAPPNAME:'temo-backup'};
    const result=await runSlot({now,store:adapter(client),publicKey,signal:AbortSignal.timeout(180000),maxBytes:cap,dump:opts=>extract(env,opts)});
    console.log(JSON.stringify(result));
    requireOk(result.status==='verified','EXISTING_REVIEW');
  }finally{client.destroy();await rm(dir,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  backup().catch(e=>{console.error('BACKUP_FAILED',/^[A-Z_]{2,32}$/.test(e.message)?e.message:'CHECK_SERVICE',e.$metadata?.httpStatusCode||'');process.exitCode=1});
}
