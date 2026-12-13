'use strict';
module.exports=(test,expect,boot)=>{
  test('ritual edits use the shared intention spectrum and preserve precise saved and historical values',async({page})=>{
    await boot(page,'light',false,true);
    await page.evaluate(()=>commit(()=>{
      state.rituals=[{id:'direction',name:'Fictional tea gesture',interval:7,flexible:true,audience:'her',intention:8},
        {id:'pending-ritual',name:'Fictional pending gesture',interval:7,flexible:true,audience:'us',intention:null},
        {id:'paused-ritual',name:'Fictional paused gesture',interval:7,paused:true,audience:'us',intention:5},
        {id:'snoozed-ritual',name:'Fictional snoozed gesture',interval:7,snooze:addDateDays(date(),2),audience:'us',intention:5}];
      state.log=[{id:'prior-ritual-log',name:'Fictional tea gesture',cat:'Other',day:addDateDays(date(),-1),source:'ritual:direction',intention:8,audience:'her'}];
    }));
    const studio=page.locator('#balance-studio'),nav=studio.getByRole('navigation',{name:'Balance screens'});
    await nav.getByRole('button',{name:'Actions',exact:true}).click();
    await studio.getByRole('button',{name:'Little Rituals',exact:true}).click();
    await expect(studio.getByRole('button',{name:'Did this: Fictional paused gesture',exact:true})).toBeDisabled();
    await expect(studio.getByRole('button',{name:'Did this: Fictional snoozed gesture',exact:true})).toBeDisabled();
    await studio.getByRole('button',{name:'Edit Fictional tea gesture',exact:true}).click();
    let editor=studio.getByRole('dialog');
    await expect(editor.locator('#rating')).toHaveValue('8');
    await expect(editor.locator('.intention-ticks i')).toHaveCount(11);
    await editor.getByRole('button',{name:'Save changes',exact:true}).click();
    expect(await page.evaluate(()=>state.rituals.find(r=>r.id==='direction').intention)).toBe(8);
    await studio.getByRole('button',{name:'Edit Fictional tea gesture',exact:true}).click();
    editor=studio.getByRole('dialog');
    await editor.locator('[data-intention-pick="5"]').click();
    await editor.getByRole('button',{name:'Save changes',exact:true}).click();
    expect(await page.evaluate(()=>state.rituals.find(r=>r.id==='direction'))).toMatchObject({intention:5,audience:'us'});
    await studio.getByRole('button',{name:'Did this: Fictional tea gesture',exact:true}).click();
    await editor.getByRole('button',{name:'Log action',exact:true}).click();
    await expect(studio.getByRole('button',{name:'Edit Fictional tea gesture',exact:true})).toBeFocused();
    expect(await page.evaluate(()=>state.log.find(r=>r.source==='ritual:direction'&&r.day===date()))).toMatchObject({intention:5,audience:'us'});
    expect(await page.evaluate(()=>state.log.find(r=>r.id==='prior-ritual-log'))).toMatchObject({intention:8,audience:'her'});
    await studio.getByRole('button',{name:'Edit Fictional pending gesture',exact:true}).click();
    editor=studio.getByRole('dialog');
    await expect(editor.locator('#rating')).toHaveAttribute('aria-valuetext','Choose who this was for');
    await expect(editor.locator('input[name="intention"]')).toHaveValue('');
    await editor.getByRole('button',{name:'Save changes',exact:true}).click();
    await expect(editor).toBeVisible();
    expect(await page.evaluate(()=>state.rituals.find(r=>r.id==='pending-ritual').intention)).toBeNull();
    await editor.locator('[data-intention-pick="0"]').click();
    await editor.getByRole('button',{name:'Save changes',exact:true}).click();
    await studio.getByRole('button',{name:'Did this: Fictional pending gesture',exact:true}).click();
    await editor.getByRole('button',{name:'Log action',exact:true}).click();
    expect(await page.evaluate(()=>state.log.find(r=>r.source==='ritual:pending-ritual'))).toMatchObject({intention:0,audience:'me'});
  });
};
