// Separate loopback process only. No provider endpoints or credentials accepted.
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const path=require('node:path');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');

module.exports=async function withS3Lab(work){
  const root=path.resolve(__dirname,'../../../tmp');
  const sdk=require(path.join(root,'seg04e-sdk/node_modules/@aws-sdk/client-s3'));
  const python=path.join(root,'seg04e-env',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  const server=spawn(python,['-I','-u','-c',[
    'from moto.server import ThreadedMotoServer',
    's=ThreadedMotoServer(ip_address="127.0.0.1",port=0,verbose=False)',
    's.start()',
    'print(s.get_host_and_port()[1])',
    'import sys',
    'sys.stdin.readline()',
    's.stop()'
  ].join('\n')],{windowsHide:true,stdio:['pipe','pipe','ignore'],
    env:{SystemRoot:process.env.SystemRoot,TEMP:root,TMP:root,AWS_EC2_METADATA_DISABLED:'true'}});
  const done=once(server,'exit');
  const lines=createInterface({input:server.stdout});
  const deadline=setTimeout(()=>server.kill(),60000);
  let client;
  try{
    const port=await Promise.race([once(lines,'line').then(([value])=>Number(value)),done.then(()=>0)]);
    assert.ok(Number.isInteger(port)&&port>0&&port<=65535,'S3 lab not listening');
    client=new sdk.S3Client({region:'us-east-1',endpoint:'http://127.0.0.1:'+port,
      forcePathStyle:true,maxAttempts:1,followRegionRedirects:false,
      credentials:{accessKeyId:randomBytes(10).toString('hex'),secretAccessKey:randomBytes(24).toString('hex')}});
    const Bucket='temo-qa-backups';
    await client.send(new sdk.CreateBucketCommand({Bucket}));
    const check=key=>assert.match(key,/^backups\/v1\/\d{4}-\d{2}-\d{2}T\d{4}\.sealed$/);
    const store={
      async createIfAbsent(Key,{body,sha256},{signal}={}){
        check(Key);
        try{
          await client.send(new sdk.PutObjectCommand({Bucket,Key,IfNoneMatch:'*',Body:body,Metadata:{sha256}}),{abortSignal:signal});
        }catch(error){
          if(error.$metadata?.httpStatusCode===412)return;
          if(error.name==='TimeoutError')throw Object.assign(Error('upload timeout'),{code:'TIMEOUT'});
          throw error;
        }
      },
      async head(Key,{signal}={}){
        check(Key);
        try{
          const data=await client.send(new sdk.HeadObjectCommand({Bucket,Key}),{abortSignal:signal});
          return {bytes:data.ContentLength,sha256:data.Metadata?.sha256};
        }catch(error){
          if(error.name==='NotFound'&&error.$metadata?.httpStatusCode===404)return null;
          throw error;
        }
      },
      async read(Key,{signal,limit=32*1024*1024+419}={}){
        check(Key);
        try{
          const response=await client.send(new sdk.GetObjectCommand({Bucket,Key}),{abortSignal:signal});
          if(response.ContentLength>limit){response.Body.destroy();throw Error('BACKUP_SIZE');}
          const chunks=[];
          let bytes=0;
          for await(const chunk of response.Body){
            signal?.throwIfAborted();
            bytes+=chunk.length;
            if(bytes>limit)throw Error('BACKUP_SIZE');
            chunks.push(chunk);
          }
          if(bytes!==response.ContentLength)throw Error('BACKUP_INTEGRITY');
          return {body:Buffer.concat(chunks,bytes),sha256:response.Metadata?.sha256};
        }catch(error){
          if(error.name==='NoSuchKey')return null;
          throw error;
        }
      }
    };
    return await work(store);
  }finally{
    client?.destroy();
    lines.close();
    server.stdin.end();
    try{await done;}finally{clearTimeout(deadline);}
  }
};
