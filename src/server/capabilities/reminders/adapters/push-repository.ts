import type { Db } from '../../../platform/db/index.js';

export interface NewSubscription {
  id: string;
  ownerId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  now: Date;
}

/** The browsers an account asked to be reminded on (M44, DEC-52). */
export function createPushRepository(db: Db) {
  return {
    /** A browser's subscription; the same endpoint again moves to this account with new keys. */
    async subscribe(sub: NewSubscription) {
      const keys = { owner_id: sub.ownerId, p256dh: sub.p256dh, auth: sub.auth };
      await db
        .insertInto('push_subscription')
        .values({ id: sub.id, endpoint: sub.endpoint, created_at: sub.now, ...keys })
        .onConflict((oc) => oc.column('endpoint').doUpdateSet(keys))
        .execute();
    },
    async unsubscribe(ownerId: string, endpoint: string) {
      await db
        .deleteFrom('push_subscription')
        .where('owner_id', '=', ownerId)
        .where('endpoint', '=', endpoint)
        .execute();
    },
    subscriptionsOf: (ownerId: string) =>
      db.selectFrom('push_subscription').selectAll().where('owner_id', '=', ownerId).execute(),
    /** The push service says the browser is gone: forget it. */
    async forget(id: string) {
      await db.deleteFrom('push_subscription').where('id', '=', id).execute();
    },
  };
}

export type PushRepository = ReturnType<typeof createPushRepository>;
