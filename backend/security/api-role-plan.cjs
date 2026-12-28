// Offline review only. Never connects, sets credentials or changes shared ACLs.
const ident=value=>{if(!/^[a-z_][a-z0-9_]*$/.test(value))throw Error('Invalid profile identifier');return '"'+value+'"';};
const qualified=o=>`${ident(o.schema)}.${ident(o.name)}`;
const signature=o=>{
 const args=o.arguments.split(', ').filter(a=>!/^OUT [a-z_]+ (text|integer|bytea|boolean)$/.test(a)).join(', ');
 if(!/^(?:(?:text|integer|bytea|boolean)(?:\[\])?(?:, (?:text|integer|bytea|boolean)(?:\[\])?)*)?$/.test(args))throw Error('Invalid routine signature');
 return `${qualified(o)}(${args})`;
};

function rolePlan(profile,role='temo_api'){
 const target=ident(role);
 const statements=['create role '+target+' nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls'];
 const schemas=new Set([...profile.relations.filter(o=>o.privileges.length),
  ...profile.functions.filter(o=>o.execute),...profile.types.filter(o=>o.usage)].map(o=>o.schema));
 for(const schema of schemas)if(!profile.schemas.includes(schema))throw Error('Unknown schema');
 for(const schema of schemas) statements.push('grant usage on schema '+ident(schema)+' to '+target);
 for(const o of profile.relations){
  const sequence=o.kind==='S';
  const allowed=sequence?['USAGE']:['SELECT','INSERT','UPDATE','DELETE'];
  if(o.privileges.some(p=>!allowed.includes(p)))throw Error('Unexpected profile privilege');
  if(o.privileges.length)statements.push('grant '+o.privileges.join(',')+' on '+(sequence?'sequence ':'table ')+qualified(o)+' to '+target);
 }
 for(const o of profile.functions)if(o.execute){
  if(o.definer)throw Error('Unexpected definer');
  statements.push('grant execute on function '+signature(o)+' to '+target);
 }
 for(const o of profile.types)if(o.usage)statements.push('grant usage on type '+qualified(o)+' to '+target);
 return statements;
}
module.exports={rolePlan,ident,signature,qualified};
if(require.main===module){
 const base=require('./api-sql-profile.json'),extra=require('./api-sql-profile-057.json');
 if(process.argv.length!==3||!['056','060'].includes(process.argv[2]))throw Error('Expected 056 or 060');
 const profile=process.argv[2]==='056'?base:{...base,relations:base.relations.concat(extra.relations),functions:base.functions.concat(extra.functions)};
 console.log(['-- Review only. No login or shared ACL changes.','BEGIN',...rolePlan(profile),'ROLLBACK'].join(';\n')+';');
}
