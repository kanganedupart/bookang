import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const dir='backups/december-picker-release';
const html=fs.readFileSync(process.env.BOOKFLOW_TEST_HTML||'bookang.html','utf8');
const seed=JSON.parse(fs.readFileSync(process.env.BOOKFLOW_TEST_STATE||'backups/december-picker-readonly-1796269835260/state.json'));
const fixture=fs.readFileSync('tests/withdrawal-ui-playwright-isolated.mjs','utf8');
seed.staffProfiles=new Function(fixture.slice(fixture.indexOf('function fnvId('),fixture.indexOf('function installFakeFirebase('))+';return seedState();')().staffProfiles;
const fake=new Function('return '+fixture.slice(fixture.indexOf('function installFakeFirebase('),fixture.indexOf('let forcedStaleResponses')).replaceAll('localStorage.getItem(stateKey)','globalThis.__isolatedState').replaceAll('localStorage.setItem(stateKey, JSON.stringify(seed))','globalThis.__isolatedState=JSON.stringify(seed)').replaceAll('localStorage.setItem(stateKey, JSON.stringify(path.length ? currentRoot : result))','globalThis.__isolatedState=JSON.stringify(path.length ? currentRoot : result)'))();
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const reports=[];
try {for(const width of [1440,390]){
 const ctx=await browser.newContext({viewport:{width,height:1000}});
 await ctx.route('**/*',r=>{const u=r.request().url();if(u==='https://picker.invalid/bookang.html')return r.fulfill({contentType:'text/html',body:html});if(u.includes('version.json'))return r.fulfill({json:{build:'2026-12-03.106'}});if(u.includes('bookflowStaffLogin'))return r.fulfill({json:{firebaseEmail:'isolated@example.invalid',firebasePassword:'isolated',role:'admin'}});if(u.includes('gstatic.com/firebasejs'))return r.fulfill({contentType:'application/javascript',body:''});return r.abort();});
 await ctx.addInitScript(fake,{seed,stateKey:'memory-only'});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('https://picker.invalid/bookang.html');await page.locator('#staffName').fill('검수자');await page.locator('#staffPin').fill('0000');await page.getByRole('button',{name:'로그인',exact:true}).click();await page.locator('#studentStatusSearch').waitFor();
 await page.evaluate(()=>{clearInterval(ecodingAutoSyncTimer);clearTimeout(ecodingForegroundSyncTimer);});
 const original=await page.evaluate(()=>globalThis.__isolatedState);
 await page.locator('[data-main-tab="일괄처리"]').click();await page.getByRole('button',{name:'교재',exact:true}).click();
 for(const pid of ['P2028CONCEPT','Pgbibcs','P2028CONCEPT']){
  await page.locator('#periodBar select').selectOption(pid);
  const detail=await page.evaluate(()=>{const ids=periodBookIds();return {count:processPickerBooks().length,foreign:processPickerBooks().filter(b=>!ids.has(b.id)).length};});
  assert.equal(detail.foreign,0);if(pid==='P2028CONCEPT')assert.equal(detail.count,13);
  await page.locator('.process-filter-row select').nth(0).selectOption('국어');
  const teachers=await page.locator('.process-filter-row select').nth(1).locator('option').allTextContents();
  if(pid==='P2028CONCEPT')assert.deepEqual([...teachers].sort(),['공통','백종수']);
  for(const teacher of teachers){await page.locator('.process-filter-row select').nth(1).selectOption(teacher);await page.waitForTimeout(200);await page.getByPlaceholder('교재명 입력 또는 선택',{exact:true}).fill('');await page.getByPlaceholder('교재명 입력 또는 선택',{exact:true}).click();
   assert.equal(await page.locator('#processBookResults button').count(),await page.evaluate(t=>processPickerBooks().filter(b=>b.subject==='국어'&&(b.teacher||'미지정')===t).length,teacher));
  }
  reports.push({width,pid,...detail,teachers});
 }
 const blocked=await page.evaluate(()=>{const old=arr(S.books).find(b=>!periodBookIds().has(b.id));const before=window.bid;chooseProcessBook(old.id);return window.bid===before;});assert(blocked);
 await page.screenshot({path:dir+'/verified-'+width+'.png',fullPage:true});
 assert.equal(await page.evaluate(()=>globalThis.__isolatedState),original);assert.deepEqual(errors,[]);await ctx.close();
}fs.writeFileSync(dir+'/picker-result.json',JSON.stringify({reports,productionWrites:0},null,2));console.log('PASS PC/mobile A-B-A exact period candidates, visible teacher/book lists, stale selection guard; no writes');}finally{await browser.close();}
