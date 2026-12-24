import { Injectable, computed, signal } from '@angular/core';
import type { Key } from '../../i18n/types';

export interface SyncSource {
  id: number;
  name: string;
  type: 'youtube' | 'api';
  address: string;
  category: string;
  automatic: boolean;
  last?: number;
}

interface Entry {
  id: number;
  name: string;
  time: number;
  message: Key;
  warning?: boolean;
}

interface SyncState {
  enabled: boolean;
  minutes: number;
  last: number;
  next: number;
  sources: SyncSource[];
  logs: Entry[];
}

const key = 'demo-sync';
const minute = 60_000;

function load(): SyncState {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(saved?.sources) && Array.isArray(saved.logs) && saved.minutes > 0) return saved;
  } catch { /* Use demo data. */ }

  const last = Math.floor(Date.now() / (30 * minute)) * 30 * minute;
  return {
    enabled: true, minutes: 30, last, next: last + 30 * minute,
    sources: [
      { id: 1, name: 'Formula 1', type: 'youtube', address: '@Formula1', category: 'admin.racing', automatic: true, last },
      { id: 2, name: 'UFC', type: 'youtube', address: '@ufc', category: 'admin.martial', automatic: true, last },
      { id: 3, name: 'admin.eplSchedule', type: 'api', address: '', category: 'admin.football', automatic: false },
    ],
    logs: [
      { id: 1, name: 'Formula 1', time: last, message: 'admin.newVideos' },
      { id: 2, name: 'UFC', time: last, message: 'admin.noNewVideos' },
      { id: 3, name: 'admin.eplSchedule', time: last - 30 * minute, message: 'admin.setupNeeded', warning: true },
    ],
  };
}

// Local simulation only. No external requests or changes to the library.
@Injectable()
export class SyncService {
  private data = signal(load());
  state = this.data.asReadonly();
  failed = signal(false);
  hasConnected = computed(() => this.state().sources.some(s => s.address));

  private save(changes: Partial<SyncState>) {
    const next = { ...this.state(), ...changes };
    try {
      localStorage.setItem(key, JSON.stringify(next));
      this.data.set(next);
      this.failed.set(false);
      return true;
    } catch {
      this.failed.set(true);
      return false;
    }
  }

  schedule(enabled: boolean, minutes: number) {
    this.save({ enabled, minutes, next: Date.now() + minutes * minute });
  }

  upsert(source: SyncSource) {
    const sources = [...this.state().sources];
    const index = sources.findIndex(s => s.id === source.id);
    if (index < 0) {
      sources.push({ ...source, id: Date.now() });
    } else {
      const old = sources[index];
      sources[index] = { ...source, last: old.address === source.address && old.type === source.type ? old.last : undefined };
    }
    return this.save({ sources });
  }

  remove(id: number) {
    this.save({ sources: this.state().sources.filter(s => s.id !== id) });
  }

  tick() {
    if (this.state().enabled && Date.now() >= this.state().next) this.run('auto');
  }

  run(target: number | 'all' | 'auto') {
    const state = this.state();
    const now = Date.now();
    const entries: Entry[] = [];
    const sources = state.sources.map(s => {
      if (!s.address || (target === 'auto' ? !s.automatic : target !== 'all' && target !== s.id)) return s;
      entries.push({ id: s.id, name: s.name, time: now, message: 'admin.syncTest' });
      return { ...s, last: now };
    });
    this.save({
      sources, logs: [...entries, ...state.logs].slice(0, 50),
      last: entries.length ? now : state.last,
      next: target === 'auto' ? now + state.minutes * minute : state.next,
    });
  }
}
