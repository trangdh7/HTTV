import { Component, computed, inject, input } from '@angular/core';
import { BannerRowComponent } from './banner-row.component';
import { CategoryRowComponent } from './category-row.component';
import { MatchRowComponent } from './match-row.component';
import { HomeLayoutService, Layout } from './home-layout.service';


@Component({
  selector: 'app-home',
  imports: [BannerRowComponent, CategoryRowComponent, MatchRowComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent {
  private service = inject(HomeLayoutService);
  draft = input<Layout>();
  layout = computed(() => this.draft() ?? this.service.saved());
  banners = computed(() => {
    const layout = this.layout();
    const banners = layout.banners.filter(b => b.visible).map(b => this.service.banner(b));
    return layout.reverse ? banners.reverse() : banners;
  });
  rows = computed(() => this.layout().rows.filter(r => r.visible)
    .map(row => ({ row, items: this.service.tiles(row) })).filter(r => r.items.length));
  recent = computed(() => {
    const displayed = new Set(this.rows().flatMap(r => r.items));
    return this.service.homeVideos().filter(video => video.showOnHome && !displayed.has(video));
  });
}
