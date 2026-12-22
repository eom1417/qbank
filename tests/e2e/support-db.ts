import { e2eDatabaseUrl } from '../../playwright.config.js';
import { createDb } from '../../src/server/platform/db/index.js';

// The few states no screen can make: what the server's own shell does, and what an older
// version left behind. Always the disposable E2E database, never another.

type Db = ReturnType<typeof createDb>;

async function withDb(change: (db: Db) => Promise<unknown>) {
  const db = createDb(e2eDatabaseUrl());
  try {
    await change(db);
  } finally {
    await db.destroy();
  }
}

/** What scripts/confirm-operator.mjs does from the server's shell (DEC-40). */
export const confirmOperator = (email: string) =>
  withDb((db) =>
    db
      .updateTable('account')
      .set({ operator_confirmed_at: new Date() })
      .where('email', '=', email)
      .execute(),
  );

/**
 * A complete question held only for a look at its scanned page, as imports did before DEC-33
 * (today such a note alone holds nothing): what the safe bulk approval settles (FR-09-006).
 */
export const holdForPageOnly = (questionId: string) =>
  withDb((db) =>
    db
      .updateTable('question')
      .set({ status: 'needs_review', review_reasons: ['ocr_page'] })
      .where('id', '=', questionId)
      .execute(),
  );
