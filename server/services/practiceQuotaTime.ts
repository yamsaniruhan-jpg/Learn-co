import { nextPracticeReset } from '../db';

// The quota-window math lives in server/db.ts next to getDateInTimezone so
// Database.getUserDailyQuotas can return the real next-reset instant without
// a circular import. Re-exported here for existing callers/tests.
export { nextPracticeReset };
