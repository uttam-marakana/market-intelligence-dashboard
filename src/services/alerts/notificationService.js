const STORAGE_KEY = 'market-os-alert-notifications';

function read() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}
function write(items) { localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 100))); }

export function listLocalNotifications() { return read(); }
export function addLocalNotification(notification) {
  const item = { id: notification.id || crypto.randomUUID(), read: false, createdAt: new Date().toISOString(), ...notification };
  const items = [item, ...read().filter((entry) => entry.id !== item.id)];
  write(items);
  return item;
}
export function markLocalNotificationRead(id) { write(read().map((item) => item.id === id ? { ...item, read: true } : item)); }
export function clearLocalNotifications() { write([]); }
