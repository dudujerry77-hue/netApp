export class NotificationService {
  constructor(api = window.smartMonitor) {
    this.api = api;
    this.events = [];
    this.seen = new Set();
  }

  async push(event, { dedupe = true } = {}) {
    const id = event.id || `${event.type}:${event.body}`;
    if (dedupe && this.seen.has(id)) return null;

    this.seen.add(id);
    const item = {
      id,
      type: event.type || 'info',
      title: event.title || 'Network event',
      body: event.body || '',
      time: new Date()
    };

    this.events.unshift(item);
    this.events = this.events.slice(0, 20);

    this.showToast(item);
    try {
      await this.api?.notify?.({ title: item.title, body: item.body });
    } catch (error) {
      console.warn('Desktop notification failed.', error);
    }

    return item;
  }

  showToast(item) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<strong>${item.title}</strong><p>${item.body}</p>`;
    stack.appendChild(toast);
    setTimeout(() => toast.remove(), 5200);
  }
}
