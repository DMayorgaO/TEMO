import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import config from '../backend/dist/config/database.config.js';
import validation from '../backend/dist/config/environment.validation.js';
import security from '../backend/dist/modules/database/database-security.js';
import {assessRuntime} from './check-runtime-security.mjs';
import {verifyTransport} from './check-postgres-tls.mjs';

export async function inspectConnection(client) {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    const {rows:[state]}=await client.query(`SELECT
      current_user=session_user AS direct_login,
      to_regclass('temo.borradores_lote') IS NOT NULL AS drafts,
      (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS backend_tls`);
    const role=await security.inspectDatabasePrivileges(client);
    let draftChecks=null;
    if(state.drafts) {
      const sql=await readFile(new URL('../docs/VERIFICACION_ROL_SEG13B.sql',import.meta.url),'utf8');
      const {rows:[result]}=await client.query(sql);
      draftChecks=result.permissions_ok===true && result.triggers_ok===true;
    }
    return {directLogin:state.direct_login===true,backendTls:state.backend_tls??null,
      restricted:role.suitableForRestrictedApi,blockerCount:role.blockers.length,draftChecks};
  } finally {
    await client.query('ROLLBACK');
  }
}

export function criteriaMet(r) {
  return ['sessionHours','poolSize','mailConfigured','nodeVersion','transportVerified',
    'directLogin','backendTls','restricted','draftChecks'].every(k=>r[k]===true)
    && r.blockerCount===0;
}

async function main() {
  const env=process.env;
  const runtime=assessRuntime(process.version,env,process.execArgv);
  if(process.argv.length!==3 || process.argv[2]!=='--render-readonly' ||
    env.RENDER!=='true'||env.APP_ENV!=='production'||runtime.tlsVerificationDisabled||
    !runtime.patchedForOctoberAdvisory||!/^([a-f0-9]{40})$/.test(env.RENDER_GIT_COMMIT??''))throw Error();
  const settings=validation.validateEnvironment({...env});
  const options=config.buildDatabaseOptions({get:(k,d)=>settings[k]??d});
  const url=new URL(options.connectionString);
  if(!url.hostname.endsWith('.pooler.supabase.com')||!['','5432','6543'].includes(url.port)
    ||options.ssl?.rejectUnauthorized!==true||url.search)throw Error();
  const tls=await verifyTransport(options);
  if(!tls.passed)throw Error();
  const client=new pg.Client({...options,application_name:'temo-render-readonly',statement_timeout:15000});
  try {
    await client.connect();
    if(!client.connection.stream.encrypted||!client.connection.stream.authorized)throw Error();
    const report={revision:env.RENDER_GIT_COMMIT,nodeVersion:process.version==='v22.23.4',
      sessionHours:settings.AUTH_TOKEN_HOURS===13,poolSize:options.max===5,
      mailConfigured:!!(env.RESEND_API_KEY?.trim()&&env.PASSWORD_RESET_EMAIL_FROM?.trim()),
      draftKeyPresent:!!env.BATCH_DRAFT_KEY?.trim(),transportVerified:true,
      ...await inspectConnection(client)};
    console.log(JSON.stringify(report));
    if(!criteriaMet(report))process.exitCode=3;
  } finally {await client.end();}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  main().catch(()=>{console.error('Diagnóstico inconcluso. Verifique el entorno de Render, TLS y acceso de lectura.');process.exitCode=2;});
}
