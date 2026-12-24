import { BackLinkComponent } from '../shared/back-link.component';
import { Component } from '@angular/core';
import { Program } from '../player/player.service';
import { ProgramGridComponent } from '../shared/program-grid.component';

@Component({
  selector: 'app-hbo',
  imports: [ProgramGridComponent, BackLinkComponent],
  template: `
    <app-back-link />
    <h1>HBO GO</h1>
    <app-program-grid [programs]="programs" />
  `,
  styles: `
    :host { display: block; padding: 40px var(--gutter) 48px; }
    h1 { margin: 0 0 28px; }
  `,
})
export class HboComponent {
  programs: Program[] = [{ title: 'The Last of Us · content.season2', meta: 'HBO · HBO GO', color: '#1f4d3a' }];
}
