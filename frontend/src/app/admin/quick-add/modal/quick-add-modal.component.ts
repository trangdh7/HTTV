import { Component, ElementRef, afterNextRender, inject, output, viewChild } from '@angular/core';
import { I18nService } from '../../../i18n/i18n.service';
import { IconComponent } from '../../../shared/icon.component';
import { QuickAddFormComponent } from '../form/quick-add-form.component';

@Component({
  selector: 'app-quick-add-modal',
  imports: [IconComponent, QuickAddFormComponent],
  templateUrl: './quick-add-modal.component.html',
  styleUrl: './quick-add-modal.component.scss',
})
export class QuickAddModalComponent {
  t = inject(I18nService).t;
  closed = output<void>();
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  close() {
    this.dialog().nativeElement.close();
    this.closed.emit();
  }
}
