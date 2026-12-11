'use strict';
const {test,expect}=require('@playwright/test');

test('private report deep link waits for unlock and keeps report dates and saved ratings consistent',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.clock.setFixedTime(new Date(2026,11,10,12,0,0));
  await page.goto('/personal/#report');
  const content=page.locator('#content'),setup=page.locator('#reportSetup');
  const preview=page.getByRole('region',{name:'Appointment report preview'});
  const passphrase='fictional report navigation passphrase';
  await expect(page.locator('#reportGateHint')).toBeVisible();
  await expect(content).toBeHidden();
  await expect(preview).toBeHidden();
  await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await page.getByLabel('Confirm passphrase').fill(passphrase);
  await page.getByRole('button',{name:'Create vault'}).click();
  await expect(setup).toBeFocused();
  await expect(setup.getByRole('heading',{name:'Appointment report',exact:true})).toBeInViewport();
  await expect(preview).toBeHidden();
  await expect(page.locator('#downloads a')).toHaveCount(0);

  const shortcuts=page.getByRole('navigation',{name:'Personal check-in sections'});
  const widths=await shortcuts.getByRole('link').evaluateAll(links=>links.map(a=>a.getBoundingClientRect().width));
  expect(Math.max(...widths)-Math.min(...widths)).toBeLessThan(1);
  await shortcuts.getByRole('link',{name:'Check in',exact:true}).click();
  await expect(page.locator('#editor')).toBeFocused();
  await page.locator('.scale.mood input[type=checkbox]').check();
  await page.getByRole('slider',{name:'Mood rating'}).fill('8');
  await page.getByRole('button',{name:'Save check-in'}).click();
  await expect(page.locator('#status')).toHaveText('Check-in saved on this device.');
  await shortcuts.getByRole('link',{name:'Report',exact:true}).click();
  await expect(setup).toBeFocused();
  await page.getByLabel('Report start date').fill('2026-12-10');
  await page.getByLabel('Report end date').fill('2026-12-09');
  await expect(page.getByRole('button',{name:'Prepare report'})).toBeDisabled();
  await expect(page.locator('#reportRangeError')).toBeVisible();
  await page.getByLabel('Report end date').fill('2026-12-10');
  await expect(page.locator('#period')).toHaveValue('custom');
  await expect(page.locator('#from')).toHaveValue('2026-12-10');
  await expect(page.locator('#through')).toHaveValue('2026-12-10');
  await expect(page.locator('#reportRangeError')).toBeHidden();
  await page.getByRole('button',{name:'Prepare report'}).click();
  await expect(preview).toContainText('Mood: 8.0 / 10 (1 rated)');
  await page.getByRole('button',{name:'Lock',exact:true}).click();
  await expect(content).toBeHidden();
  await expect(preview).toBeHidden();
  await expect(page.locator('#reportFrom')).toHaveValue('');
  await expect(page.locator('#reportThrough')).toHaveValue('');
  await expect(page.locator('#history')).toBeEmpty();

  await page.reload();
  await page.getByLabel('Passphrase',{exact:true}).fill('wrong fictional passphrase');
  await page.getByRole('button',{name:'Unlock',exact:true}).click();
  await expect(page.locator('#status')).toContainText('Could not open');
  await expect(content).toBeHidden();
  await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await page.getByRole('button',{name:'Unlock',exact:true}).click();
  await expect(setup).toBeFocused();
  await expect(preview).toBeHidden();
  await expect(page.locator('#history tbody tr')).toHaveCount(1);
  const bounds=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.width);
});

