export class DashboardView {
  constructor(notificationService) {
    this.notifications = notificationService;
    this.pageTitle = document.getElementById('pageTitle');
    this.bindNavigation();
  }

  bindNavigation() {
    document.querySelectorAll('.nav-item').forEach((button) => {
      button.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach((item) => item.classList.remove('active'));
        document.querySelectorAll('.dashboard-section').forEach((section) => section.classList.remove('active'));
        button.classList.add('active');
        document.getElementById(button.dataset.section).classList.add('active');
        this.pageTitle.textContent = button.textContent;
      });
    });
  }

  render(snapshot, settings) {
    this.renderStatus(snapshot);
    this.renderDataPlan(snapshot.dataPlan);
    this.renderDiagnostics(snapshot.networkHealth);
    this.renderDevices(snapshot.devices);
    this.renderActiveDevices(snapshot.devices);
    this.renderNotifications();
    this.renderReport(snapshot);
    this.renderQr(settings);
  }

  renderStatus(snapshot) {
    const { router, networkHealth } = snapshot;
    const status = document.getElementById('internetStatus');

    this.text('internetStatus', router.online ? 'Online' : 'Offline');
    if (status) status.className = router.online ? 'pill online' : 'pill offline';
    this.text('wanAddress', `WAN ${router.wanIp}`);
    this.text('signalPercent', `${Math.round(router.signal)}%`);
    this.text('signalQuality', this.signalLabel(router.signal));
    this.text('networkHealthPercent', `${networkHealth.score}%`);
    this.text('networkHealthGrade', `${networkHealth.grade} - weighted real quality`);
    this.text('downloadSpeed', `${router.downloadMbps.toFixed(1)} Mbps`);
    this.text('uploadSpeed', `${router.uploadMbps.toFixed(1)} Mbps`);
    this.text('pingMetric', `${router.pingMs} ms`);
    this.text('jitterLossMetric', `Jitter ${router.jitterMs} ms / Loss ${router.packetLossPercent}%`);
    this.text('signalDbm', `${router.signalDbm} dBm`);
    this.text('rsrp', `${router.rsrp} dBm`);
    this.text('rsrq', `${router.rsrq} dB`);
    this.text('sinr', `${router.sinr} dB`);
    this.text('band', router.band);
    this.text('packetLoss', `${router.packetLossPercent}%`);
    this.text('healthScore', `${networkHealth.score}%`);
    document.getElementById('healthBar')?.style.setProperty('width', `${networkHealth.score}%`);
  }

  renderDataPlan(dataPlan) {
    const daysRemaining = Math.max(0, Math.floor(dataPlan.remainingGb / Math.max(dataPlan.averageDailyUsageGb, 0.1)));
    this.text('dataRemainingTop', `${dataPlan.remainingGb.toFixed(1)} GB`);
    this.text('dataRemainingMb', `${dataPlan.remainingMb.toLocaleString()} MB left`);
    this.text('dataRemainingRing', dataPlan.remainingGb.toFixed(1));
    this.text('dataTotal', `${dataPlan.totalGb.toFixed(1)} GB`);
    this.text('dataUsed', `${dataPlan.usedGb.toFixed(1)} GB`);
    this.text('dataRemainingDetail', `${dataPlan.remainingGb.toFixed(1)} GB`);
    this.text('daysRemaining', `${daysRemaining} days`);
    document.getElementById('dataRing')?.style.setProperty('--progress', dataPlan.remainingPercent);
  }

  renderDiagnostics(networkHealth) {
    const container = document.getElementById('diagnosticsList');
    if (!container) return;

    const diagnostics = networkHealth.diagnostics.length ? networkHealth.diagnostics : [{
      reason: 'Network looks healthy',
      detail: 'Signal, SINR, speed, latency, and packet loss are within usable ranges.',
      recommendation: 'Keep router placement unchanged.'
    }];

    container.innerHTML = diagnostics.map((item) => `
      <div class="diagnostic-item">
        <strong>${this.escape(item.reason)}</strong>
        <span>${this.escape(item.detail)}</span>
        <p>${this.escape(item.recommendation)}</p>
      </div>
    `).join('');
  }

  renderDevices(devices) {
    this.text('deviceCount', `${devices.length} devices`);
    this.text('overviewDeviceCount', `${devices.length} devices`);
    const table = document.getElementById('devicesTable');
    table.innerHTML = devices.map((device) => `
      <tr data-device-id="${device.id}">
        <td>
          <div class="device-title">
            <strong>${this.escape(device.alias || device.hostname)}</strong>
            <span>${this.escape(device.hostname)} - ${device.connectionType}</span>
            <span>${device.blocked ? 'Blocked' : device.paused ? 'Paused' : 'Active'}</span>
          </div>
        </td>
        <td>${device.ipAddress}</td>
        <td>${device.macAddress}</td>
        <td>${this.duration(device.connectedAt)}</td>
        <td>
          <strong>${device.downloadMbps.toFixed(1)} down</strong>
          <div class="small-muted">${device.uploadMbps.toFixed(1)} up - ${device.usageTodayGb.toFixed(2)} GB today</div>
        </td>
        <td>
          <div class="small-muted">Speed: ${device.speedLimitMbps ? `${device.speedLimitMbps} Mbps` : 'None'}</div>
          <div class="small-muted">Daily: ${device.dailyLimitGb ? `${device.dailyLimitGb} GB` : 'None'}</div>
        </td>
        <td>
          <div class="action-row">
            <button class="small-button" data-action="${device.blocked ? 'unblock' : 'block'}">${device.blocked ? 'Unblock' : 'Block'}</button>
            <button class="small-button" data-action="${device.paused ? 'resume' : 'pause'}">${device.paused ? 'Resume' : 'Pause'}</button>
            <button class="small-button" data-action="rename">Rename</button>
            <button class="small-button" data-action="speedLimit">Speed</button>
            <button class="small-button" data-action="dataLimit">Data</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  renderActiveDevices(devices) {
    const container = document.getElementById('activeDevices');
    const sorted = [...devices].sort((a, b) => b.usageTodayGb - a.usageTodayGb).slice(0, 5);
    const max = Math.max(...sorted.map((device) => device.usageTodayGb), 1);
    container.innerHTML = sorted.map((device) => `
      <div class="rank-item">
        <div class="rank-row"><strong>${this.escape(device.alias)}</strong><span>${device.usageTodayGb.toFixed(2)} GB</span></div>
        <div class="progress"><div style="width:${Math.min(100, (device.usageTodayGb / max) * 100)}%"></div></div>
      </div>
    `).join('');
  }

  renderNotifications() {
    const container = document.getElementById('notifications');
    const events = this.notifications.events.slice(0, 6);
    container.innerHTML = events.length ? events.map((event) => `
      <div class="notification-item">
        <strong>${this.escape(event.title)}</strong>
        <span class="small-muted">${this.escape(event.body)}</span>
      </div>
    `).join('') : '<div class="notification-item"><strong>No alerts</strong><span class="small-muted">Everything looks stable.</span></div>';
  }

  renderReport(snapshot) {
    const totalToday = snapshot.devices.reduce((sum, device) => sum + device.usageTodayGb, 0);
    const top = [...snapshot.devices].sort((a, b) => b.usageTodayGb - a.usageTodayGb)[0];
    const weeklyTotal = snapshot.analytics.weekly.reduce((sum, row) => sum + row.value, 0);
    const monthlyTotal = snapshot.analytics.monthly.reduce((sum, row) => sum + row.value, 0);

    document.getElementById('reportSummary').innerHTML = [
      ['Today', `${totalToday.toFixed(2)} GB`],
      ['Plan remaining', `${snapshot.dataPlan.remainingGb.toFixed(1)} GB`],
      ['This week', `${weeklyTotal.toFixed(1)} GB`],
      ['This month', `${monthlyTotal.toFixed(1)} GB`],
      ['Most active', `${top?.alias || '--'} (${top?.usageTodayGb.toFixed(2) || '0'} GB)`]
    ].map(([label, value]) => `<div class="report-card"><span>${label}</span><strong>${value}</strong></div>`).join('');
  }

  renderQr(settings) {
    this.text('wifiSsidLabel', settings.wifiSsid || 'D-Link_DWR-M922');
    const canvas = document.getElementById('wifiQr');
    const payload = `WIFI:T:WPA;S:${settings.wifiSsid || ''};P:${settings.wifiPassword || ''};;`;

    if (window.QRCode?.toCanvas) {
      window.QRCode.toCanvas(canvas, payload, { width: 180, margin: 1 }, () => {});
      return;
    }

    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 180, 180);
    context.fillStyle = '#111827';
    context.font = '14px Segoe UI';
    context.fillText('Install qrcode', 45, 86);
    context.fillText('for QR sharing', 42, 106);
  }

  signalLabel(signal) {
    if (signal >= 80) return 'Excellent LTE signal';
    if (signal >= 60) return 'Good LTE signal';
    if (signal >= 40) return 'Fair LTE signal';
    return 'Weak LTE signal';
  }

  duration(iso) {
    const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return `${hours}h ${remaining}m`;
  }

  text(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  escape(value = '') {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }
}
