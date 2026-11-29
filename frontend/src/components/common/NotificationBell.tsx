import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export const NotificationBell: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const getToken = () =>
    localStorage.getItem('token') || localStorage.getItem('accessToken');

  const fetchNotifications = async () => {
    const token = getToken();
    if (!token || !isAuthenticated) return;
    try {
      const res = await fetch('/api/v1/notifications/my', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = await res.json();
      setItems(json.data || []);
      setUnreadCount(json.unreadCount || 0);
    } catch {
      // ignore polling errors
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 45000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  if (!isAuthenticated) return null;

  const handleMarkRead = async (item: NotificationItem) => {
    const token = getToken();
    if (!item.isRead && token) {
      fetch(`/api/v1/notifications/${item.id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    const token = getToken();
    if (!token) return;
    fetch('/api/v1/notifications/read-all', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={isAm ? 'ማሳወቂያዎች' : 'Notifications'}
        onClick={() => setOpen((p) => !p)}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#FFFDFB] dark:bg-[#181412] border border-[#EAE1D1] dark:border-[#D4AF37]/25 text-amber-800 dark:text-[#D4AF37] hover:border-[#D4AF37] transition cursor-pointer shadow-sm"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#FFFDFB] dark:bg-[#181412] border border-[#EAE1D1] dark:border-[#2C2724] shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAE1D1] dark:border-[#2C2724] flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-900 dark:text-[#FAF7F2]">
              {isAm ? 'ማሳወቂያዎች' : 'Notifications'}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-semibold text-amber-800 dark:text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{isAm ? 'ሁሉንም አንብብ' : 'Mark all read'}</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#EAE1D1]/60 dark:divide-[#2C2724]/60">
            {items.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400">
                {isAm ? 'ምንም ማሳወቂያ የለም' : 'No notifications yet'}
              </div>
            ) : (
              items.slice(0, 15).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMarkRead(item)}
                  className={`w-full text-left px-4 py-3 transition hover:bg-[#F4EFE6] dark:hover:bg-[#0E0B09]/70 cursor-pointer ${
                    !item.isRead ? 'bg-amber-50/40 dark:bg-[#D4AF37]/5' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900 dark:text-[#FAF7F2]">
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#D4AF37] mt-1 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5 line-clamp-2">
                    {item.message}
                  </p>
                  <span className="text-[10px] text-stone-400 mt-1 block">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

