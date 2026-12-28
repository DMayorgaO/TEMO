export function isPrivateDevelopmentAddress(value: string): boolean {
  const host=value.replace(/^::ffff:/,'');
  if(host==='localhost'||host==='::1')return true;
  const parts=host.split('.');
  if(parts.length!==4||parts.some(part=>!/^\d{1,3}$/.test(part)||Number(part)>255))return false;
  const [a,b]=parts.map(Number);
  return a===127||a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
}

export function frontendSecurityPolicy(apiUrl: string, development = false, meta = false, sockets: string[] = []): string {
  const relative=apiUrl==='/api'&&development;
  const api = new URL(apiUrl,relative?'http://localhost':undefined);
  if (!['http:', 'https:'].includes(api.protocol) || api.username || api.password) {
    throw new Error('VITE_API_URL debe ser una URL HTTP(S) sin credenciales.');
  }
  for(const socket of sockets){
    const url=new URL(socket);
    if(!development||url.protocol!=='ws:'||url.origin!==socket||url.username||url.password||!isPrivateDevelopmentAddress(url.hostname))throw new Error('Origen HMR local invalido.');
  }
  const directives = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "form-action 'self'",
    `script-src 'self'${development ? " 'unsafe-inline'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${relative?'':` ${api.origin}`}${development ? ' ws://127.0.0.1:* ws://localhost:*' : ''}${sockets.length?` ${sockets.join(' ')}`:''}`,
  ];
  // Los navegadores solo aplican frame-ancestors cuando llega como cabecera HTTP.
  if (!meta) directives.push("frame-ancestors 'none'");
  return directives.join('; ');
}

/** Vite substitutes public values into client code, including during local development. */
export function assertPublicEnvironment(env:Record<string,string>) {
  const allowed=new Set(['VITE_API_URL','VITE_APP_ENV','VITE_BATCH_DRAFTS','VITE_DEV_LOCAL_PROXY','VITE_SESSION_IDLE_MINUTES']);
  if(Object.keys(env).some(key=>!allowed.has(key)))
    throw new Error('Variable pública no autorizada. Revise la configuración VITE_.');
  function invalid():never{throw new Error('Configuración pública de TEMO inválida.');}
  if(env.VITE_APP_ENV&&!['development','preview','pilot','production'].includes(env.VITE_APP_ENV))invalid();
  for(const flag of [env.VITE_BATCH_DRAFTS,env.VITE_DEV_LOCAL_PROXY])if(flag&&!['0','1'].includes(flag))invalid();
  if(env.VITE_SESSION_IDLE_MINUTES&&!/^\d{1,4}$/.test(env.VITE_SESSION_IDLE_MINUTES))invalid();
  const url=env.VITE_API_URL;
  if(env.VITE_APP_ENV==='production'&&(url!=='https://api.miscelaneaolivera.com/api'||env.VITE_DEV_LOCAL_PROXY==='1'))invalid();
  if(!url||url==='/api'&&env.VITE_APP_ENV!=='production')return;
  try{
    const api=new URL(url);
    if(!['http:','https:'].includes(api.protocol)||api.username||api.password||api.search||api.hash||
       !['/api','/api/'].includes(api.pathname)||url!==api.origin+api.pathname||
       (env.VITE_APP_ENV==='production'&&api.protocol!=='https:'))invalid();
  }catch{invalid();}
}

export function allowDevelopmentRequest(
  remote: string, host: string | undefined, origin: string | undefined,
  addresses: readonly string[], port: number,
): boolean {
  return isPrivateDevelopmentAddress(remote)
    && ['localhost', '127.0.0.1', ...addresses.filter(isPrivateDevelopmentAddress)]
      .some(address => host === address + ':' + port)
    && (origin === undefined || origin === 'http://' + host);
}
