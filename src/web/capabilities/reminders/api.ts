import { z } from 'zod';
import { PushKeyResponse, WeeklyGoalResponse } from '../../../contracts/reminders.js';
import { apiRequest } from '../../platform/api/client.js';

/** The weekly goal and this week's answered questions (M44). */
export const fetchGoal = () => apiRequest('GET', '/api/goals/weekly', WeeklyGoalResponse);

export const saveGoal = (questions: number) =>
  apiRequest('PUT', '/api/goals/weekly', WeeklyGoalResponse, { questions });

export const fetchPushKey = () => apiRequest('GET', '/api/push/key', PushKeyResponse);

export const savePushSubscription = (subscription: PushSubscriptionJSON) =>
  apiRequest('POST', '/api/push/subscriptions', z.null(), subscription);

export const removePushSubscription = (endpoint: string) =>
  apiRequest('POST', '/api/push/unsubscribe', z.null(), { endpoint });

export const sendTestPush = () =>
  apiRequest('POST', '/api/push/test', z.object({ sent: z.number().int() }));
