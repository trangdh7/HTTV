import { Injectable, inject } from '@angular/core';
import { AccountService } from '../account/account.service';
import { ChannelService } from '../admin/channels/channel.service';
import { ContentService } from '../admin/content.service';
import type { Program } from '../player/player.service';
import { Access, PlanService } from './plans';

/** Nhóm nội dung mặc định theo danh mục; danh mục không có ở đây thì xem miễn phí. */
export const CATEGORIES: Record<string, Access> = {
  'admin.sports': 'sports', 'admin.football': 'sports', 'admin.racing': 'sports',
  'admin.martial': 'sports', 'admin.golf': 'sports',
  'admin.movies': 'movies', 'content.movies': 'movies', 'content.series': 'movies', 'content.documentary': 'movies',
  'admin.kids': 'kids', 'content.kids': 'kids',
};

// Dữ liệu mẫu chưa gắn danh mục thì đoán theo tên kênh. Thứ tự quan trọng.
const NAMES: [RegExp, Access][] = [
  [/HBO/i, 'hbo'],
  [/K\+ ?KIDS/i, 'kids'],
  [/K\+ ?(CINE|ACTION)/i, 'movies'],
  [/K\+ ?(SPORT|LIVE)|content\.epl/i, 'sports'],
];

/**
 * Kiểm tra quyền xem theo gói. Chỉ chặn ở giao diện (bản demo);
 * khi có backend thì máy chủ phải kiểm tra lại trước khi trả link phát.
 */
@Injectable({ providedIn: 'root' })
export class AccessService {
  private account = inject(AccountService);
  private plans = inject(PlanService);
  private channels = inject(ChannelService);
  private content = inject(ContentService);

  /** Nhóm nội dung còn thiếu để xem chương trình; undefined là được xem. */
  missing(program: Program): Access | undefined {
    const need = this.groupOf(program);
    if (!need) return undefined;
    const sub = this.account.loggedIn() ? this.account.subscription() : null;
    const active = sub && new Date(sub.expires) > new Date();
    const plan = active ? this.plans.items().find(p => p.id === sub.planId) : undefined;
    return plan?.access.includes(need) ? undefined : need;
  }

  private groupOf({ title, meta }: Program): Access | undefined {
    const video = this.content.items().find(v => v.title === title);
    // Quản trị viên đã chọn quyền xem cho video thì theo lựa chọn đó.
    if (video?.access) return video.access === 'free' ? undefined : video.access;
    const category = video?.category
      ?? this.channels.items().find(c => c.name === title)?.category;
    if (category && CATEGORIES[category]) return CATEGORIES[category];
    return NAMES.find(([pattern]) => pattern.test(`${meta} ${title}`))?.[1];
  }
}
