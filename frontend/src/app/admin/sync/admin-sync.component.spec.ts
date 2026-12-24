import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AdminLayoutComponent } from '../layout/admin-layout.component';
import { AdminSyncComponent } from './admin-sync.component';

describe('Admin sync', () => {
  beforeEach(() => {
    localStorage.removeItem('demo-sync');
    TestBed.configureTestingModule({
      imports: [AdminSyncComponent],
      providers: [provideRouter([{
        path: 'admin', component: AdminLayoutComponent,
        children: [{ path: 'sync', component: AdminSyncComponent }],
      }])],
    });
  });
  afterEach(() => localStorage.removeItem('demo-sync'));

  it('renders four pill switches, three sources and the setup link inside the admin layout', async () => {
    const harness = await RouterTestingHarness.create('/admin/sync');
    const root = harness.routeNativeElement!;
    expect(root.querySelectorAll('tbody tr').length).toBe(3);
    expect(root.querySelectorAll('.entry').length).toBe(3);
    expect(root.querySelector<HTMLSelectElement>('.frequency select')!.value).toBe('30');
    const switches = root.querySelectorAll<HTMLButtonElement>('[role=switch]');
    expect(switches.length).toBe(4);
    for (const toggle of switches) {
      expect([toggle.offsetWidth, toggle.offsetHeight]).toEqual([36, 20]);
      expect(getComputedStyle(toggle, '::before').width).toBe('14px');
    }
    root.querySelector<HTMLButtonElement>('.entry button')!.click();
    harness.detectChanges();
    expect(root.querySelector('dialog[open] input[type=url]')).toBeTruthy();
    root.querySelector<HTMLDialogElement>('dialog[open]')!.close();
  });

  it('only runs enabled, configured sources when due and persists settings', () => {
    const fixture = TestBed.createComponent(AdminSyncComponent);
    const { service, state } = fixture.componentInstance;
    service.schedule(true, 15);
    service.upsert({ ...state().sources[1], automatic: false });
    const now = spyOn(Date, 'now').and.returnValue(state().next);
    service.tick();
    expect(state().logs.length).toBe(4);
    expect(state().logs[0].name).toBe('Formula 1');
    service.schedule(false, 30);
    now.and.returnValue(state().next);
    service.tick();
    expect(state().logs.length).toBe(4);
    service.run('all');
    expect(state().logs.length).toBe(6);
    expect(state().sources[2].last).toBeUndefined();
    expect(JSON.parse(localStorage.getItem('demo-sync')!).enabled).toBeFalse();
  });

  it('adds, configures and removes a source without deleting its log', () => {
    const { service, state } = TestBed.createComponent(AdminSyncComponent).componentInstance;
    service.upsert({ ...state().sources[2], address: 'https://example.com/api' });
    service.run(3);
    expect(state().sources[2].last).toBeDefined();
    service.upsert({ ...state().sources[0], id: 0, name: 'Sample', address: '@sample', last: undefined });
    expect(state().sources.length).toBe(4);
    service.remove(3);
    expect(state().sources.length).toBe(3);
    expect(state().logs[0].id).toBe(3);
  });
});
