import 'i18next';
import type { AppLocaleSchema } from '../locales/en';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: AppLocaleSchema;
    };
  }
}
