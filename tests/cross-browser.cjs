// Test dependency only: Playwright with Firefox/WebKit engines installed.
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'vyplatapp-cross-browser-'));
for(const name of (process.env.BROWSERS||'chromium,firefox,webkit').split(',')){
 const browser=await pw[name].launch({headless:true,...(name==='chromium'&&process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 // Playwright WebKit offline emulation also blocks file:// itself. Block all HTTP(S) instead.
 async function newContext(options={}){const c=await browser.newContext({...options,offline:name!=='webkit'});await c.route(/^https?:\/\//,r=>r.abort());return c}
 try{
 const context=await newContext({offline:true,viewport:{width:390,height:844},acceptDownloads:true});
 const page=await context.newPage(),errors=[],network=[];
 page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
 await page.goto('file://'+path.resolve('Vyplatapp.html'));
 assert.equal(await page.locator('#storage-warning').isVisible(),true);assert.match(await page.locator('#storage-warning-title').innerText(),/Miruško/);await page.getByRole('button',{name:'Připomenout později'}).click();assert.equal(await page.locator('#storage-warning').isVisible(),false);
 await page.evaluate(()=>{settings.reminders=[];render()});
 assert.equal(await page.locator('.savebar').count(),0);assert.equal(await page.locator('#html-download').isVisible(),false);assert.equal(await page.locator('#disk-status').isVisible(),false);
 await page.evaluate(()=>go('settings'));assert.equal(await page.locator('#html-download').isVisible(),true);assert.equal(await page.locator('#storage-guide .storage-steps>li:visible').count(),name==='chromium'?4:3);
 assert.deepEqual(await page.locator('#storage-guide .storage-steps>li h3').allTextContents(),['Stáhni aplikaci','Otevři stažený soubor','Zapni ukládání do HTML','Pracuj s aplikací']);if(name==='chromium')assert.equal(await page.locator('#disk-connect').isEnabled(),true);
 if(name!=='chromium'){assert.equal(await page.locator('#disk-connect').isVisible(),false);assert.equal(await page.evaluate(()=>canWriteHTML()),false)}
 await page.evaluate(()=>go('today'));
 await page.locator('#q-amount').fill('12 345,50');await page.locator('button[onclick="quickAdd()"]').click();
 assert.equal(await page.evaluate(()=>orders[0].amount),12345.5);assert.match(await page.locator('#disk-status').innerText(),/Uloženo v prohlížeči/);
 const id=await page.evaluate(()=>orders[0].id);
 await page.evaluate(()=>go('orders'));await page.evaluate(id=>editOrder(id),id);await page.locator('#o-amount').fill('15000');await page.locator('#o-note').fill('Čeština 🦋');await page.locator('#o-save').click();
 await page.evaluate(id=>delOrder(id),id);await page.locator('#toast-b').click();assert.equal(await page.evaluate(()=>activeOrders().length),1);
 await page.evaluate(()=>{go('month');const date=monthDays(ymOf(new Date())).find(d=>!isWeekend(d)&&!isHoliday(d));window.testDay=date;cycleMark(date)});assert.equal(await page.evaluate(()=>dayMark(testDay).kind),'dovolena');
 await page.evaluate(()=>{go('settings');document.getElementById('st-name').value='Test';saveSettings()});
 assert.equal(await page.locator('text=Přenos dat z původní aplikace').count(),0);
 const before=await page.evaluate(()=>({orders:copy(orders),days:copy(days),settings:copy(settings)}));
 await page.reload();await page.evaluate(()=>snoozeStorageWarning());assert.deepEqual(await page.evaluate(()=>({orders:copy(orders),days:copy(days),settings:copy(settings)})),before);
 const download=async action=>{const event=page.waitForEvent('download');await action();const d=await event,dest=path.join(temp,name+'-'+d.suggestedFilename());await d.saveAs(dest);return dest};
 await page.evaluate(()=>go('settings'));
 const html=await download(()=>page.locator('#html-download').click());
 const fresh=await newContext({offline:true});const portable=await fresh.newPage();await portable.goto('file://'+html);assert.equal(await portable.evaluate(()=>orders[0].amount),15000);assert.equal(await portable.evaluate(()=>orders[0].note),'Čeština 🦋');await fresh.close();
 await page.evaluate(()=>go('settings'));
 assert.equal(await page.locator('button[onclick="exportJSON()"]').count(),0);assert.equal(await page.evaluate(()=>typeof exportJSON),'undefined');const json=path.join(temp,name+'-legacy-import.json');await fs.writeFile(json,JSON.stringify(await page.evaluate(()=>snapshot())));
 await page.locator('input[type="file"]').setInputFiles(json);await page.waitForFunction(()=>document.getElementById('toast-t').textContent.startsWith('Import hotov'));assert.equal(await page.evaluate(()=>orders.length),1);
 const excel=await download(()=>page.locator('button[onclick="exportXLSX(\'all\')"]').click());assert.equal((await fs.readFile(excel)).readUInt32LE(0),0x04034b50);
 await page.evaluate(()=>{openPause();setPreset(5)});assert.match(await page.locator('#p-count').innerText(),/05:00/);await page.evaluate(()=>closePause());
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.evaluate(()=>{storageWarningUntil=0;checkStorageWarning()});assert.equal(await page.locator('#storage-warning').isVisible(),true);await page.screenshot({path:path.join(temp,name+'-warning.png')});await page.evaluate(()=>snoozeStorageWarning());
 await page.screenshot({path:path.join(temp,name+'.png'),fullPage:true});
 assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
 // Blocked storage cannot claim a successful save, even at initial startup.
 const blocked=await newContext({offline:true});await blocked.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}});window.showOpenFilePicker=undefined});const bp=await blocked.newPage();await bp.goto('file://'+path.resolve('Vyplatapp.html'));assert.match(await bp.locator('#disk-status').innerText(),/není dostupné/);assert.equal(await bp.locator('#disk-connect').isVisible(),false);await blocked.close();
 console.log('PASS '+name+' '+browser.version()+': file:// offline CRUD, local persistence across reload, calendar, settings, HTML portable to fresh profile, JSON import, saving reminder, XLSX download, pause, clean UI, blocked storage, 390px layout, no network/errors');
 }finally{await browser.close()}
}
console.log('TEST_ARTIFACTS='+temp);
})().catch(e=>{console.error(e);process.exitCode=1});
