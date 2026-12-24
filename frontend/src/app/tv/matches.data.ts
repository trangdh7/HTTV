import { MatchDay } from './schedule.component';

// Dữ liệu mẫu.
export const MATCH_DAYS: MatchDay[] = [
  {
    date: '2025-08-23',
    matches: [
      { time: '02:00', title: 'West Ham – Chelsea', channel: 'K+SPORT1' },
      { time: '18:30', title: 'Man City – Tottenham', channel: 'K+SPORT1' },
      { time: '21:00', title: 'Bournemouth – Wolves', channel: 'K+ACTION' },
      { time: '21:00', title: 'Brentford – Aston Villa', channel: 'K+SPORT1' },
      { time: '21:00', title: 'Burnley – Sunderland', channel: 'K+LIVE' },
      { time: '23:30', title: 'Arsenal – Leeds United', channel: 'K+SPORT1' },
    ],
  },
  {
    date: '2025-08-24',
    matches: [
      { time: '20:00', title: 'Crystal Palace – Nottingham Forest', channel: 'K+SPORT1' },
      { time: '20:00', title: 'Everton – Brighton', channel: 'K+SPORT2' },
      { time: '22:30', title: 'Fulham – Man United', channel: 'K+SPORT1' },
    ],
  },
  {
    date: '2025-08-26',
    matches: [{ time: '02:00', title: 'Newcastle – Liverpool', channel: 'K+SPORT1' }],
  },
];
