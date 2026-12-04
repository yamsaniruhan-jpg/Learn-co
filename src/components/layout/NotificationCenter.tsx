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
        className="fixed inset-0 bg-[#16132A] dark:bg-[#050507] cursor-default"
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
        className="relative w-full max-w-sm sm:max-w-md bg-[#FFFFFF] dark:bg-[#141419] border-l-2 border-[#D9D5F0] dark:border-[#3A3A4A] elev-3 h-full flex flex-col z-10 animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="p-5 border-b-2 border-[#ECECF6] dark:border-[#23232D] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#0B0B10]">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 id={titleId} className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2 font-display">
                Notifications
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-xs bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#0B0B10] rounded-md font-black">
                    {unreadCount} new
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-semibold">
                Study reminders, prescriptions & streaks
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#48436E] hover:text-[#191536] dark:text-[#B8B8C6] dark:hover:text-[#FFFFFF] rounded-xl hover:bg-[#ECECF6] dark:hover:bg-[#1B1B22] cursor-pointer"
            aria-label="Close notification center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick action bar */}
        <div className="px-4 py-2 bg-[#ECECF6] dark:bg-[#1B1B22] border-b-2 border-[#E4E2F2] dark:border-[#2A2A36] flex justify-between items-center text-xs">
          <span className="text-[#48436E] dark:text-[#B8B8C6] font-bold">
            {notifications.length} total alerts
          </span>
          {unreadCount > 0 && (
            <button
              onClick={onMarkAllAsRead}
              className="text-[#6C5CE7] dark:text-[#CCFF00] hover:underline flex items-center gap-1 font-extrabold cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all as read
            </button>
          )}
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-16 text-center text-[#48436E] dark:text-[#B8B8C6] text-xs font-semibold">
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
                    ? 'bg-[#F5F5FB] dark:bg-[#1B1B22] border-[#E6E3F5] dark:border-[#23232D]'
                    : 'bg-[#FFFFFF] dark:bg-[#141419] border-[#6C5CE7] dark:border-[#CCFF00] elev-1'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[#ECECF6] dark:bg-[#23232D] shrink-0 mt-0.5">
                    {getIcon(item.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <h4
                        className={`text-xs sm:text-sm font-extrabold truncate ${
                          item.isRead ? 'text-[#48436E] dark:text-[#B8B8C6]' : 'text-[#191536] dark:text-[#FFFFFF]'
                        }`}
                      >
                        <FormattedMathText text={item.title} inline />
                      </h4>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#6C5CE7] dark:bg-[#CCFF00] shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                      <FormattedMathText text={item.message} />
                    </div>
                    <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] mt-2 block font-bold">
                      {item.timestamp}
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-[#E4E2F2] dark:border-[#2A2A36] bg-[#ECECF6] dark:bg-[#1B1B22]">
          <Button variant="outline" size="sm" className="w-full" onClick={onClose}>
            Close Notifications
          </Button>
        </div>
      </div>
    </div>
  );
};
