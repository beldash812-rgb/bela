import { useLanguage } from '../i18n/LanguageContext';
import { AppNotification } from '../types';

interface NotificationsDrawerProps {
  open: boolean;
  isOnline: boolean;
  notifications: AppNotification[];
  permissionState: NotificationPermission | 'unsupported';
  onClose: () => void;
  onRequestPermission: () => Promise<void>;
  onMarkAllRead: () => void;
}

export function NotificationsDrawer({
  open,
  isOnline,
  notifications,
  permissionState,
  onClose,
  onRequestPermission,
  onMarkAllRead,
}: NotificationsDrawerProps) {
  const { t } = useLanguage();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <aside
        aria-label={t('notifications.title')}
        className="w-full max-w-md bg-light-surface-container-lowest h-full shadow-xl border-l border-light-outline-variant flex flex-col"
      >
        <header className="bg-light-primary text-light-on-primary px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined" aria-hidden="true">
              notifications
            </span>
            <h2 className="font-headline text-title-lg">{t('notifications.title')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="text-light-on-primary-container hover:text-light-on-primary"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-primary">
              {t('notifications.browserPerm')}:{' '}
              {permissionState === 'granted'
                ? t('notifications.permGranted')
                : permissionState === 'denied'
                ? t('notifications.permDenied')
                : permissionState === 'unsupported'
                ? t('notifications.permUnsupported')
                : t('notifications.permDefault')}
            </span>
            {permissionState === 'default' && isOnline && (
              <button
                type="button"
                onClick={() => void onRequestPermission()}
                className="px-3 py-1 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:bg-sky-highlight"
              >
                {t('notifications.enableBtn')}
              </button>
            )}
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {isOnline ? t('notifications.onlineNote') : t('notifications.offlineNote')}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {notifications.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              {t('notifications.empty')}
            </p>
          ) : (
            notifications.map((n) => (
              <article
                key={n.id}
                className={`p-3.5 rounded border border-light-outline-variant ${
                  n.read ? 'bg-light-surface-container-lowest' : 'bg-light-secondary-container'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-label text-label-sm">
                  <span className="text-light-secondary">{n.category}</span>
                  <span className="font-mono text-light-on-surface-variant tabular-nums">
                    {new Date(n.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-light-primary mt-0.5">{n.title}</h3>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">{n.body}</p>
              </article>
            ))
          )}
        </div>

        {notifications.length > 0 && (
          <div className="p-3 border-t border-light-outline-variant bg-light-surface-container-low flex justify-end">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-4 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-primary hover:bg-light-secondary-container"
            >
              {t('notifications.markAllRead')}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
