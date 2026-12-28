import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {notices,letter} from '../../scripts/lib/backup-notices.mjs';
import {journal} from '../../scripts/lib/backup-guard.mjs';
import receiver from './helpers/alert-receiver-lab.cjs';

const day='2026-12-26',slot='backups/v1/'+day+'T0600.sealed';
const at=n=>new Date(Date.UTC(2026,11,26,12,11+n));
function lab(t){
  const dir=mkdtempSync(join(tmpdir(),'alert-lab-'));
  const writer=join(dir,'writer.sqlite'),file=join(dir,'monitor.sqlite');
  const log=journal(writer);
  const ctx={dir,file,writer,log,monitor:notices(file),
    scan:(head=()=>null,now=at(0))=>ctx.monitor.scan({writer,day,head,now}),
    send:(mode='normal',ms=5000)=>(id,line)=>receiver.deliver(dir,line,id,mode,ms,'backup'),
    restart(){ctx.monitor.close();ctx.monitor=notices(file);},
    mail(){
      const db=new DatabaseSync(join(dir,'mailbox.sqlite'),{readOnly:true});
      try{return db.prepare('SELECT line FROM alerts ORDER BY rowid').all().map(x=>JSON.parse(x.line));}
      finally{db.close();}
    }
  };
  t.after(()=>{ctx.monitor.close();log.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});});
  return ctx;
}

test('a missed backup generates one simulated message, a human acknowledgement prevents escalation',async t=>{
  const x=lab(t);
  await x.scan();await x.scan();
  assert.equal(x.monitor.incidents().length,1);
  assert.deepEqual(await x.monitor.dispatch(at(0),x.send()),{stored:1,failed:0});
  const [message]=x.mail();
  assert.equal(message.to,'administradora');
  assert.equal(message.code,'BACKUP_MISSING');
  assert.match(message.subject,/06:00 Managua/);
  assert.equal(x.monitor.incidents()[0].acknowledged,null);
  assert.equal(x.monitor.acknowledge(message.id,'suplente',at(1)),false);
  assert.equal(x.monitor.acknowledge(message.id,'administradora',at(1)),true);
  assert.equal(x.monitor.acknowledge(message.id,'administradora',at(2)),false);
  x.restart();await x.scan();await x.monitor.dispatch(at(31),x.send());
  assert.equal(x.mail().length,1);
});
test('lost confirmation retries the same message after restart without another mailbox entry',async t=>{
  const x=lab(t);await x.scan();
  assert.equal((await x.monitor.dispatch(at(0),x.send('lost'))).failed,1);
  const [mail]=x.mail();
  assert.equal(x.monitor.acknowledge(mail.id,'administradora',at(0)),false);
  x.restart();
  assert.equal((await x.monitor.dispatch(at(0),x.send())).stored,0);
  assert.equal((await x.monitor.dispatch(at(1),x.send())).stored,1);
  assert.equal(x.mail().length,1);
  assert.equal(x.monitor.deliveries()[0].attempts,2);
});
test('technical delivery alone escalates after 30 minutes, replacement can acknowledge',async t=>{
  const x=lab(t);await x.scan();
  for(const n of [0,29])await x.monitor.dispatch(at(n),x.send());
  assert.equal(x.mail().length,1);
  x.restart();
  await x.monitor.dispatch(at(30),x.send());
  const [,other]=x.mail();
  assert.equal(other.to,'suplente');
  assert.equal(x.monitor.acknowledge(other.id,'suplente',at(31)),true);
  assert.equal(x.monitor.incidents()[0].actor,'suplente');
});
test('four failed attempts trigger earlier escalation, exhausted notices survive restart',async t=>{
  const x=lab(t);await x.scan();
  for(const n of [0,1,6,16,17,18,23,33]){
    x.restart();
    assert.equal((await x.monitor.dispatch(at(n),x.send('offline'))).failed,1);
  }
  x.restart();
  assert.deepEqual(await x.monitor.dispatch(at(90),x.send()),{stored:0,failed:0});
  assert.deepEqual(x.monitor.deliveries().map(r=>[r.attempts,r.received]),[[4,null],[4,null]]);
  assert.equal(x.monitor.incidents()[0].acknowledged,null);
});
test('stale nonce, incorrect digest and timeout do not confirm delivery',async t=>{
  const x=lab(t);await x.scan();
  for(const [n,mode] of [[0,'stale'],[1,'wrong'],[6,'silent']]){
    await x.monitor.dispatch(at(n),x.send(mode,mode==='silent'?300:5000));
    assert.equal(x.monitor.deliveries()[0].received,null);
  }
  await x.monitor.dispatch(at(16),x.send());
  assert.equal(x.mail().length,1);
});
test('monitor works even if the writer never started, without creating the missing source',async t=>{
  const x=lab(t),writer=join(x.dir,'absent.sqlite');
  await x.monitor.scan({writer,day,now:at(840),head:()=>null});
  assert.equal(existsSync(writer),false);
  const alerts=x.monitor.incidents();
  assert.equal(alerts.filter(a=>a.code==='BACKUP_MISSING').length,8);
  assert.equal(alerts.filter(a=>a.code==='JOURNAL_UNAVAILABLE').length,1);
  assert.ok(alerts.some(a=>a.slot.endsWith('T2000.sealed')));
});
test('imports real journal failures, isolates dates and omits provider exception details',async t=>{
  const x=lab(t);
  x.log.alert(slot,'BACKUP_BUDGET',at(0));
  x.log.alert(slot.replace('26T','25T'),'BACKUP_FAILED',at(0));
  await x.scan(()=>{throw Error('sensitive detail');});
  assert.deepEqual(x.monitor.incidents().map(a=>a.code),['BACKUP_BUDGET','CHECK_UNAVAILABLE']);
  await x.monitor.dispatch(at(0),x.send());
  assert.equal(x.mail().length,2);
  assert.ok(!JSON.stringify(x.mail()).includes('sensitive'));
});
test('healthy metadata produces no alert and mismatched receipt requires review',async t=>{
  const x=lab(t);
  const meta={sha256:'a'.repeat(64),bytes:400};
  x.log.record({id:slot,...meta,status:'verified'},'pin');
  await x.scan(()=>meta);
  assert.deepEqual(x.monitor.incidents(),[]);
  await x.scan(()=>({...meta,bytes:401}));
  assert.equal(x.monitor.incidents()[0].code,'BACKUP_UNCONFIRMED');
});
test('two independent connections cannot claim the same attempt',async t=>{
  const x=lab(t),other=notices(x.file);
  try{
    await x.scan();
    const results=await Promise.all([x.monitor.dispatch(at(0),x.send()),other.dispatch(at(0),x.send())]);
    assert.equal(results.reduce((n,r)=>n+r.stored,0),1);
    assert.equal(x.monitor.deliveries()[0].attempts,1);
  }finally{other.close();}
});
test('mailbox rejects arbitrary fields and forged content',async t=>{
  const x=lab(t),id=randomUUID(),input={id,slot,level:0,code:'BACKUP_FAILED'};
  assert.throws(()=>letter({...input,slot:'extra'}));
  assert.throws(()=>letter({...input,code:'unknown'}));
  const parsed=JSON.parse(letter(input));
  await assert.rejects(x.send()(id,JSON.stringify({...parsed,extra:true})));
  await assert.rejects(x.send()(id,JSON.stringify({...parsed,body:'untrusted'})));
  assert.equal(existsSync(join(x.dir,'mailbox.sqlite')),false);
});

