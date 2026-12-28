// Adapter for existing financial UI fixtures; pagination itself has separate browser tests.
exports.transactionTableFixture=(url,body)=>{
 const u=new URL(url);
 if(u.pathname.endsWith('/transactions/pending')&&u.searchParams.has('limit')){
   const q=u.searchParams;
   const open=r=>!['PAGADO','CANCELADO'].includes(r.estado);
   const rows=body.filter(r=>(!q.has('currency')||r.moneda===q.get('currency'))&&
     (!q.has('day')||r.fecha_creacion.startsWith(q.get('day')))&&
     (q.get('paid')!=='false'||open(r))&&
     (!q.has('ids')||q.get('ids').split(',').includes(r.database_id))&&
     (!q.has('search')||r.contraparte.includes(q.get('search'))));
   const summary={POR_COBRAR:{NIO:0,USD:0,count:0},POR_PAGAR:{NIO:0,USD:0,count:0}};
   for(const r of rows.filter(open)){summary[r.tipo][r.moneda]+=Number(r.saldo_pendiente);summary[r.tipo].count++;}
   const offset=Number(q.get('offset'));
   return {total:rows.length,summary,rows:rows.slice(offset,offset+Number(q.get('limit')))};
 }
 if(!u.pathname.endsWith('/transactions/table'))return body;
 const currency=u.searchParams.get('currency'),inactive=u.searchParams.get('inactive')==='true';
 const rows=body.filter(r=>(inactive||r.estado!=='ANULADA')&&(!currency||r.moneda===currency));
 const offset=Number(u.searchParams.get('offset')||0),limit=Number(u.searchParams.get('limit')||10);
 return {rows:rows.slice(offset,offset+limit),total:rows.length,totals:{}};
};
