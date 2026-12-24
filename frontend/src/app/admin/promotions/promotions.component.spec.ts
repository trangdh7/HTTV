import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { PromotionService, day } from '../../packages/coupons';
import { PackagesComponent } from '../../packages/packages.component';
import { PromotionEditorComponent } from './promotion-editor.component';
import { PromotionsComponent } from './promotions.component';

describe('Promotions', () => {
  const key = 'demo-promotions-v1';
  beforeEach(() => {
    localStorage.removeItem(key);
    TestBed.configureTestingModule({ imports: [PromotionsComponent, PackagesComponent], providers: [provideRouter([])] });
  });
  afterEach(() => {
    localStorage.removeItem(key);
    localStorage.removeItem('demo-account');
  });

  it('displays campaigns, filters codes and creates a personal gift in the drawer', async () => {
    const fixture = TestBed.createComponent(PromotionsComponent);
    const page = fixture.componentInstance;
    const el: HTMLElement = fixture.nativeElement;
    const click = (s: string) => { el.querySelector<HTMLButtonElement>(s)!.click(); fixture.detectChanges(); };
    fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(4);
    click('nav button:nth-child(2)');
    expect(el.querySelectorAll('tbody tr').length).toBe(5);
    page.query = 'tv0028';
    fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    click('td:last-child button');
    click('.menu button:last-child');
    expect(page.db.status(page.coupons[0])).toBe('paused');
    spyOn(page, 'copy').and.resolveTo();
    click('header button');
    await fixture.whenStable();
    expect(el.querySelector('dialog')!.open).toBeTrue();
    const editor: PromotionEditorComponent = fixture.debugElement.query(By.directive(PromotionEditorComponent)).componentInstance;
    editor.coupon!.code = 'CHAO20';
    editor.submit();
    expect(editor.error).toBeTruthy();
    click('.segment button:last-child');
    await fixture.whenStable();
    for (const [selector, value] of [['#discount-code', 'gift-test'], ['input[name=recipient]', 'test@example.com']]) {
      const field = el.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
    await fixture.whenStable();
    expect(editor.coupon!.code).toBe('GIFT-TEST');
    expect(editor.coupon!.recipient).toBe('test@example.com');
    expect(Array.from(el.querySelectorAll<HTMLInputElement>('dialog input:invalid')).map(e => e.name)).toEqual([]);
    const submit = spyOn(editor,'submit').and.callThrough();
    const saveButton = el.querySelector<HTMLButtonElement>('dialog .primary')!;
    expect(saveButton.type).toBe('submit');
    expect(saveButton.form?.checkValidity()).toBeTrue();
    click('dialog .primary');
    expect(submit).toHaveBeenCalled();
    expect(page.copy).toHaveBeenCalledWith('GIFT-TEST');
    expect(page.pages).toBe(2);
    const checkout = TestBed.createComponent(PackagesComponent).componentInstance;
    checkout.account.login('other@example.com');
    checkout.toggleCoupon('gift-test');
    expect(checkout.invalid()).toBeTrue();
    checkout.account.login('test@example.com');
    checkout.toggleCoupon('gift-test');
    expect(checkout.discount()).toBe(30000);
    checkout.register();
    expect(checkout.total()).toBe(70000);
    expect(new PromotionService().coupons()[0].used).toBe(1);
    expect(page.db.status(page.coupons[0])).toBe('spent');
  });

  it('enforces plan, cap, first purchase, status, dates and per-account limits', () => {
    const db = TestBed.inject(PromotionService);
    const amount = (code: string, id = 'the-thao', first = true) => db.quote(id, 960000, code, 'a@example.com', !first);
    expect(amount('CHAO20')).toBe(50000);
    expect(amount('CHAO20', 'tron-goi')).toBe(0);
    expect(amount('CHAO20', 'the-thao', false)).toBe(0);
    expect(amount('BONGDA20')).toBe(0);
    expect(amount('PHIM10', 'giai-tri')).toBe(0);
    const gift = { ...db.coupons()[1], recipient: '', limit: 5 };
    db.saveCoupon(gift);
    expect(db.redeem('the-thao', 100000, gift.code, 'a@example.com', false)).toBeTrue();
    expect(amount(gift.code)).toBe(0);
    expect(amount('CHAO20')).toBe(0);
    const automatic = db.campaign('holiday');
    db.saveCampaign({ ...automatic, start: day(), end: day() });
    expect(amount('', 'tron-goi')).toBe(144000);
  });

  it('adds a campaign and rejects reversed dates', () => {
    const fixture = TestBed.createComponent(PromotionsComponent);
    const page = fixture.componentInstance;
    page.createCampaign();
    fixture.detectChanges();
    const editor: PromotionEditorComponent = fixture.debugElement.query(By.directive(PromotionEditorComponent)).componentInstance;
    Object.assign(editor.campaign!, { name: 'New offer', end: day(-1) });
    editor.submit();
    expect(page.campaigns.length).toBe(4);
    editor.campaign!.end = day();
    editor.submit();
    expect(page.campaigns[0].name).toBe('New offer');
  });
});
