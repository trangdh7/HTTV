import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../i18n/i18n.service';
import { ACCESS, Access, COVERS, DURATIONS, Plan, PlanService } from '../../packages/plans';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-admin-plans',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './admin-plans.component.html',
  styleUrl: './admin-plans.component.scss',
  host: {
    '(document:click)': 'menu = null',
    '(document:keydown.escape)': 'menu = null',
  },
})
export class AdminPlansComponent {
  i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  service = inject(PlanService);
  covers = COVERS;
  options = Object.keys(COVERS) as Plan['cover'][];
  durations = DURATIONS;
  access = ACCESS;
  groups = Object.keys(ACCESS) as Access[];
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  menu: string | null = null;
  original?: Plan;
  draft!: Plan;
  benefits = '';
  error = '';
  failed = false;

  open(plan?: Plan, copy = false) {
    this.menu = null;
    this.original = copy ? undefined : plan;
    this.error = '';
    this.draft = plan ? structuredClone(plan) : {
      id: '', name: '', cover: 'sport', visible: true, features: [], access: [],
      prices: { 1: 0, 3: 0, 12: 0 },
    };
    if (plan) this.draft.name = this.tr(plan.name);
    if (copy) {
      this.draft.id = '';
      this.draft.name += ' (2)';
      this.draft.visible = false;
    }
    this.benefits = this.draft.features.map(this.tr).join('\n');
    this.dialog().nativeElement.showModal();
  }

  async toggle(plan: Plan) {
    this.failed = !await this.service.save({ ...plan, visible: !plan.visible });
  }

  setAccess(group: Access, on: boolean) {
    this.draft.access = this.groups.filter(g => g === group ? on : this.draft.access.includes(g));
  }

  async save() {
    const name = this.draft.name.trim();
    const features = this.benefits.split('\n').map(f => f.trim()).filter(Boolean);
    if (!name || !features.length || !this.draft.access.length) {
      this.error = this.t('plan.invalid');
      return;
    }
    const prev = this.original;
    const plan = {
      ...this.draft, id: this.draft.id || crypto.randomUUID(),
      name: prev && this.tr(prev.name) === name ? prev.name : name,
      features: features.map(f => this.draft.features.find(key => this.tr(key) === f) ?? f),
    };
    const saved = this.service.save(plan);
    if (!(typeof saved === 'boolean' ? saved : await saved)) {
      this.error = this.t('admin.saveFailed');
      return;
    }
    this.failed = false;
    this.dialog().nativeElement.close();
  }
}