test('personal ratings keep the old device-test vault isolated and do not open the keyboard on edit',async({page})=>{
  await page.clock.setFixedTime(new Date(2026,11,10,12,0,0));
  await page.goto('/personal/');
  await expect(page.getByRole('button',{name:'Create vault'})).toBeEnabled();
  const passphrase='fictional isolated vault passphrase';
  const legacy=await page.evaluate(async pass=>{
    const payload={version:1,records:[{id:'fictional-device-test',when:'2026-12-10T09:00',mood:8,energy:6,anxiety:0}]};
    const envelope=await BalancePrivateRecordEnvelope.seal(JSON.stringify(payload),pass,'balance/device-review/v1');
    const item={revision:1,envelope};
    await new Promise((resolve,reject)=>{
      const request=indexedDB.open('balance-review-ratings',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('vault');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result,tx=db.transaction('vault','readwrite');
        tx.objectStore('vault').put(item,'ratings');
        tx.oncomplete=()=>{db.close();resolve()};tx.onabort=tx.onerror=()=>reject(tx.error);
      };
    });
    return item;
  },passphrase);
  await page.getByText('Restore an encrypted backup',{exact:true}).click();
  await page.getByLabel('Encrypted backup',{exact:true}).setInputFiles({name:'fictional-device-test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy.envelope))});
  await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await page.getByRole('button',{name:'Restore backup',exact:true}).click();
  await expect(page.locator('#status')).toContainText('Could not open the vault');
  await expect(page.locator('#content')).toBeHidden();
  await page.getByLabel('Encrypted backup',{exact:true}).setInputFiles([]);
  await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await page.getByLabel('Confirm passphrase').fill(passphrase);
  await page.getByRole('button',{name:'Create vault'}).click();
  await expect(page.locator('#editor')).toBeFocused();
  await expect(page.locator('#history')).toBeEmpty();
  // Matching numbers are legitimate personal ratings; provenance comes from the
  // vault and envelope scope, never a heuristic based on values.
  for(const [metric,value] of [['mood','8'],['energy','6'],['anxiety','0']]){
    await page.locator('.scale.'+metric+' input[type=checkbox]').check();
    await page.locator('.scale.'+metric+' input[type=range]').fill(value);
  }
  await page.getByRole('button',{name:'Save check-in'}).click();
  await expect(page.locator('#status')).toHaveText('Check-in saved on this device.');
  await expect(page.locator('#history tbody tr')).toHaveCount(1);
  await page.getByRole('button',{name:/Edit check-in/}).click();
  await expect(page.locator('#editor')).toBeFocused();
  await expect(page.locator('#when')).not.toBeFocused();
  await page.getByRole('button',{name:'Cancel edit'}).click();
  await page.getByText('Topics and appointments',{exact:true}).click();
  const clinical=page.locator('#clinical');
  await clinical.getByText('Add a topic',{exact:true}).click();
  await clinical.getByLabel('Discussion topic').fill('Fictional focus test topic');
  await clinical.getByRole('button',{name:'Save topic',exact:true}).click();
  await expect(page.locator('#status')).toHaveText('Topic saved.');
  await clinical.getByRole('button',{name:'Edit topic: Fictional focus test topic',exact:true}).click();
  await expect(page.locator('#topicEditor>summary')).toBeFocused();
  await expect(page.locator('#topicText')).not.toBeFocused();
  await clinical.getByRole('button',{name:'Cancel edit',exact:true}).click();
  await page.getByRole('button',{name:'Prepare report'}).click();
  await expect(page.getByRole('region',{name:'Appointment report preview'})).toContainText('Mood: 8.0 / 10 (1 rated)');
  const stored=await page.evaluate(async pass=>{
    async function item(name){return new Promise((resolve,reject)=>{
      const request=indexedDB.open(name,1);request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{const db=request.result,get=db.transaction('vault').objectStore('vault').get('ratings');get.onerror=()=>reject(get.error);get.onsuccess=()=>{db.close();resolve(get.result)}};
    })}
    const old=await item('balance-review-ratings'),personal=await item('balance-personal-ratings');
    return {old,personal:JSON.parse(await BalancePrivateRecordEnvelope.open(personal.envelope,pass,'balance/personal-checkins/v1'))};
  },passphrase);
  expect(stored.old).toEqual(legacy);
  expect(stored.personal.records).toHaveLength(1);
  expect(stored.personal.records[0].id).not.toBe('fictional-device-test');
});
