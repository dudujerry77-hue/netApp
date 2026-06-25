import { DEFAULT_SETTINGS } from '../config.js';

const memoryStore = new Map();

export class StorageService {
  constructor(api = window.smartMonitor) {
    this.api = api;
  }

  async getSettings() {
    const settings = await this.get('settings', DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS, ...settings };
  }

  async saveSettings(settings) {
    return this.set('settings', { ...DEFAULT_SETTINGS, ...settings });
  }

  async get(key, fallback = null) {
    try {
      if (this.api?.store) {
        const value = await this.api.store.get(key);
        return value ?? fallback;
      }
    } catch (error) {
      console.warn('Unable to read Electron store, using browser storage.', error);
    }

    if (memoryStore.has(key)) return memoryStore.get(key);

    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }

  async set(key, value) {
    try {
      if (this.api?.store) {
        return this.api.store.set(key, value);
      }
    } catch (error) {
      console.warn('Unable to write Electron store, using browser storage.', error);
    }

    memoryStore.set(key, value);
    localStorage.setItem(key, JSON.stringify(value));
    return value;
  }
}
