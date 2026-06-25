import { StorageService } from './services/storage-service.js';
import { RouterService } from './services/router-service.js';
import { NotificationService } from './services/notification-service.js';
import { calculateNetworkHealth } from './services/network-intelligence.js';
import { ChartController } from './ui/charts.js';
import { DashboardView } from './ui/dashboard.js';

class SmartMonitorApp {
  constructor() {
    this.storage = new StorageService();
    this.router = new RouterService(this.storage);
    this.notifications = new NotificationService();
    this.charts = new ChartController();
    this.view = new DashboardView(this.notifications);
    this.settings = null;
    this.snapshot = null;
    this.previousDevices = new Set();
    this.previousOnline = true;
    this.lastPingProbe = 0;
    this.timer = null;
  }

  async start() {
    this.settings = await this.storage.getSettings();
    this.populateSettings();
    this.bindActions();
    await this.refresh();
    this.timer = setInterval(() => this.refresh(), this.settings.refreshInterval || 3000);
  }

  async refresh() {
    try {
      if (Date.now() - this.lastPingProbe > 30000) {
        await this.router.runPingTest();
        this.lastPingProbe = Date.now();
      }

      this.snapshot = await this.router.getSnapshot(this.settings);
      this.snapshot.networkHealth = calculateNetworkHealth(this.snapshot.router);
      this.view.render(this.snapshot, this.settings);
      this.charts.pushLive(this.snapshot);
      this.charts.updateAnalytics(this.snapshot.analytics);
      this.checkAlerts(this.snapshot);
      await window.smartMonitor?.updateTray?.({
        online: this.snapshot.router.online,
        signal: Math.round(this.snapshot.router.signal),
        health: this.snapshot.networkHealth.score,
        dataLeft: `${this.snapshot.dataPlan.remainingGb.toFixed(1)} GB`,
        download: `${this.snapshot.router.downloadMbps.toFixed(1)} Mbps`,
        upload: `${this.snapshot.router.uploadMbps.toFixed(1)} Mbps`
      });
    } catch (error) {
      console.error(error);
      await this.notifications.push({
        id: 'refresh-error',
        type: 'error',
        title: 'Router update failed',
        body: 'Unable to refresh router telemetry. Check the router address and credentials.'
      });
    }
  }

  checkAlerts(snapshot) {
    const deviceIds = new Set(snapshot.devices.map((device) => device.id));

    snapshot.devices.forEach((device) => {
      if (this.previousDevices.size && !this.previousDevices.has(device.id)) {
        this.notifications.push({
          id: `new-device:${device.id}`,
          title: 'New device connected',
          body: `${device.alias || device.hostname} joined at ${device.ipAddress}.`
        });
      }

      if (device.dailyLimitGb && device.usageTodayGb > device.dailyLimitGb) {
        this.notifications.push({
          id: `limit:${device.id}`,
          title: 'Data limit exceeded',
          body: `${device.alias} used ${device.usageTodayGb.toFixed(2)} GB today.`
        });
      }
    });

    if (this.previousOnline && !snapshot.router.online) {
      this.notifications.push({
        id: `internet-down:${Date.now()}`,
        dedupe: false,
        title: 'Internet disconnected',
        body: 'The DWR-M922 reports no active internet connection.'
      }, { dedupe: false });
    }

    if (snapshot.router.signal < Number(this.settings.signalAlertLimit)) {
      this.notifications.push({
        id: `weak-signal:${Math.floor(Date.now() / 60000)}`,
        title: 'Weak LTE signal',
        body: `Signal is ${Math.round(snapshot.router.signal)}%, below your ${this.settings.signalAlertLimit}% limit.`
      });
    }

    if (snapshot.networkHealth.score < Number(this.settings.poorHealthThreshold || 45)) {
      this.notifications.push({
        id: `poor-health:${Math.floor(Date.now() / 60000)}`,
        title: 'Poor network health',
        body: `Health is ${snapshot.networkHealth.score}%. ${snapshot.networkHealth.diagnostics[0]?.reason || 'Network quality is degraded'}.`
      });
    }

    if (snapshot.dataPlan.remainingGb < Number(this.settings.lowDataThresholdGb || 10)) {
      this.notifications.push({
        id: `low-data:${Math.floor(Date.now() / 3600000)}`,
        title: 'Low data balance',
        body: `${snapshot.dataPlan.remainingGb.toFixed(2)} GB remains from your ${snapshot.dataPlan.totalGb} GB plan.`
      });
    }

    this.previousDevices = deviceIds;
    this.previousOnline = snapshot.router.online;
  }

