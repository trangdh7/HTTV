import { ScheduleEvent, addDays, nextDay } from './schedule.data';

export const startsAt = (e: ScheduleEvent) => Date.parse(`${e.date}T${e.start}:00+07:00`);

export const endsAt = (e: ScheduleEvent) =>
  Date.parse(`${nextDay(e) ? addDays(e.date, 1) : e.date}T${e.end}:00+07:00`);

// Bản nháp, hoãn, huỷ thì không phát.
const broadcast = (events: ScheduleEvent[], channelId: number) =>
  events.filter(e => e.channelId === channelId && (!e.status || e.status === 'published'));

/** Sự kiện đang phát trên kênh. */
export function onAir(events: ScheduleEvent[], channelId: number, now: number) {
  return broadcast(events, channelId).find(e => startsAt(e) <= now && now < endsAt(e));
}

/** Sự kiện gần nhất chưa phát. */
export function upNext(events: ScheduleEvent[], channelId: number, now: number) {
  return broadcast(events, channelId).filter(e => startsAt(e) > now).sort((a, b) => startsAt(a) - startsAt(b))[0];
}

/** Link phát của sự kiện; undefined là chưa có nội dung. */
export function eventUrl(event: ScheduleEvent, videos: { id: number; url?: string }[]): string | undefined {
  return event.playUrl ?? event.url ?? videos.find(v => v.id === event.videoId)?.url ?? undefined;
}
