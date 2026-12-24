import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { SourceEditorComponent } from './source-editor.component';
import { SourceTableComponent } from './source-table.component';
import { SyncService } from './sync.service';

@Component({
  selector: 'app-admin-sync',
  imports: [DatePipe, IconComponent, SourceTableComponent, SourceEditorComponent],
  providers: [SyncService],
  templateUrl: './admin-sync.component.html',
  styleUrl: './admin-sync.component.scss',
})
export class AdminSyncComponent {
  service = inject(SyncService);
  state = this.service.state;
  private i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;

  constructor() {
    this.service.tick();
    const timer = setInterval(() => this.service.tick(), 15000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  source(id: number) {
    return this.state().sources.find(s => s.id === id);
  }
}
