import React from 'react';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Award,
  Sparkles,
  Calendar,
  X,
  CheckCheck,
} from 'lucide-react';
import { NotificationItem } from '../../types';
import { Button } from '../ui/Button';
import { SEED_NOTIFICATIONS } from '../../data/seedData';
import { FormattedMathText } from '../common/FormattedMathText';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications?: NotificationItem[];
  onMarkAllAsRead?: () => void;
  onSelectNotification?: (item: NotificationItem) => void;
  onNavigate?: (tabId: string) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications = SEED_NOTIFICATIONS,
  onMarkAllAsRead,
  onSelectNotification,
  onNavigate,
}) => {
  const titleId = React.useId();
  const drawerRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleNotificationClick = (item: NotificationItem) => {
    if (typeof onSelectNotification === 'function') {
      onSelectNotification(item);
    }
    if (item.actionUrl && typeof onNavigate === 'function') {
      onNavigate(item.actionUrl);
      onClose();
    }
  };

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'achievement':
        return <Award className="w-4 h-4 text-amber-500" />;
      case 'streak_warning':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      case 'mentor_prescription':
        return <Sparkles className="w-4 h-4 text-purple-500" />;
      case 'reminder':
        return <Calendar className="w-4 h-4 text-blue-500" />;
      default:
        return <Bell className="w-4 h-4 text-indigo-500" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* 100% Solid Opaque Backdrop */}
      <button
        type="button"
        className="fixed inset-0 bg-scrim cursor-default"
        onClick={onClose}
        aria-label="Close notifications"
        tabIndex={-1}
      />

      {/* Drawer Container: Bold Solid Opaque Surface */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-sm sm:max-w-md bg-surface border-l border-line elev-3 h-full flex flex-col z-10 animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="p-5 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-action text-white">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 id={titleId} className="text-base font-black text-ink flex items-center gap-2 font-display">
                Notifications
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-xs bg-action text-white rounded-md font-black">
                    {unreadCount} new
                  </span>
                )}
              </h2>
              <p className="text-xs text-ink-soft font-semibold">
                Study reminders, prescriptions & streaks
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-soft hover:text-ink dark:hover:text-ink rounded-xl hover:bg-subtle cursor-pointer"
            aria-label="Close notification center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick action bar */}
        <div className="px-4 py-2 bg-subtle border-b border-line flex justify-between items-center text-xs">
          <span className="text-ink-soft font-bold">
            {notifications.length} total alerts
          </span>
          {unreadCount > 0 && (
            <button
              onClick={onMarkAllAsRead}
              className="text-brand-text hover:underline flex items-center gap-1 font-extrabold cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all as read
            </button>
          )}
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-16 text-center text-ink-soft text-xs font-semibold">
              No notifications at this moment. You're all caught up!
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNotificationClick(item)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  item.isRead
                    ? 'bg-canvas dark:bg-subtle border-line'
                    : 'bg-surface border-brand elev-1'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-subtle dark:bg-hover shrink-0 mt-0.5">
                    {getIcon(item.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <h4
                        className={`text-xs sm:text-sm font-extrabold truncate ${
                          item.isRead ? 'text-ink-soft' : 'text-ink'
                        }`}
                      >
                        <FormattedMathText text={item.title} inline />
                      </h4>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-action shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-ink-soft leading-relaxed">
                      <FormattedMathText text={item.message} />
                    </div>
                    <span className="text-caption text-ink-muted mt-2 block font-bold">
                      {item.timestamp}
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-line bg-subtle">
          <Button variant="outline" size="sm" className="w-full" onClick={onClose}>
            Close Notifications
          </Button>
        </div>
      </div>
    </div>
  );
};
