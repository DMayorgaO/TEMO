import {readFileSync} from 'node:fs';
import pg from 'pg';

const [id,...extra]=process.argv.slice(2);
if(extra.length || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id??'')){
  console.error('Indique únicamente el UUID de un turno de desarrollo.');
  process.exitCode=2;
}else{
  const client=new pg.Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',
    connectionTimeoutMillis:3000,statement_timeout:3000,lock_timeout:500,
    options:'-c default_transaction_read_only=on -c search_path=pg_catalog,temo'});
  try{
    const sql=readFileSync(new URL('./lib/shift-integrity.sql',import.meta.url),'utf8');
    await client.connect();
    await client.query('begin isolation level repeatable read read only');
    const scope=await client.query("select current_database()='temo_preview' and current_setting('transaction_read_only')='on' as ok");
    if(!scope.rows[0].ok)throw Error();
    const {rows:[report]}=await client.query(sql,[id]);
    await client.query('rollback');
    if(!report){
      console.error('Turno no encontrado en desarrollo.');
      process.exitCode=2;
    }else{
      const review=Object.keys(report.issues).length>0||report.missing_by_current_catalog>0;
      console.log(JSON.stringify({scope:'preview',review, ...report},null,2));
      if(review)process.exitCode=1;
    }
  }catch{
    console.error('Diagnóstico incompleto. Verifique preview, esquema y límites de tiempo.');
    process.exitCode=2;
  }finally{await client.end();}
}
