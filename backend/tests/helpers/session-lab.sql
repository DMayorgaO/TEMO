-- Disposable SEG-10B/10C database only. Never loaded by the application or migrations.
create schema session_lab;
revoke all on schema session_lab from public;
create table session_lab.sessions (
  public_id uuid primary key default gen_random_uuid(),
  fingerprint bytea unique not null check(octet_length(fingerprint)=32),
  user_id uuid not null references temo.usuarios(id_usuario),
  role_id uuid not null references temo.roles(id_rol),
  role_code text not null check(role_code in ('CAJERO','JEFA','TRANSFERISTA')),
  version integer not null check(version>0),
  mfa boolean not null check(mfa=(role_code='JEFA')),
  basic boolean not null,
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  check(expires_at=issued_at+interval '13 hours')
);
revoke all on session_lab.sessions from public;
create index sessions_owner on session_lab.sessions(user_id,issued_at desc);
create index sessions_expiry on session_lab.sessions(expires_at);

create table session_lab.closures (
  actor_id uuid not null references temo.usuarios(id_usuario),
  request_id uuid not null,
  target_id uuid not null references temo.usuarios(id_usuario),
  target_session uuid,
  action text not null check(action in ('SELF','ONE','ALL')),
  affected integer not null check(affected>=0),
  closed_at timestamptz not null default clock_timestamp(),
  primary key(actor_id,request_id),
  check((action='ALL')=(target_session is null))
);
revoke all on session_lab.closures from public;

-- A revoked row cannot be reopened, even through a later update.
create function session_lab.prevent_reactivation() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'Revocación definitiva' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function session_lab.prevent_reactivation() from public;
create trigger no_reactivation before update of revoked_at on session_lab.sessions
  for each row execute function session_lab.prevent_reactivation();

-- SEG-10E. Only disposable fixtures.
alter table session_lab.sessions
  add column ordinal bigint generated always as identity,
  add column environment text not null default 'Desconocido / Desconocido'
    check(environment ~ '^(Edge|Chrome|Firefox|Safari|Desconocido) / (Windows|Android|iOS|macOS|Linux|Desconocido)$'),
  add column seen timestamptz,
  add column hold boolean not null default false;
create index sessions_recent on session_lab.sessions(user_id,ordinal desc);
create index sessions_finished on session_lab.sessions(least(expires_at,revoked_at)) where not hold;
create table session_lab.notices(
  recipient uuid references session_lab.sessions on delete cascade,
  event uuid references session_lab.sessions on delete cascade,
  primary key(recipient,event)
);
create index notices_event on session_lab.notices(event);
create view session_lab.active as
 select s.public_id,s.user_id,s.ordinal,s.environment,s.issued_at,s.expires_at,s.seen
 from session_lab.sessions s join temo.usuarios u on u.id_usuario=s.user_id
 join temo.roles r on r.id_rol=u.id_rol
 where s.revoked_at is null and s.expires_at>clock_timestamp()
 and s.version=u.version_sesion and s.basic=u.debe_cambiar_contrasena
 and s.role_id=r.id_rol and s.role_code=r.codigo and u.estado='ACTIVO' and r.estado='ACTIVO'
 and (not s.mfa or exists(select 1 from temo.usuario_mfa f where f.id_usuario=s.user_id));
