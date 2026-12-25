import { Component, computed, input } from '@angular/core';

const PATHS = {
  gift: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C2 9 5 0 9 4l3 4c10 1 7-8 3-4z',
  copy: 'M9 9h12v12H9zM6 15H3V3h12v3',
  user: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M5 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2',
  shuffle: 'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3M14 9c1-2 2-3 4-3h3m-3-3 3 3-3 3',
  box: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  ticket: 'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM9 15l6-6M9 9h.01M15 15h.01',
  diamond: 'M2 9l4-6h12l4 6-10 12zM2 9h20M12 21L8 9l4-6 4 6z',
  braces: 'M8 3H6v7l-3 2 3 2v7h2M16 3h2v7l3 2-3 2v7h-2',
  refresh: 'M20 9a9 9 0 1 0 1 5M20 3v6h-6',
  warning: 'M11 4a1 1 0 0 1 2 0l9 16H2zM12 10v4M12 17h.01',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  history: 'M3 4v6h6M3 10a9 9 0 1 1 0 5M12 7v5l4 2',
  swap: 'M4 8h16M8 4L4 8l4 4M20 16H4M16 12l4 4-4 4',
  swords: 'M3 3l4 1 12 12-3 3L4 7zM14 20l6-6M18 18l3 3M14 7l3-3 4-1-1 4-3 3M4 14l6 6M3 21l6-6',
  target: 'M12 12V2l8 4-8 4M8 5a9 9 0 1 0 12 6M8 10a5 5 0 1 0 9 2',
  film: 'M3 3h18v18H3zM7 3v18M17 3v18M3 12h18M3 7h4M3 17h4M17 7h4M17 17h4',
  'chevron-left': 'M15 18l-6-6 6-6',
  'chevron-right': 'M9 18l6-6-6-6',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-up': 'M18 15l-6-6-6 6',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8',
  smile: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 14a5 5 0 0 0 8 0M9 9h.01M15 9h.01',
  clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  trash: 'M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6M14 11v6',
  globe: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  plus: 'M12 5v14M5 12h14',
  volume: 'M4 9v6h4l5 4V5L8 9zM17 9a5 5 0 0 1 0 6M20 6a9 9 0 0 1 0 12',
  mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  fullscreen: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  heart: 'M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 14.500 12 20 12 20z',
  share: 'M15 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0M8.600 10.500l6.800-4M8.600 13.500l6.800 4',
  check: 'M5 13l4 4L19 7',
  close: 'M18 6 6 18M6 6l12 12',
  search: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-4-4',
  play: 'M7 5v14l12-7z',
  star: 'M12 3l2.8 5.7 6.2.9-4.500 4.400 1.1 6.200-5.600-2.900-5.600 2.900 1.1-6.200L3 9.600l6.200-.9z',
  'dashboard': 'M4 4h6v8H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 16h6v4H4z',
  'tv': 'M3 5h18v12H3zM8 21h8M10 8l5 3-5 3z',
  'video': 'M4 10h16v10H4zM4 10l-1-4 15-3 1 4zM8 5l3 4M13 4l3 4',
  'calendar': 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  'layers': 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  'layout': 'M4 4h16v16H4zM4 9h16M10 9v11',
  'sync': 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5',
  'settings': 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v3M12 19v3M4.900 4.900L7 7M17 17l2.100 2.100M2 12h3M19 12h3M4.900 19.100L7 17M17 7l2.100-2.100',
  'external': 'M7 17L17 7M9 7h8v8',
  'edit': 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  'live': 'M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  'more': 'M5 12h.01M12 12h.01M19 12h.01',
  'chevrons': 'M8 9l4-4 4 4M8 15l4 4 4-4',
  'file-video': 'M6 3h9l4 4v14H6zM10 11l5 3-5 3z',
  'logout': 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  flag: 'M5 21V4h13l-3 4.5 3 4.500H5',
  sliders: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4M4 12h16',
  camera: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  'check-circle': 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12l3 3 5-6',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
  upload: 'M12 15V4M8 8l4-4 4 4M4 15v5h16v-5',
};

export type IconName = keyof typeof PATHS;

const FILLED: IconName[] = ['play', 'star'];

/** Icon dùng chung. Màu theo chữ xung quanh. */
@Component({
  selector: 'app-icon',
  template: `
    <svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" [attr.fill]="filled() ? 'currentColor' : 'none'"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path [attr.d]="path()" />
    </svg>
  `,
  styles: ':host { display: inline-flex; flex: none; vertical-align: middle; }',
})
export class IconComponent {
  name = input.required<IconName>();
  size = input(16);
  path = computed(() => PATHS[this.name()]);
  filled = computed(() => FILLED.includes(this.name()));
}
