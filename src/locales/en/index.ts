import { enCommon } from './common';
import { enCharts } from './charts';
import { enViewsA } from './viewsA';
import { enViewsB } from './viewsB';

export const en = {
  common: enCommon,
  charts: enCharts,
  ...enViewsA,
  ...enViewsB,
} as const;

export type AppLocaleSchema = typeof en;