test('restart across year reviews skipped dates and current slots without duplicates',async t=>{
  const x=lab(t);
  const start='2026-12-30';
  const run=iso=>x.monitor.resume({start,now:new Date(iso),writer:x.writer,head:()=>null});
  await run('2026-12-31T01:00Z');
  x.restart();
  const r=await run('2027-01-02T12:11Z');
  assert.deepEqual(r,{live:true,reviewed:3,cursor:'2027-01-02',pending:false});
  const alerts=x.monitor.incidents();
  assert.equal(alerts.filter(a=>a.code==='BACKUP_MISSING').length,25);
  assert.equal(alerts.filter(a=>a.code==='MONITOR_GAP').length,1);
  await run('2027-01-02T12:12Z');
  assert.equal(x.monitor.incidents().length,alerts.length);
  await assert.rejects(run('2026-12-31T12:12Z'),/MONITOR_RANGE/);
});
test('older unavailable day remains pending while current day is checked',async t=>{
  const x=lab(t),start='2028-02-28',now=new Date('2028-03-01T12:11Z');
  const run=head=>x.monitor.resume({start,now,writer:x.writer,head});
  const first=await run(id=>{if(id.includes('02-29'))throw Error('offline');return null;});
  assert.equal(first.cursor,'2028-02-29');
  assert.ok(x.monitor.incidents().some(a=>a.slot.includes('03-01')));
  x.restart();
  assert.equal((await run(()=>null)).pending,false);
  assert.equal(x.monitor.incidents().filter(a=>a.code==='BACKUP_MISSING').length,17);
});
test('catch-up is bounded and delivery limit persists across restarts',async t=>{
  const x=lab(t),now=new Date('2027-01-08T05:59Z');
  const run=()=>x.monitor.resume({start:'2027-01-01',now,writer:x.writer,head:()=>null});
  assert.equal((await run()).reviewed,3);
  assert.equal((await run()).pending,false);
  assert.equal(x.monitor.incidents().length,56);
  const send=async()=> 'stored';
  assert.equal((await x.monitor.dispatch(now,send)).stored,8);
  x.restart();
  assert.equal((await x.monitor.dispatch(now,send)).stored,0);
  assert.equal((await x.monitor.dispatch(new Date(+now+300000),send)).stored,8);
  assert.equal(x.monitor.deliveries().filter(d=>d.received===null).length,40);
});
test('acknowledged incidents survive a missed day and a restart',async t=>{
  const x=lab(t),start=day;
  const run=now=>x.monitor.resume({start,now,writer:x.writer,head:()=>null});
  await run(at(0));await x.monitor.dispatch(at(0),async()=> 'stored');
  const d=x.monitor.deliveries()[0];
  assert.ok(x.monitor.acknowledge(d.id,'administradora',at(1)));
  x.restart();await run(at(1440));await x.monitor.dispatch(at(1440),async()=> 'stored');
  assert.equal(x.monitor.deliveries().filter(r=>r.incident===d.incident).length,1);
  assert.equal(x.monitor.incidents().find(r=>r.id===d.incident).actor,'administradora');
});
