const test = require('node:test');
const assert = require('node:assert/strict');
const { of, throwError, lastValueFrom } = require('rxjs');
const { SensitiveReadInterceptor } = require('../dist/common/errors/sensitive-read.interceptor');
const actor = '00000000-0000-4000-8000-000000000001';
const target = '00000000-0000-4000-8000-000000000002';
const host = request => ({ switchToHttp: () => ({ getRequest: () => request }) });

test('successful sensitive read audits actor and record without response data or credentials', async () => {
  const calls = [];
  const interceptor = new SensitiveReadInterceptor({ query: async (...args) => {calls.push(args);return {rowCount:1};} });
  const request = { method: 'GET', user: { id: actor }, route: { path: '/api/transactions/:id/detail' }, params: { id: target }, ip: '127.0.0.1',
    originalUrl: '/api/transactions/id/detail?token=hidden', headers: { authorization: 'hidden' } };
  const response = { records: [{ private: 'hidden' }] };
  assert.equal(await lastValueFrom(interceptor.intercept(host(request), { handle: () => of(response) })), response);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0][1], [actor, 'GET', '/api/transactions/:id/detail', '127.0.0.1', 'LECTURA_SENSIBLE', target, 'CONSULTAR']);
  assert.ok(!JSON.stringify(calls).includes('hidden'));
  await lastValueFrom(interceptor.intercept(host(request), { handle: () => of(response) }));
  assert.equal(calls.length, 1);
  request.params.id = '00000000-0000-4000-8000-000000000003';
  await lastValueFrom(interceptor.intercept(host(request), { handle: () => of(response) }));
  assert.equal(calls.length, 2);
});

test('public reference data, writes and failed reads do not produce success audit', async () => {
  const calls = [];
  const interceptor = new SensitiveReadInterceptor({ query: async (...args) => {calls.push(args);return {rowCount:1};} });
  for (const request of [
    { method: 'GET', route: { path: '/api/catalogs/usuarios' } },
    { method: 'GET', user: { id: actor }, route: { path: '/api/catalogs/currencies' } },
    { method: 'POST', user: { id: actor }, route: { path: '/api/transactions' } },
  ]) await lastValueFrom(interceptor.intercept(host(request), { handle: () => of([]) }));
  await assert.rejects(lastValueFrom(interceptor.intercept(host({ method: 'GET', user: { id: actor }, route: { path: '/api/catalogs/usuarios' } }),
    { handle: () => throwError(() => new Error('denied')) })));
  assert.equal(calls.length, 0);
});

test('notification polling is audited once per grouping window without copying its content',async()=>{
 const calls=[];const interceptor=new SensitiveReadInterceptor({query:async(...args)=>{calls.push(args);return {rowCount:1};}});
 const request={method:'GET',user:{id:actor},route:{path:'/api/shifts/notifications'},ip:'127.0.0.1'};
 for(let i=0;i<20;i++)await lastValueFrom(interceptor.intercept(host(request),{handle:()=>of([{amount:987.65,customer:'private-notification'}])}));
 assert.equal(calls.length,1);assert.equal(calls[0][1][2],'/api/shifts/notifications');
 assert.ok(!JSON.stringify(calls).includes('private-notification'));assert.ok(!JSON.stringify(calls).includes('987.65'));
});

test('paginated transaction reads retain auxiliary audit without recording filters',async()=>{
 const calls=[];const interceptor=new SensitiveReadInterceptor({query:async(...args)=>{calls.push(args);return {rowCount:1};}});
 await lastValueFrom(interceptor.intercept(host({method:'GET',user:{id:actor},route:{path:'/api/transactions/table'},originalUrl:'/api/transactions/table?search=private-search',ip:'127.0.0.1'}),{handle:()=>of({rows:[],total:0})}));
 assert.equal(calls.length,1);assert.equal(calls[0][1][2],'/api/transactions/table');assert.ok(!JSON.stringify(calls).includes('private-search'));
});

test('HEAD sensitive reads retain their actual method, grouping and privacy; failures are not successes',async()=>{
 const calls=[];const interceptor=new SensitiveReadInterceptor({query:async(...args)=>{calls.push(args);return {rowCount:1};}});
 const request={method:'HEAD',user:{id:actor},route:{path:'/api/transactions/:id/detail'},params:{id:target},ip:'127.0.0.1',originalUrl:'?search=private-marker',headers:{authorization:'private-marker'}};
 for(let i=0;i<2;i++)await lastValueFrom(interceptor.intercept(host(request),{handle:()=>of({secret:'private-marker'})}));
 assert.equal(calls.length,1);assert.equal(calls[0][1][1],'HEAD');assert.equal(calls[0][1][5],target);
 await lastValueFrom(interceptor.intercept(host({...request,method:'GET'}),{handle:()=>of([])}));
 assert.equal(calls.length,2);assert.equal(calls[1][1][1],'GET');assert.ok(!JSON.stringify(calls).includes('private-marker'));
 await assert.rejects(lastValueFrom(interceptor.intercept(host({...request,params:{id:actor}}),{handle:()=>throwError(()=>Error('denied'))})),/denied/);
 assert.equal(calls.length,2);
});
