// Local mock only. No API, credentials or external navigation.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    for(const [width,height] of [[1366,768],[1920,1080]]){
      const page=await browser.newPage({viewport:{width,height}});
      await page.setContent(`<!doctype html><html lang="es"><title>Sesiones de prueba</title>
      <style>body{font:16px system-ui;margin:3%;color:#152f39}table{width:100%;border-collapse:collapse;text-align:left}
      th,td{padding:10px;border-bottom:1px solid #bad0cc}th,aside{background:#edf7f4}aside{padding:16px}
      button{padding:10px;color:white;background:#00665c;border:0}button:focus-visible{outline:3px solid #153774;outline-offset:3px}</style>
      <main><h1>Sesiones vigentes</h1><p>Hora de Managua. Una consulta no indica actividad humana. El entorno es orientativo.</p>
      <aside role="status"></aside><button>No reconozco este acceso</button>
      <dialog aria-labelledby="title"><h2 id="title">Proteger la cuenta</h2>
      <p>Avise de inmediato a la Administradora para cerrar todas las sesiones y revisar el acceso. No comparta códigos.</p>
      <form method="dialog"><button>Volver</button></form></dialog>
      <table><caption>Cuenta de prueba</caption><thead><tr>${['Alias','Entorno','Inicio','Última consulta aprox.','Vencimiento','Estado'].map(x=>'<th scope="col">'+x+'</th>').join('')}</tr></thead><tbody></tbody></table></main></html>`);
      await page.evaluate(()=>{
        const date=new Intl.DateTimeFormat('es-NI',{dateStyle:'short',timeStyle:'short',timeZone:'America/Managua',hour12:false});
        const start=Date.parse('2026-12-13T05:45:00Z');
        const when=ms=>date.format(start+ms);
        document.querySelector('aside').textContent='Nuevo acceso · Edge / Windows · '+when(300000);
        document.querySelector('button').onclick=()=>document.querySelector('dialog').showModal();
        for(const row of [['ad13f702','Edge / Windows',when(300000),when(300000),when(47100000),'Vigente'],
          ['00a10d04','Desconocido / Desconocido',when(0),when(300000),when(46800000),'Vigente · Esta sesión']]){
          const tr=document.querySelector('tbody').insertRow();
          for(const x of row)tr.insertCell().textContent=x;
        }
      });
      assert.equal(await page.getByRole('columnheader').count(),6);
      assert.match(await page.getByRole('status').innerText(),/23:50/);
      assert.match(await page.getByRole('row').last().innerText(),/13\/12.*12:45.*Esta sesión/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight));
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      assert.ok(await page.getByRole('dialog',{name:'Proteger la cuenta'}).isVisible());
      await page.keyboard.press('Escape');
      assert.equal(await page.locator(':focus').innerText(),'No reconozco este acceso');
      await page.close();
      console.log('OK',width,height);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
