import type { WidenLocale } from '../../i18n/types';
import type { AppLocaleSchema } from '../en';
import { arCommon } from './common';
import { arCharts } from './charts';
import { arViewsA } from './viewsA';
import { arViewsB } from './viewsB';

export const ar = {
  common: arCommon,
  charts: arCharts,
  ...arViewsA,
  ...arViewsB,
} satisfies WidenLocale<AppLocaleSchema>;
