const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{
 const {build}=await import('vite');
 const root=path.resolve(__dirname,'..');
 const entry=path.join(root,'audit-status-lab.tsx');
 const bundle=await build({configFile:false,root,logLevel:'error',publicDir:false,
  plugins:[{name:'audit-status-lab',resolveId(id){if(id===entry)return entry;},
   load(id){if(id===entry)return `
     import React from 'react';
     import {createRoot} from 'react-dom/client';
     import {AuditCaptureStatus} from './src/components/AuditCaptureStatus';
     import './src/styles/global.css';
     const root=createRoot(document.getElementById('root'));
     window.showStatus=status=>root.render(<AuditCaptureStatus request={async()=>status}/>);
   `;}}],
  build:{write:false,rollupOptions:{input:entry}}});
 const js=bundle.output.find(f=>f.type==='chunk'&&f.isEntry).code;
 const css=bundle.output.find(f=>f.fileName.endsWith('.css')).source;
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try{
  for(const [width,height] of [[1366,768],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height}});
   await page.route('**/*',r=>r.abort());
   await page.setContent('<div id="root"></div>');
   await page.addStyleTag({content:css});
   await page.addScriptTag({type:'module',content:js});
   await page.waitForFunction(()=>typeof window.showStatus==='function',null,{timeout:5000});
   const counts={failed:0,overloaded:0};
   const data={scope:'current-process',startedAt:new Date().toISOString(),hasObservedGaps:false,
    categories:{ACCESO_DENEGADO:counts,LECTURA_SENSIBLE:counts}};
   async function show(value,expected,match){
    await page.evaluate(v=>window.showStatus(v),value);
    await page.waitForFunction(([n,text])=>document.querySelectorAll('[role=status]').length===n&&document.body.innerText.includes(text),[expected,match],{timeout:5000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   const alerts={failedAttempts:5,recovered:1,discarded:1,pending:0,coalesced:0};
   await show({...data,alerts},1,'Sin confirmar 1');
   await show({...data,alerts,hasObservedGaps:true,categories:{...data.categories,ACCESO_DENEGADO:{...counts,failed:1}}},2,'Registro parcial');
   await show({...data,alerts:{...alerts,discarded:-1}},1,'No se pudo comprobar');
   await show(data,0,'');
   await page.close();
   console.log('Audit capture and alert warnings passed',width,height);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
