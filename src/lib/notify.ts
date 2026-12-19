import type { AppNotification, DB, NotificationType } from '../types';
import { uid } from './chess';
import { DEFAULT_NOTIFICATION_PREFS } from './db';

const TYPE_PREF: Partial<Record<NotificationType, keyof typeof DEFAULT_NOTIFICATION_PREFS>> = {
  friend: 'friends',
  challenge: 'friends',
  tournament: 'tournaments',
  message: 'messages',
  achievement: 'achievements',
  analysis: 'analysis',
  rating: 'analysis',
  club: 'inApp',
  system: 'inApp',
};

export function notify(
  draft: DB,
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  link: string | null = null,
): AppNotification | null {
  const prefs = draft.preferences[userId]?.notifications ?? DEFAULT_NOTIFICATION_PREFS;
  const prefKey = TYPE_PREF[type] ?? 'inApp';
  if (!prefs.inApp || !prefs[prefKey]) return null;
  const n: AppNotification = {
    id: uid('ntf'),
    userId,
    type,
    title,
    body,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  };
  draft.notifications.unshift(n);
  if (draft.notifications.length > 500) draft.notifications.length = 500;
  return n;
}

export function addXp(draft: DB, userId: string, xp: number, kind: string, label: string) {
  const user = draft.users.find((u) => u.id === userId);
  if (!user) return;
  user.xp = (user.xp ?? 0) + xp;
  draft.activityLog.unshift({ id: uid('act'), userId, kind, label, xp, createdAt: new Date().toISOString() });
  if (draft.activityLog.length > 1000) draft.activityLog.length = 1000;
}

export function touchUser(draft: DB, userId: string) {
  const user = draft.users.find((u) => u.id === userId);
  if (user) user.lastSeenAt = new Date().toISOString();
}
