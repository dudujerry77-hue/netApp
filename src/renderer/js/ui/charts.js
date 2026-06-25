import { CHART_COLORS } from '../config.js';

function createFallbackChart() {
  return {
    data: { labels: [], datasets: [{ data: [] }, { data: [] }] },
    update() {}
  };
}

function baseOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 260 },
    plugins: {
      legend: { labels: { color: '#c9d4e5', boxWidth: 10 } }
    },
    scales: {
      x: { ticks: { color: '#7f8ca3', maxTicksLimit: 8 }, grid: { color: 'rgba(255,255,255,0.06)' } },
      y: { ticks: { color: '#7f8ca3' }, grid: { color: 'rgba(255,255,255,0.06)' }, beginAtZero: true }
    }
  };
}

export class ChartController {
  constructor() {
    this.available = typeof window.Chart !== 'undefined';
    this.bandwidth = this.lineChart('bandwidthChart', ['Download', 'Upload'], [CHART_COLORS.download, CHART_COLORS.upload]);
    this.signal = this.lineChart('signalChart', ['Signal'], [CHART_COLORS.signal], 18);
    this.daily = this.barChart('dailyChart', CHART_COLORS.daily);
    this.dailyDetail = this.barChart('dailyDetailChart', CHART_COLORS.daily);
    this.weekly = this.barChart('weeklyChart', CHART_COLORS.weekly);
    this.monthly = this.barChart('monthlyChart', CHART_COLORS.monthly);
  }

  lineChart(id, labels, colors, limit = 24) {
    if (!this.available) return createFallbackChart();
    const canvas = document.getElementById(id);
    return new window.Chart(canvas, {
      type: 'line',
      data: {
        labels: [],
        datasets: labels.map((label, index) => ({
          label,
          data: [],
          borderColor: colors[index],
          backgroundColor: `${colors[index]}22`,
          tension: 0.35,
          borderWidth: 2,
          fill: true,
          pointRadius: 0
        }))
      },
      options: { ...baseOptions(), chartLimit: limit }
    });
  }

  barChart(id, color) {
    if (!this.available) return createFallbackChart();
    const canvas = document.getElementById(id);
    return new window.Chart(canvas, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [{ label: 'GB', data: [], backgroundColor: `${color}aa`, borderColor: color, borderWidth: 1 }]
      },
      options: baseOptions()
    });
  }

  pushLive(snapshot) {
    const label = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.pushLine(this.bandwidth, label, [snapshot.router.downloadMbps, snapshot.router.uploadMbps]);
    this.pushLine(this.signal, label, [snapshot.router.signal]);
  }

  pushLine(chart, label, values) {
    const limit = chart.options?.chartLimit || 24;
    chart.data.labels.push(label);
    chart.data.datasets.forEach((dataset, index) => dataset.data.push(values[index] || 0));
    while (chart.data.labels.length > limit) {
      chart.data.labels.shift();
      chart.data.datasets.forEach((dataset) => dataset.data.shift());
    }
    chart.update();
  }

  updateAnalytics(analytics) {
    this.setBar(this.daily, analytics.daily);
    this.setBar(this.dailyDetail, analytics.daily);
    this.setBar(this.weekly, analytics.weekly);
    this.setBar(this.monthly, analytics.monthly);
  }

  setBar(chart, rows) {
    chart.data.labels = rows.map((row) => row.label);
    chart.data.datasets[0].data = rows.map((row) => row.value);
    chart.update();
  }
}
