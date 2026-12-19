import { useEffect, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { fetchNotifications, markNotificationRead } from '../lib/firestoreApi';
import { formatRelativeTime, type NotificationItem } from '../types';

interface NotificationsDrawerProps {
  open: boolean;
  uid: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
}

export function NotificationsDrawer({ open, uid, onClose, onRequireAuth }: NotificationsDrawerProps) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetched strictly with limit(20) ONLY when the notification bell drawer is opened
  useEffect(() => {
    if (!open || !uid) return;
    let active = true;
    setLoading(true);
    setError('');
    fetchNotifications(uid)
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load notifications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, uid]);

  if (!open) return null;

  const handleRead = async (n: NotificationItem) => {
    if (!uid || n.read) return;
    setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, read: true } : it)));
    try {
      await markNotificationRead(uid, n.id);
    } catch {
      setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, read: false } : it)));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="flex-1 hidden sm:block" onClick={onClose} />
      <div className="w-full sm:max-w-sm h-full bg-white dark:bg-[#111923] border-l border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Notifications</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!uid ? (
            <div className="text-center py-10 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Sign in to view your personal activity and moderation updates.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireAuth();
                }}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
              >
                Sign in
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : items.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">You are all caught up</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Notifications load on demand (latest 20) only when you open this drawer.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((n) => (
                <div key={n.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p
                      className={`text-sm leading-snug ${
                        n.read
                          ? 'text-slate-600 dark:text-slate-400'
                          : 'font-medium text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {n.message}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {n.type} · {formatRelativeTime(n.createdAtMs)}
                    </p>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleRead(n)}
                      aria-label="Mark as read"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#0F766E] hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer shrink-0"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
