import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '../../../i18n/i18n.service';
import { BackLinkComponent } from '../../../shared/back-link.component';
import { QuickAddFormComponent } from '../form/quick-add-form.component';

@Component({
  selector: 'app-quick-add-page',
  imports: [BackLinkComponent, QuickAddFormComponent],
  templateUrl: './quick-add-page.component.html',
  styleUrl: './quick-add-page.component.scss',
})
export class QuickAddPageComponent {
  t = inject(I18nService).t;
  private router = inject(Router);

  back() {
    this.router.navigateByUrl('/admin');
  }
}
