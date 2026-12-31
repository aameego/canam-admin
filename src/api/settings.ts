import client from './client.ts';
import type { StoreSettings } from '../types/api.ts';

export const settingsApi = {
  get: () => client.get<{ settings: StoreSettings }>('/settings'),
  save: (body: StoreSettings) => client.put<{ settings: StoreSettings }>('/settings', body),
};
