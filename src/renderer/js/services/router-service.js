const seedDevices = [
  ['Jerry-Laptop', '192.168.0.12', 'A4:5E:60:2B:11:9C', 'WiFi 5GHz'],
  ['Living-Room-TV', '192.168.0.18', 'B8:27:EB:42:90:AA', 'WiFi 2.4GHz'],
  ['Pixel-Phone', '192.168.0.24', 'F0:99:BF:31:2C:18', 'WiFi 5GHz'],
  ['Work-Tablet', '192.168.0.33', '10:6F:3F:8D:7A:01', 'WiFi 5GHz'],
  ['Camera-Entry', '192.168.0.44', '6C:5A:B0:98:20:AF', 'WiFi 2.4GHz']
];

function randomBetween(min, max, decimals = 0) {
  const value = min + Math.random() * (max - min);
  return Number(value.toFixed(decimals));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function nowMinusMinutes(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

export class RouterService {
  constructor(storage) {
    this.storage = storage;
    this.devices = seedDevices.map(([hostname, ipAddress, macAddress, connectionType], index) => ({
      id: macAddress.replaceAll(':', ''),
      hostname,
      alias: hostname,
      ipAddress,
      macAddress,
      connectionType,
      connectedAt: nowMinusMinutes(randomBetween(15, 860)),
      blocked: false,
      paused: false,
      speedLimitMbps: index === 1 ? 15 : null,
      dailyLimitGb: index === 2 ? 3 : null,
      usageTodayGb: randomBetween(0.2, 6.5, 2),
      downloadMbps: randomBetween(0.2, 18, 1),
      uploadMbps: randomBetween(0.1, 6, 1)
    }));
    this.state = {
      online: true,
      wanIp: '102.89.44.18',
      signal: 72,
      signalDbm: -91,
      rsrp: -87,
      rsrq: -9,
      sinr: 18,
      band: 'LTE B3',
      downloadMbps: 24.8,
      uploadMbps: 7.2,
      pingMs: 54,
      jitterMs: 9,
      packetLossPercent: 0.4,
      uptimeSeconds: 382934
    };
    this.dataPlan = {
      totalGb: 120,
      usedGb: 61.4,
      averageDailyUsageGb: 3.2
    };
  }

  async getSnapshot(settings) {
    const realSnapshot = await this.tryRealRouter(settings);
    if (realSnapshot) return realSnapshot;
    return this.getMockSnapshot(settings);
  }

  async tryRealRouter(settings) {
    if (!settings.routerUrl || settings.routerUrl.includes('192.168.0.1')) {
      return null;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1200);
      const response = await fetch(`${settings.routerUrl.replace(/\/$/, '')}/api/status`, {
        signal: controller.signal,
        credentials: 'include'
      });
      clearTimeout(timeout);
      if (!response.ok) return null;
      const data = await response.json();
      return this.normalizeRouterPayload(data);
    } catch (error) {
      return null;
    }
  }

  normalizeRouterPayload(data) {
    return {
      ...this.getMockSnapshot(),
      router: {
        online: Boolean(data.online),
        wanIp: data.wanIp || data.ip || '--',
        signal: Number(data.signal || data.signalPercent || 0),
        signalDbm: Number(data.signalDbm || data.rssi || -110),
        rsrp: data.rsrp || '--',
        rsrq: data.rsrq || '--',
        sinr: data.sinr || '--',
        band: data.band || '--',
        downloadMbps: Number(data.downloadMbps || 0),
        uploadMbps: Number(data.uploadMbps || 0),
        pingMs: Number(data.pingMs || data.latencyMs || 0),
        jitterMs: Number(data.jitterMs || 0),
        packetLossPercent: Number(data.packetLossPercent || 0),
        uptimeSeconds: Number(data.uptimeSeconds || 0)
      },
      devices: Array.isArray(data.devices) ? data.devices : this.devices,
      dataPlan: data.dataPlan || this.buildDataPlan()
    };
  }

  getMockSnapshot(settings = {}) {
    this.state.signal = clamp(this.state.signal + randomBetween(-4, 4), 12, 99);
    this.state.signalDbm = clamp(-118 + Math.round(this.state.signal / 2.05), -120, -68);
    this.state.rsrp = clamp(-115 + Math.round(this.state.signal / 2.2), -120, -70);
    this.state.rsrq = randomBetween(-14, -5);
    this.state.sinr = randomBetween(3, 29);
    this.state.band = ['LTE B3', 'LTE B7', 'LTE B20', 'LTE B28'][Math.floor(Math.random() * 4)];
    this.state.online = Math.random() > 0.035;
    this.state.downloadMbps = this.state.online ? randomBetween(6, 68, 1) : 0;
    this.state.uploadMbps = this.state.online ? randomBetween(1, 19, 1) : 0;
    this.state.pingMs = this.state.online ? randomBetween(28, this.state.rsrq < -12 ? 190 : 95) : 0;
    this.state.jitterMs = this.state.online ? randomBetween(2, this.state.sinr < 8 ? 72 : 22) : 0;
    this.state.packetLossPercent = this.state.online ? randomBetween(0, this.state.sinr < 8 ? 6.5 : 1.4, 1) : 100;
    this.state.uptimeSeconds += 3;

    this.devices = this.devices.map((device) => {
      if (device.blocked || device.paused) {
        return { ...device, downloadMbps: 0, uploadMbps: 0 };
      }

      const downloadMbps = randomBetween(0.1, device.speedLimitMbps || 24, 1);
      const uploadMbps = randomBetween(0.1, Math.min(8, device.speedLimitMbps || 8), 1);
      return {
        ...device,
        downloadMbps,
        uploadMbps,
        usageTodayGb: Number((device.usageTodayGb + (downloadMbps + uploadMbps) / 9600).toFixed(2))
      };
    });

    this.dataPlan.totalGb = Number(settings.dataPlanGb || this.dataPlan.totalGb);
    const increment = this.devices.reduce((sum, device) => sum + device.downloadMbps + device.uploadMbps, 0) / 9600;
    this.dataPlan.usedGb = Number(clamp(this.dataPlan.usedGb + increment, 0, this.dataPlan.totalGb).toFixed(2));

    return {
      router: { ...this.state },
      devices: [...this.devices],
      dataPlan: this.buildDataPlan(),
      analytics: this.buildAnalytics()
    };
  }

  buildDataPlan() {
    const remainingGb = Number(Math.max(0, this.dataPlan.totalGb - this.dataPlan.usedGb).toFixed(2));
    return {
      totalGb: this.dataPlan.totalGb,
      usedGb: this.dataPlan.usedGb,
      remainingGb,
      remainingMb: Math.round(remainingGb * 1024),
      averageDailyUsageGb: this.dataPlan.averageDailyUsageGb,
      usedPercent: Math.round((this.dataPlan.usedGb / this.dataPlan.totalGb) * 100),
      remainingPercent: Math.round((remainingGb / this.dataPlan.totalGb) * 100)
    };
  }

  buildAnalytics() {
    const daily = Array.from({ length: 24 }, (_, hour) => ({
      label: `${String(hour).padStart(2, '0')}:00`,
      value: randomBetween(0.1, 4.8, 2)
    }));

    const weekly = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => ({
      label,
      value: randomBetween(8, 46, 1)
    }));

    const monthly = Array.from({ length: 30 }, (_, index) => ({
      label: `${index + 1}`,
      value: randomBetween(4, 36, 1)
    }));

    return { daily, weekly, monthly };
  }

  async manageDevice(deviceId, action, payload = {}) {
    this.devices = this.devices.map((device) => {
      if (device.id !== deviceId) return device;

      if (action === 'block') return { ...device, blocked: true, paused: false };
      if (action === 'unblock') return { ...device, blocked: false };
      if (action === 'pause') return { ...device, paused: true };
      if (action === 'resume') return { ...device, paused: false };
      if (action === 'rename') return { ...device, alias: payload.alias || device.alias };
      if (action === 'speedLimit') return { ...device, speedLimitMbps: payload.speedLimitMbps || null };
      if (action === 'dataLimit') return { ...device, dailyLimitGb: payload.dailyLimitGb || null };

      return device;
    });

    return this.devices.find((device) => device.id === deviceId);
  }

  async reboot() {
    this.state.online = false;
    setTimeout(() => {
      this.state.online = true;
      this.state.uptimeSeconds = 0;
    }, 7000);
    return true;
  }

  async runSpeedTest() {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const result = {
      downloadMbps: randomBetween(18, 92, 1),
      uploadMbps: randomBetween(5, 24, 1),
      pingMs: randomBetween(18, 110),
      jitterMs: randomBetween(2, 24),
      packetLossPercent: randomBetween(0, 1.8, 1)
    };
    this.state.downloadMbps = result.downloadMbps;
    this.state.uploadMbps = result.uploadMbps;
    this.state.pingMs = result.pingMs;
    this.state.jitterMs = result.jitterMs;
    this.state.packetLossPercent = result.packetLossPercent;
    return result;
  }

  async runPingTest() {
    const result = {
      pingMs: this.state.online ? randomBetween(24, this.state.rsrq < -12 ? 210 : 105) : 0,
      jitterMs: this.state.online ? randomBetween(2, this.state.sinr < 8 ? 80 : 26) : 0,
      packetLossPercent: this.state.online ? randomBetween(0, this.state.sinr < 8 ? 7.5 : 1.6, 1) : 100
    };
    this.state = { ...this.state, ...result };
    return result;
  }
}
