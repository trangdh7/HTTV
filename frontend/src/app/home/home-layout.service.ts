import { online, rows, api, upload, commit } from '../remote';
import { computed, Injectable, inject, signal } from '@angular/core';
import { CategoryService } from '../admin/categories/category.service';
import { ChannelService } from '../admin/channels/channel.service';
import { ContentService } from '../admin/content.service';
import { PlayerService } from '../player/player.service';
import { Tile } from './tile';

export interface Banner {
  title: string;
  image?: string;
  video?: number;
  visible: boolean;
}

export interface Section {
  title: string;
  source: 'categories' | 'live' | 'category' | 'channels' | 'history';
  category?: string;
  limit: number;
  visible: boolean;
}

export interface Layout {
  banners: Banner[];
  rows: Section[];
  seconds: number;
  reverse: boolean;
}

const key = 'demo-home-layout';
function load(): Layout {
  if (online) return rows<Layout>('home')[0];
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(data?.rows) && Array.isArray(data?.banners)) return data;
  } catch { /* Use defaults if browser storage is unavailable. */ }
  return {
    seconds: 6, reverse: false,
    banners: [
      { title: 'LIV Golf Michigan', image: '/michigan.png', visible: true },
      { title: 'content.phoHanoi', image: '/pho-hanoi.png', visible: true },
    ],
    rows: [
      { title: 'admin.sections', source: 'categories', limit: 5, visible: true },
      { title: 'admin.liveNow', source: 'live', limit: 5, visible: true },
      { title: 'content.epl', source: 'category', category: 'admin.football', limit: 5, visible: true },
      { title: 'admin.channels', source: 'channels', limit: 5, visible: true },
      { title: 'admin.resume', source: 'history', limit: 5, visible: true },
    ],
  };
}

@Injectable({ providedIn: 'root' })
export class HomeLayoutService {
  private channels = inject(ChannelService);
  private player = inject(PlayerService);
  catalog = inject(CategoryService);
  content = inject(ContentService);
  saved = signal(load());

  save(layout: Layout) {
    if (online) return commit(async()=>{
      const next = structuredClone(layout);
      for (const banner of next.banners) {
        if (banner.image) banner.image = String(await upload(banner.image));
      }
      await api('admin/home','PUT',next);
      this.saved.set(next);
    });
    try {
      localStorage.setItem(key, JSON.stringify(layout));
      this.saved.set(structuredClone(layout));
      return true;
    } catch {
      return false;
    }
  }

  banner(b: Banner): Tile {
    const video = this.content.items().find(v => b.video ? v.id === b.video : v.title === b.title);
    return { title: b.title, image: b.image || video?.image, color: video?.color ?? '#23345b', url: video?.url };
  }

  readonly homeVideos = computed(() => {
    const categories = new Set(this.catalog.videos());
    return this.content.items().filter(v => (v.status === 'live' || v.status === 'published')
      && v.showOnHome !== false && categories.has(v.category));
  });

  tiles(row: Section): Tile[] {
    const videos = this.homeVideos();
    let items: Tile[];
    switch (row.source) {
      case 'categories':
        items = this.catalog.items().filter(c => c.visible).map(c => ({
          title: this.catalog.label(c.id), color: this.catalog.badge(c.id).color,
        }));
        break;
      case 'live':
        items = videos.filter(v => v.status === 'live');
        break;
      case 'channels':
        items = this.channels.items().filter(c => c.visible).map(c => ({
          title: c.name, image: c.logo, color: c.color, channelId: c.id,
        }));
        break;
      case 'history':
        items = this.player.history();
        break;
      case 'category':
        items = videos.filter(v => v.category === row.category);
        if (row.category === 'admin.football') {
          items = [...items, ...matches.filter(m => !items.some(v => v.title === m.title))];
        }
    }
    return items.slice(0, row.limit);
  }
}

const matches: Tile[] = [
  { title: 'West Ham – Chelsea', sub: '02:00 · content.sat', color: '#7a0c14' },
  { title: 'Man City – Tottenham', sub: '18:30 · content.sat', color: '#1d4e7a' },
  { title: 'Bournemouth – Wolves', sub: '21:00 · content.sat', color: '#8d1b1b' },
  { title: 'Brentford – Aston Villa', sub: '21:00 · content.sat', color: '#8a1020' },
  { title: 'Arsenal – Leeds United', sub: '23:30 · content.sat', color: '#2b2b2b' },
];
