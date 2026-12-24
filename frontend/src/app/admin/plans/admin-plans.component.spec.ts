import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminPlansComponent } from './admin-plans.component';
import { PackagesComponent } from '../../packages/packages.component';
import { PlanService } from '../../packages/plans';

describe('Admin plans', () => {
  beforeEach(() => {
    localStorage.removeItem('demo-plans-v1');
    TestBed.configureTestingModule({ imports: [AdminPlansComponent, PackagesComponent], providers: [provideRouter([])] });
  });
  afterEach(() => localStorage.removeItem('demo-plans-v1'));

  it('renders three covers, edits prices and hides plans from checkout', async () => {
    const fixture = TestBed.createComponent(AdminPlansComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const editor = fixture.componentInstance;
    expect(root.querySelectorAll('article').length).toBe(3);
    expect(root.querySelectorAll('tbody tr').length).toBe(3);
    root.querySelector<HTMLButtonElement>('td button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector('dialog')!.open).toBeTrue();
    const input = root.querySelectorAll<HTMLInputElement>('.fields input')[1];
    input.value = '260000';
    input.dispatchEvent(new Event('input'));
    root.querySelector<HTMLButtonElement>('.primary')!.click();
    fixture.detectChanges();
    expect(editor.service.items()[0].prices[3]).toBe(260000);
    expect(new PlanService().items()[0].prices[3]).toBe(260000);
    const checkout = TestBed.createComponent(PackagesComponent).componentInstance;
    checkout.chooseDuration(3);
    expect(checkout.total()).toBe(260000);
    root.querySelector<HTMLButtonElement>('.switch')!.click();
    fixture.detectChanges();
    expect(TestBed.createComponent(PackagesComponent).componentInstance.plans.length).toBe(2);
    for (const p of editor.service.items().filter(p => p.visible)) editor.toggle(p);
    const empty = TestBed.createComponent(PackagesComponent);
    empty.detectChanges();
    expect(empty.nativeElement.querySelector('.pay')).toBeNull();
  });

  it('creates a new plan and duplicates it as hidden', () => {
    const fixture = TestBed.createComponent(AdminPlansComponent);
    fixture.detectChanges();
    const editor = fixture.componentInstance;
    editor.open();
    editor.draft.name = 'Test';
    editor.benefits = 'One\nTwo';
    editor.setAccess('movies', true);
    editor.save();
    expect(editor.service.items()[3].features).toEqual(['One', 'Two']);
    editor.open(editor.service.items()[3], true);
    editor.save();
    expect(editor.service.items()[4].visible).toBeFalse();
  });
});
