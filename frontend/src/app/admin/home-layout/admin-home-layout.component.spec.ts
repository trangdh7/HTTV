import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { HomeComponent } from '../../home/home.component';
import { AdminHomeLayoutComponent } from './admin-home-layout.component';
import { LayoutEditorComponent } from './layout-editor.component';

describe('Home layout', () => {
  const key = 'demo-home-layout';
  beforeEach(() => {
    localStorage.removeItem(key);
    TestBed.configureTestingModule({ imports: [AdminHomeLayoutComponent], providers: [provideRouter([])] });
  });
  afterEach(() => localStorage.removeItem(key));

  it('keeps banner edit labels on one line and clear of the menu', () => {
    const fixture = TestBed.createComponent(AdminHomeLayoutComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    for (const width of [1608, 1128, 608, 280]) {
      root.style.width = width + 'px';
      for (const footer of root.querySelectorAll('aside footer')) {
        const edit = footer.querySelector('button')!;
        const menu = footer.querySelector('app-layout-actions')!;
        const range = document.createRange();
        range.selectNodeContents(edit.lastChild!);
        expect(range.getClientRects().length).toBe(1);
        expect(edit.getBoundingClientRect().right).toBeLessThan(menu.getBoundingClientRect().left);
        expect(footer.scrollWidth).toBeLessThanOrEqual(footer.clientWidth);
      }
    }
  });

  it('renders the banner pair and five rows, previews without publishing, then saves a snapshot', async () => {
    const fixture = TestBed.createComponent(AdminHomeLayoutComponent);
    const page = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    root.style.width = '1128px';
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelectorAll('article').length).toBe(2);
    expect(root.querySelectorAll('.row').length).toBe(5);
    expect(root.querySelectorAll('.poster')[0].getBoundingClientRect().width).toBeGreaterThan(250);
    root.querySelector<HTMLInputElement>('article input')!.click();
    root.querySelector<HTMLButtonElement>('header button')!.click();
    fixture.detectChanges();
    const preview: HomeComponent = fixture.debugElement.query(By.directive(HomeComponent)).componentInstance;
    expect(preview.banners().length).toBe(1);
    expect(page.service.saved().banners[0].visible).toBeTrue();
    root.querySelector<HTMLDialogElement>('dialog[open]')!.close();
    page.move(page.draft.rows, 1, 0);
    page.save();
    page.draft.banners[0].visible = true;
    const home = TestBed.createComponent(HomeComponent).componentInstance;
    expect(home.banners().length).toBe(1);
    expect(home.rows()[0].row.source).toBe('live');
    expect(JSON.parse(localStorage.getItem(key)!).rows[0].source).toBe('live');
  });

  it('edits a row without changing the original until applied', () => {
    const fixture = TestBed.createComponent(AdminHomeLayoutComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    const editor: LayoutEditorComponent = fixture.debugElement.query(By.directive(LayoutEditorComponent)).componentInstance;
    editor.open('row', 0, page.draft.rows[0]);
    editor.title = 'Test row';
    editor.row!.limit = 2;
    expect(page.draft.rows[0].limit).toBe(5);
    editor.submit();
    expect(page.draft.rows[0].title).toBe('Test row');
    expect(page.service.tiles(page.draft.rows[0]).length).toBe(2);
  });
});
