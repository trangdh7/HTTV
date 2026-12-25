import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { AddressInfo } from 'node:net';
import express from 'express';
import { chromium } from 'playwright-core';
import { testDatabase } from './test-database';
import { createApp } from '../src/app';

test('Chrome → Angular → Express → SQL Server', async t=>{
  const db=await testDatabase(t);
  const app=createApp(undefined,db);
  const root=resolve('../frontend/dist/tv-show-frontend/browser');
  app.use(express.static(root));
  app.get('/{*path}',(_req,res)=>res.sendFile(resolve(root,'index.html')));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const baseURL='http://127.0.0.1:'+(server.address() as AddressInfo).port;
  t.after(()=>{server.closeAllConnections();server.close();});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({baseURL});
  page.setDefaultTimeout(5000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if (r.url().startsWith(baseURL+'/api/') && !r.ok()) errors.push(r.url()+':'+r.status());});
  page.on('dialog',async d=>{if(d.type()!=='confirm') errors.push(d.message()); await d.accept();});
  t.after(()=>{if(errors.length) console.log(errors);});
  await page.goto('/dang-ky?returnUrl=packages');
  const email='customer@example.com', password='SamplePass123';
  for (const [name,value] of Object.entries({name:'Khách hàng',phone:'0900123456',email,password,confirm:password})) {
    await page.locator('[formcontrolname='+name+']').fill(value);
  }
  await page.locator('app-register button[type=submit]').click();
  await page.waitForURL('**/mua-goi');
  await page.locator('#coupon').fill('CHAO20');
  await page.locator('.coupon button').click();
  await page.locator('.total dd').filter({hasText:'80.000'}).waitFor();
  await page.locator('.pay').click();
  await page.locator('aside [role=status]').filter({hasText:'chờ'}).waitFor();
  const [order]=await db('SELECT status,total_amount AS total FROM dbo.subscriptions');
  assert.equal(Number(order.total),80000);
  assert.equal(order.status,'pending');
  await db("UPDATE dbo.users SET role='admin' WHERE email=@email",{email});
  await page.goto('/admin/login');
  await page.locator('.stats button').first().click();
  await page.locator('.stats button').first().waitFor({state:'detached'});
  assert.equal((await db('SELECT status FROM dbo.subscriptions'))[0].status,'active');
  await page.goto('/admin/schedule');
  await page.locator('app-admin-schedule .add').first().click();
  for (const [name,value] of Object.entries({title:'Chrome test',start:'06:00',end:'07:00'})) {
    await page.locator('dialog [formcontrolname='+name+']').fill(value);
  }
  await page.locator('dialog button[type=submit]').click();
  await page.locator('dialog[open]').waitFor({state:'detached'});
  assert.equal((await db("SELECT id FROM dbo.schedule_events WHERE title='Chrome test'")).length,1);
  await page.goto('/admin/promotions');
  await page.locator('app-promotion-header header button').first().click();
  await page.locator('#discount-code').fill('GIFTCHROME');
  await page.locator('dialog .primary').click();
  await page.getByText('GIFTCHROME',{exact:true}).first().waitFor();
  await page.goto('/admin/plans');
  await page.locator('article .switch').first().click();
  await page.locator('article .switch[aria-checked=false]').first().waitFor();
  for (const path of ['home-layout','sync','channels','library','categories']) {
    await page.goto('/admin/'+path);
    await page.locator('h1').first().waitFor();
  }
  await page.goto('/admin/quick-add');
  const form = page.locator('app-quick-add-form');
  await form.locator('[formcontrolname=url]').fill('https://example.com/quick-add-check.mp4');
  await form.locator('[formcontrolname=category]').selectOption('content.series');
  const saved = page.waitForResponse(r => r.url().endsWith('/api/videos') && r.request().method() === 'POST');
  await form.locator('button.secondary').click();
  assert.equal((await saved).status(), 201);
  await form.waitFor({state:'detached'});
  await page.goto('/admin/library');
  await page.locator('.head button.add').click();
  await form.locator('[formcontrolname=url]').fill('https://example.com/library-check.mp4');
  await form.locator('[formcontrolname=category]').selectOption('admin.football');
  await form.locator('[formcontrolname=showOnHome]').uncheck({force:true});
  await form.locator('button.secondary').click();
  await form.waitFor({state:'detached'});
  await page.getByText('library-check',{exact:true}).first().waitFor();
  await page.goto('/trang-chu');
  await page.locator('app-home app-match-row').getByText('quick-add-check',{exact:true}).waitFor();
  assert.equal(await page.locator('app-home').getByText('library-check',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
});
