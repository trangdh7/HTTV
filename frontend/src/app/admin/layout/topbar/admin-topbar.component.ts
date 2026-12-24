import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../../i18n/i18n.service';
import { LanguageSwitcherComponent } from '../../../layout/language-switcher.component';
import { IconComponent } from '../../../shared/icon.component';
import { QuickAddModalComponent } from '../../quick-add/modal/quick-add-modal.component';

@Component({
  selector: 'app-admin-topbar',
  imports: [RouterLink, IconComponent, LanguageSwitcherComponent, QuickAddModalComponent],
  templateUrl: './admin-topbar.component.html',
  styleUrl: './admin-topbar.component.scss',
})
export class AdminTopbarComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  adding = signal(false);
}
