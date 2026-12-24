import promo from './promo.json';
import adminText from './admin.json';
import accountText from './account.json';
import authText from './auth.json';
import carouselText from './carousel.json';
import channelsText from './channels.json';
import contentText from './content.json';
import featureText from './feature.json';
import gridText from './grid.json';
import headerText from './header.json';
import homeText from './home.json';
import navText from './nav.json';
import packagesText from './packages.json';
import planText from './plan.json';
import playerText from './player.json';
import routeText from './route.json';
import scheduleText from './schedule.json';
import searchText from './search.json';
import showsText from './shows.json';
import tvText from './tv.json';
import watchlistText from './watchlist.json';
import type { Messages } from '../types';

// Tên file JSON là phần đầu của khoá: home.json + "schedule" = 'home.schedule'.
export const messages: Messages = {
  account: accountText,
  admin: adminText,
  promo,
  auth: authText,
  carousel: carouselText,
  channels: channelsText,
  content: contentText,
  feature: featureText,
  grid: gridText,
  header: headerText,
  home: homeText,
  nav: navText,
  packages: packagesText,
  plan: planText,
  player: playerText,
  route: routeText,
  schedule: scheduleText,
  search: searchText,
  shows: showsText,
  tv: tvText,
  watchlist: watchlistText,
};
