// npm install --no-save playwright (test dependency only), then node tests/offline-browser.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'vyplatapp-test-')),source=await fs.readFile('Vyplatapp.html','utf8');
const executablePath=process.env.CHROME_PATH;
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
try{
 const context=await browser.newContext({offline:true,viewport:{width:1280,height:900}}),page=await context.newPage(),errors=[],network=[];
 page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://localhost:19876/'))network.push(r.url())});
 await page.route('http://localhost:19876/Vyplatapp.html',route=>route.fulfill({contentType:'text/html',body:source}));
 await page.goto('http://localhost:19876/Vyplatapp.html');
 await page.clock.setFixedTime(new Date('2026-09-21T09:00:00+02:00'));await page.evaluate(()=>snoozeStorageWarning());
 await page.evaluate(()=>go('settings'));assert.equal(await page.locator('#disk-connect').isDisabled(),true);assert.match(await page.locator('#connect-help').innerText(),/první dva kroky/);await page.evaluate(()=>go('today'));
 await page.evaluate(()=>{localStorage.setItem('vp.orders','original-app-sentinel');settings.reminders=[];render()});
 await page.locator('#q-amount').fill('12 345,50');await page.locator('#q-ico').fill('12345678');await page.locator('button[onclick="quickAdd()"]').click();
 assert.equal(await page.evaluate(()=>orders[0].amount),12345.5);
 const id=await page.evaluate(()=>orders[0].id);
 await page.evaluate(()=>go('orders'));await page.evaluate(id=>editOrder(id),id);await page.locator('#o-amount').fill('25000');await page.locator('#o-note').fill('Poznámka žluťoučký 🦋');await page.locator('#o-save').click();
 assert.equal(await page.evaluate(()=>orders[0].amount),25000);
 await page.evaluate(id=>delOrder(id),id);assert.equal(await page.evaluate(()=>activeOrders().length),0);await page.locator('#toast-b').click();assert.equal(await page.evaluate(()=>activeOrders().length),1);
 await page.evaluate(()=>{go('month');cycleMark('2026-09-22')});assert.equal(await page.evaluate(()=>monthStats('2026-09').target),160000);await page.evaluate(()=>cycleMark('2026-09-22'));assert.equal(await page.evaluate(()=>monthStats('2026-09').target),168000);
 await page.evaluate(()=>{go('settings');document.getElementById('st-name').value='Test';saveSettings();setPreset(5)});
 // Actual browser FileSystemFileHandle + createWritable (OPFS), with a picker replacement.
 await page.evaluate(async html=>{const dir=await navigator.storage.getDirectory();window.testHandle=await dir.getFileHandle('Vyplatapp.html',{create:true});const w=await testHandle.createWritable();await w.write(html);await w.close();window.showOpenFilePicker=async()=>[testHandle]},source);
 await page.evaluate(()=>{storageWarningUntil=0;checkStorageWarning()});assert.equal(await page.locator('#storage-warning').isVisible(),true);await page.evaluate(()=>connectHTML());assert.equal(await page.locator('#storage-warning').isVisible(),false);
 assert.match(await page.locator('#disk-status').innerText(),/Uloženo na disk/);
 assert.equal(await page.evaluate(()=>diskRevision===revision),true);
 // Changes arriving while a write is in flight must be included in the final HTML.
 await page.evaluate(async()=>{orders[0].amount=30000;persist();const saving=flushDisk();orders[0].amount=31000;persist();await saving});
 let saved=await page.evaluate(async()=>await(await testHandle.getFile()).text());assert.equal(JSON.parse(saved.match(/<script id="vyplatapp-data" type="application\/json">([\s\S]*?)<\/script>/)[1]).orders[0].amount,31000);
 await page.evaluate(()=>{setPreset(10);document.getElementById('p-custom').value='1';startPause()});await page.evaluate(()=>flushDisk());saved=await page.evaluate(async()=>await(await testHandle.getFile()).text());
 const file=path.join(temp,'Vyplatapp.html');await fs.writeFile(file,saved);
 const isolated=await browser.newContext({offline:true});const reopened=await isolated.newPage();reopened.on('pageerror',e=>errors.push(e.message));await reopened.goto('file://'+file);
 assert.deepEqual(await reopened.evaluate(()=>({amount:orders[0].amount,note:orders[0].note,name:settings.name,kind:dayMark('2026-09-22').kind,pause:pause.minutes,ends:!!pause.endsAt})),{amount:31000,note:'Poznámka žluťoučký 🦋',name:'Test',kind:'volno',pause:1,ends:true});
 await isolated.close();
 // Expired pause rings once and can be stopped without recursive re-entry.
 await page.evaluate(()=>{pause.endsAt=Date.now()-1;tick();tick()});assert.equal(await page.evaluate(()=>!!alarmTimer),true);await page.evaluate(()=>stopPause());assert.equal(await page.evaluate(()=>alarmTimer),null);
 // Legacy JSON import, idempotency, invalid input atomicity and script injection safety.
 const legacy=await page.evaluate(()=>({version:1,settings:copy(settings),orders:copy(orders),days:copy(days)}));legacy.orders.push({id:'legacy-order',date:'2026-09-18',amount:100,ico:'12345678',note:'</script><script>window.injected=true</script> & "',deleted:false,updated_at:'2026-09-21T10:00:00Z'});
 await page.evaluate(d=>mergeBackup(d),legacy);const length=await page.evaluate(()=>orders.length);await page.evaluate(d=>mergeBackup(d),legacy);assert.equal(await page.evaluate(()=>orders.length),length);
 const invalid=structuredClone(legacy);invalid.orders[0].date='2026-02-31';assert.equal(await page.evaluate(d=>{const before=JSON.stringify(snapshot());try{mergeBackup(d);return false}catch(e){return before===JSON.stringify(snapshot())}},invalid),true);
 await page.evaluate(()=>flushDisk());saved=await page.evaluate(async()=>await(await testHandle.getFile()).text());await fs.writeFile(file,saved);
 const injectionContext=await browser.newContext({offline:true});const injectionPage=await injectionContext.newPage();await injectionPage.goto('file://'+file);assert.equal(await injectionPage.evaluate(()=>window.injected),undefined);assert.equal(await injectionPage.evaluate(()=>orders.find(o=>o.id==='legacy-order').note),legacy.orders[1].note);await injectionContext.close();
 // Real downloads: HTML and a valid three-sheet Excel archive.
 const download=async action=>{const event=page.waitForEvent('download');await action();const d=await event;const dest=path.join(temp,d.suggestedFilename());await d.saveAs(dest);return dest};
 assert.equal(await page.evaluate(()=>typeof exportJSON),'undefined');const jsonFile=path.join(temp,'import-fixture.json');await fs.writeFile(jsonFile,JSON.stringify(await page.evaluate(()=>snapshot())));
 const input=page.locator('input[type="file"]');await input.setInputFiles(jsonFile);await page.waitForFunction(()=>document.getElementById('toast-t').textContent.startsWith('Import hotov'));
 const excel=await download(()=>page.evaluate(()=>exportXLSX('all')));assert.equal((await fs.readFile(excel)).readUInt32LE(0),0x04034b50);console.log('XLSX_ARTIFACT='+excel);
 const htmlFile=await download(()=>page.evaluate(()=>downloadHTML()));assert.ok((await fs.readFile(htmlFile,'utf8')).includes('legacy-order'));
 // Automatic debounce writes without an explicit save call.
 await page.evaluate(()=>{orders[0].amount=31500;persist()});await page.waitForFunction(()=>diskRevision===revision&&!diskBusy);assert.equal(await page.evaluate(async()=>dataFromHTML(await(await testHandle.getFile()).text()).orders[0].amount),31500);
 // A failed writer must not claim success or drop local data.
 await page.evaluate(()=>{window.realHandle=testHandle;fileHandle={getFile:()=>realHandle.getFile(),createWritable:async()=>{throw new DOMException('disk full','QuotaExceededError')}};orders[0].amount=31600;persist();return flushDisk()});assert.match(await page.locator('#disk-status').innerText(),/disk full/);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(STORAGE_KEY)).orders[0].amount),31600);
 await page.evaluate(async()=>{fileHandle=realHandle;await flushDisk()});assert.match(await page.locator('#disk-status').innerText(),/Uloženo na disk/);
 // Invalid settings leave the current state intact.
 await page.evaluate(()=>{go('settings');document.getElementById('st-daily').value='-1';saveSettings()});assert.equal(await page.evaluate(()=>settings.daily),8000);
 // A modified disk file must never be silently overwritten.
 await page.evaluate(async()=>{const w=await testHandle.createWritable();await w.write('external edit');await w.close();orders[0].amount=32000;persist();await flushDisk()});assert.match(await page.locator('#disk-status').innerText(),/Na disk se neuložilo/);assert.equal(await page.evaluate(async()=>await(await testHandle.getFile()).text()),'external edit');
 // Permission failure and cancellation keep local state and accurate disk status.
 await page.evaluate(html=>{window.showOpenFilePicker=async()=>[{getFile:async()=>new File([html],'Vyplatapp.html'),requestPermission:async()=>'denied'}]},source);await page.evaluate(()=>connectHTML());assert.match(await page.locator('#disk-status').innerText(),/nebyl povolen/);
 await page.evaluate(()=>{window.showOpenFilePicker=async()=>{throw new DOMException('cancel','AbortError')}});await page.evaluate(()=>connectHTML());assert.equal(await page.evaluate(()=>orders[0].amount),32000);
 await page.reload();await page.evaluate(()=>snoozeStorageWarning());assert.equal(await page.evaluate(()=>orders[0].amount),32000);assert.match(await page.locator('#disk-status').innerText(),/Obnovena novější/);
 // Unavailable storage and unavailable picker do not break CRUD.
 const fallbackContext=await browser.newContext({offline:true,viewport:{width:390,height:844}});await fallbackContext.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}});window.showOpenFilePicker=undefined});const fallback=await fallbackContext.newPage();fallback.on('pageerror',e=>errors.push(e.message));await fallback.goto('file://'+path.resolve('Vyplatapp.html'));await fallback.evaluate(()=>snoozeStorageWarning());await fallback.locator('#q-amount').fill('500');await fallback.locator('button[onclick="quickAdd()"]').click();assert.equal(await fallback.evaluate(()=>orders.length),1);await fallback.evaluate(()=>go('settings'));assert.match(await fallback.locator('#local-status').innerText(),/není dostupná/);assert.match(await fallback.locator('#local-help').innerText(),/stažení HTML/);
 assert.equal(await fallback.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await fallback.screenshot({path:path.join(temp,'mobile.png'),fullPage:true});await fallbackContext.close();
 // A second tab changing the same backup disconnects this tab before it can overwrite.
 const second=await context.newPage();await second.route('http://localhost:19876/',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}));await second.goto('http://localhost:19876/');await second.evaluate(key=>localStorage.setItem(key,JSON.stringify({changed:true})),await page.evaluate(()=>STORAGE_KEY));await page.waitForFunction(()=>storageConflict);assert.match(await page.locator('#disk-status').innerText(),/Jiná karta/);assert.equal(await page.evaluate(()=>fileHandle),null);await second.close();
 assert.equal(await page.evaluate(()=>localStorage.getItem('vp.orders')),'original-app-sentinel');assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 console.log('PASS: offline browser CRUD, undo, calendar, settings, real File System API writes, concurrent writes, HTML reopen, pause, legacy JSON, atomic validation, XSS, downloads, disk conflicts, permissions, cancel, backup recovery, unavailable storage/API, mobile layout, no network, original local data preserved');
 console.log('TEST_ARTIFACTS='+temp);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
