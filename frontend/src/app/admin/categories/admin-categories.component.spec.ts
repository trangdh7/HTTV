import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AdminLayoutComponent } from '../layout/admin-layout.component';
import { AdminCategoriesComponent } from './admin-categories.component';

describe('Admin categories', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminCategoriesComponent],
      providers: [provideRouter([{
        path: 'admin', component: AdminLayoutComponent,
        children: [{ path: 'categories', component: AdminCategoriesComponent }],
      }])],
    });
    localStorage.removeItem('demo-categories');
  });

  afterEach(() => localStorage.removeItem('demo-categories'));

  it('keeps all seven switches at 36 by 20 inside the admin layout', async () => {
    const harness = await RouterTestingHarness.create('/admin/categories');
    const switches = harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('tbody [role="switch"]');
    expect(switches.length).toBe(7);
    for (const checked of [true, false]) {
      for (const toggle of switches) {
        expect(toggle.getAttribute('aria-checked')).toBe(String(checked));
        expect([toggle.offsetWidth, toggle.offsetHeight]).toEqual([36, 20]);
        expect(getComputedStyle(toggle).padding).toBe('3px');
        expect(getComputedStyle(toggle, '::after').width).toBe('14px');
        toggle.click();
      }
      harness.detectChanges();
    }
  });

  it('renders seven rows and resets pagination when searching', async () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('tbody tr').length).toBe(7);
    fixture.componentInstance.chosen.set(2);
    fixture.detectChanges();
    const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'Golf';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.page()).toBe(1);
    expect(root.querySelectorAll('tbody tr').length).toBe(1);
    expect(root.querySelector('tbody')!.textContent).toContain('Golf');
  });

  it('creates, reorders and hides a category in both pickers', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    const dialog = fixture.nativeElement.querySelector('dialog');
    page.open(dialog);
    page.name = 'Test';
    page.selected = 'both';
    page.submit(dialog);
    expect(page.page()).toBe(2);
    page.move(page.rows().length - 1, 0);
    const first = page.rows()[0];
    expect(first.label).toBe('Test');
    expect(page.catalog.videos()).toContain(first.item.id);
    expect(page.catalog.channelOptions()).toContain(first.item.id);
    page.toggle(first.item);
    expect(page.catalog.videos()).not.toContain(first.item.id);
    expect(page.catalog.channelOptions()).not.toContain(first.item.id);
    expect(JSON.parse(localStorage.getItem('demo-categories')!)[0].visible).toBeFalse();
  });
});
