import { change, db, type Goal } from './db.js';

export const setGoal = (patch: Partial<Goal>) =>
  change((d) => ({ ...d, goal: { ...d.goal, ...patch } }));

/** The simulated prompt was dismissed: blocked unless it was just allowed. */
export const dismissPrompt = () => {
  if (db.get().goal.push === 'default') setGoal({ push: 'denied' });
};