  populateSettings() {
    Object.entries(this.settings).forEach(([key, value]) => {
      const input = document.getElementById(key);
      if (!input) return;
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = value ?? '';
    });

    document.getElementById('guestToggle').checked = Boolean(this.settings.guestNetworkEnabled);
    document.getElementById('guestSsid').value = this.settings.guestSsid || '';
    document.getElementById('guestPassword').value = this.settings.guestPassword || '';
  }

  bindActions() {
    document.getElementById('saveSettingsButton').addEventListener('click', () => this.saveSettings());
    document.getElementById('saveGuestButton').addEventListener('click', () => this.saveGuestNetwork());
    document.getElementById('rebootButton').addEventListener('click', () => this.rebootRouter());
    document.getElementById('speedTestButton').addEventListener('click', () => this.runSpeedTest());
    document.getElementById('exportButton').addEventListener('click', () => window.smartMonitor?.printPdf?.());

    document.getElementById('devicesTable').addEventListener('click', async (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;

      const row = button.closest('tr[data-device-id]');
      await this.handleDeviceAction(row.dataset.deviceId, button.dataset.action);
    });
  }

  async saveSettings() {
    const keys = ['routerUrl', 'username', 'password', 'signalAlertLimit', 'poorHealthThreshold', 'dataPlanGb', 'lowDataThresholdGb', 'wifiSsid', 'wifiPassword', 'runInBackground', 'autoStart'];
    const next = { ...this.settings };

    keys.forEach((key) => {
      const input = document.getElementById(key);
      if (!input) return;
      next[key] = input.type === 'checkbox' ? input.checked : input.value;
    });

    next.signalAlertLimit = Number(next.signalAlertLimit || 35);
    next.poorHealthThreshold = Number(next.poorHealthThreshold || 45);
    next.dataPlanGb = Number(next.dataPlanGb || 120);
    next.lowDataThresholdGb = Number(next.lowDataThresholdGb || 10);
    this.settings = await this.storage.saveSettings(next);
    this.view.renderQr(this.settings);
    this.notifications.push({ id: `settings:${Date.now()}`, title: 'Settings saved', body: 'Router and alert preferences were updated.' }, { dedupe: false });
  }

  async saveGuestNetwork() {
    this.settings = await this.storage.saveSettings({
      ...this.settings,
      guestNetworkEnabled: document.getElementById('guestToggle').checked,
      guestSsid: document.getElementById('guestSsid').value,
      guestPassword: document.getElementById('guestPassword').value
    });
    this.notifications.push({ id: `guest:${Date.now()}`, title: 'Guest network saved', body: 'Guest WiFi settings are ready to apply to the router.' }, { dedupe: false });
  }

  async handleDeviceAction(deviceId, action) {
    const device = this.snapshot.devices.find((item) => item.id === deviceId);
    if (!device) return;

    let payload = {};
    if (action === 'rename') {
      const alias = prompt('Rename device', device.alias || device.hostname);
      if (!alias) return;
      payload = { alias };
    }

    if (action === 'speedLimit') {
      const speedLimitMbps = Number(prompt('Speed limit in Mbps. Leave blank for no limit.', device.speedLimitMbps || ''));
      payload = { speedLimitMbps: Number.isFinite(speedLimitMbps) && speedLimitMbps > 0 ? speedLimitMbps : null };
    }

    if (action === 'dataLimit') {
      const dailyLimitGb = Number(prompt('Daily data limit in GB. Leave blank for no limit.', device.dailyLimitGb || ''));
      payload = { dailyLimitGb: Number.isFinite(dailyLimitGb) && dailyLimitGb > 0 ? dailyLimitGb : null };
    }

    const updated = await this.router.manageDevice(deviceId, action, payload);
    await this.refresh();
    this.notifications.push({
      id: `device:${action}:${deviceId}:${Date.now()}`,
      title: 'Device updated',
      body: `${updated.alias || updated.hostname}: ${action} applied.`
    }, { dedupe: false });
  }

  async rebootRouter() {
    if (!confirm('Reboot the router? Internet access will briefly disconnect.')) return;
    await this.router.reboot();
    this.notifications.push({ id: `reboot:${Date.now()}`, title: 'Router reboot started', body: 'The DWR-M922 reboot command was sent.' }, { dedupe: false });
    await this.refresh();
  }

  async runSpeedTest() {
    this.notifications.push({ id: `speed-start:${Date.now()}`, title: 'Speed test running', body: 'Measuring current LTE throughput.' }, { dedupe: false });
    const result = await this.router.runSpeedTest();
    this.notifications.push({
      id: `speed-result:${Date.now()}`,
      title: 'Speed test complete',
      body: `${result.downloadMbps} Mbps down, ${result.uploadMbps} Mbps up, ${result.pingMs} ms ping, ${result.packetLossPercent}% loss.`
    }, { dedupe: false });
    await this.refresh();
  }
}

const app = new SmartMonitorApp();
app.start();
