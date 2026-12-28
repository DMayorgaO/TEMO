import { z } from 'zod';
import { parseCorsOrigins } from './cors-origins';
import { databaseRuntimeSchema } from './database.config';

const environmentSchema = z.object({
  APP_ENV: z.enum(['development', 'pilot', 'production']).default('development'),
  AUTH_SECRET: z.string().min(32),
  AUTH_TOKEN_HOURS: z.coerce.number().int().min(1).max(24).default(13),
  CORS_ORIGINS: z.string().default(''),
}).extend(databaseRuntimeSchema.shape);

// Compare only in memory. A hex key and its Base64 representation can be the same bytes.
function assertIndependentSecrets(config:Record<string,unknown>) {
  const seen=new Set<string>();
  for(const name of ['AUTH_SECRET','MFA_ENCRYPTION_KEY','BATCH_DRAFT_KEY','RESEND_API_KEY']){
    const raw=config[name];
    if(raw===undefined||raw==='')continue;
    if(typeof raw!=='string'||!raw.trim())throw new Error('Configuración de credenciales inválida.');
    const value=raw.trim();
    const forms=new Set([Buffer.from(value).toString('hex')]);
    if(/^[a-f0-9]{64}$/i.test(value))forms.add(value.toLowerCase());
    if(/^[A-Za-z0-9+/_-]{43}=?$/.test(value))forms.add(Buffer.from(value,'base64').toString('hex'));
    for(const form of forms){
      if(seen.has(form))throw new Error('Use claves independientes para sesión, MFA, borradores y correo.');
      seen.add(form);
    }
  }
}

export function validateEnvironment(config: Record<string, unknown>) {
  assertIndependentSecrets(config);
  const parsed = environmentSchema.parse(config);
  parseCorsOrigins(parsed.CORS_ORIGINS, parsed.APP_ENV !== 'development');
  if (parsed.APP_ENV !== 'development') {
    if (parsed.DATABASE_SSL !== 'true') {
      throw new Error('Los ambientes piloto y produccion requieren DATABASE_SSL=true.');
    }
    if (/localhost|temo_local_password/i.test(parsed.DATABASE_URL)) {
      throw new Error('Un ambiente remoto no puede utilizar la base de datos local.');
    }
  }
  return { ...config, ...parsed };
}
