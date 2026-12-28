const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const userId='11111111-1111-4111-8111-111111111111';
const reviewId='22222222-2222-4222-8222-222222222222',openId='33333333-3333-4333-8333-333333333333';
const counts={NIO:{total:1000,lines:[{denomination:100,piles25:0,loose:10}]},USD:{total:0,lines:[]}};
const review={database_id:reviewId,id:'TUR-000100',estado:'EN_REVISION',id_sucursal:reviewId,sucursal:'SUCURSAL QA',caja:'Caja QA',cajero:'SALIENTE QA',cambio_nio:'0',
  cashCounts:{ACTUAL:counts},expectedCash:{NIO:1000,USD:0},expectedGeneralRate:36.4,balances:[],
  availableAccounts:[{account_id:reviewId,account:'BAC NIO',entity:'BAC',currency:'NIO'}],
  availableMovements:[{entity:'BAC',code:'DC',name:'Deposito',direction:'Ingreso',accountDirection:'Ingreso',affectsAccount:true,currencies:['NIO']}]};
const open={...review,database_id:openId,id:'TUR-000101',estado:'ABIERTO'};
(async()=>{
  const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true});
for(const digital of [false,true])for(const width of [1366,1920]){let remote={status:'empty'},other={status:'empty'};const transferAttempts=[],errors=[];
  try{
    const context=await browser.newContext({viewport:{width,height:width===1366?768:1080},timezoneId:'America/Managua'});
    const user={id:userId,fullName:'SALIENTE QA',roleCode:digital?'JEFA':'CAJERO',roleName:'Cajero',permissions:['VER_CASH_COUNT','VER_TRANSACTIONS','VER_TRANSFERS']};
    await context.addInitScript(user=>{sessionStorage.setItem('temo:auth-token','synthetic-session');sessionStorage.setItem('temo:auth-user',JSON.stringify(user));},user);
    await context.route('**/api/**',async route=>{
      const r=route.request(),p=new URL(r.url()).pathname.replace(/^.*\/api/,'');let body=[];
      if(p==='/auth/me')body={user};
      else if(p==='/shifts/access')body={active:open,prepared:null};
      else if(p==='/shifts')body=[open,review];
      else if(p==='/shifts/current'||p===`/shifts/${openId}`)body=open;
      else if(p===`/shifts/${reviewId}`)body=review;
      else if(p==='/transfers/context')body={shifts:[{id:openId,code:open.id,branch_id:reviewId,branch:open.sucursal,cashier:open.cajero,register:open.caja},...(digital?[{id:reviewId,code:'OTHER',branch_id:reviewId,cashier:'OTHER',branch:'QA'}]:[])],accounts:[{id:userId,currency:'NIO',alias:'QA NIO',branch_id:reviewId}]};
      else if(p==='/transfers/draft'){
        const {action,input}=r.postDataJSON();
        if((input?.shiftId??r.postDataJSON().shiftId)===reviewId){
          if(action==='save'){
            assert.equal(input.revision,other.revision??null);
            assert.equal(input.draft.accountId,'');
            other={status:'review',draft:input.draft,revision:crypto.randomUUID(),requestId:input.requestId};
            body={status:'saved',revision:other.revision};
          }else body=other;
        }
        else if(action==='save'){
          assert.equal(input.revision,remote.revision??null);
          const draft=require('../../backend/dist/modules/transactions/batch-draft-store').transferPayload.parse(input.draft);
          remote={status:'review',draft,revision:crypto.randomUUID(),requestId:input.requestId};
          body={status:'saved',revision:remote.revision};
        }else if(action==='discard'){
          assert.equal(input.revision,remote.revision);remote={status:'empty'};body={status:'discarded'};
        }else body=remote;
      }else if(p==='/transfers'&&r.method()==='POST'){
        transferAttempts.push(r.postDataJSON());
        if(transferAttempts.length===1)return route.abort('connectionclosed');
        body={database_id:reviewId};remote={status:'empty'};
      }
      await route.fulfill({json:body});
    });
    const page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:3188/#/transferencias');
    await page.getByRole('heading',{name:'Transferencias registradas',exact:true}).waitFor();
    await page.getByRole('button',{name:'Agregar',exact:true}).click();
    const transfer=page.locator('.transfer-modal');
    if(digital){
      await transfer.getByRole('button',{name:'Digital',exact:true}).click();
      await transfer.locator('.transfer-form-account select').selectOption(userId);
      await transfer.getByLabel('Monto').fill('100');
    }else await transfer.locator('[data-cash-scope="transfer-cash"][data-cash-currency="NIO"][data-cash-row="3"][data-cash-column="1"]').fill('1');
    await transfer.getByText('Borrador protegido').waitFor({timeout:7000});
    if(digital){
      await transfer.locator('.transfer-form-shift select').selectOption(reviewId);
      await transfer.getByRole('button',{name:'Digital',exact:true}).click();
      assert.equal(await transfer.locator('.transfer-form-account select').inputValue(),'');
      await transfer.locator('.transfer-form-shift select').selectOption(openId);
      await transfer.getByRole('button',{name:'Recuperar'}).click();
      await transfer.getByText('Borrador protegido').waitFor();
    }
    const original=remote.requestId;
    await page.reload();
    await page.getByRole('button',{name:'Agregar',exact:true}).click();
    await transfer.getByRole('button',{name:'Recuperar'}).click();
    assert.equal(transferAttempts.length,0);
    if(digital)assert.equal(await transfer.locator('.transfer-form-account select').inputValue(),userId);
    else assert.equal(await transfer.locator('[data-cash-row="3"][data-cash-column="1"]').inputValue(),'1');
    await transfer.getByRole('button',{name:'Guardar',exact:true}).evaluate(button=>{button.click();button.click();});
    await transfer.getByText(/RED-CON-002/).waitFor();
    assert.equal(transferAttempts.length,1);
    await transfer.getByRole('button',{name:'Guardar',exact:true}).click();
    await transfer.waitFor({state:'hidden'});
    assert.equal(transferAttempts.length,2);
    assert.equal(transferAttempts[0].shiftId,openId);
    assert.equal(transferAttempts[0].accountId,digital?userId:null);
    assert.equal(transferAttempts[0].amount,100);
    assert.equal(transferAttempts[0].requestId,original);
    assert.deepEqual(transferAttempts[0],transferAttempts[1]);
    assert.deepEqual(errors,[]);
    await context.close();
  }catch(error){await browser.close();throw error;}
}
await browser.close();console.log('Transfer draft recovery and uncertain retry passed at both sizes');
})().catch(e=>{console.error(e);process.exitCode=1;});