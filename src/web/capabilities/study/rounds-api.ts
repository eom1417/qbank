import { z } from 'zod';
import { SessionResponse } from '../../../contracts/study.js';
import {
  MonthlyHistoryResponse,
  RoundListResponse,
  type RoundKind,
  WeeklyReviewResponse,
} from '../../../contracts/study-rounds.js';
import { apiRequest } from '../../platform/api/client.js';

/** Weekly shared reviews and monthly assessments (M45–M46). */
export const fetchRounds = () => apiRequest('GET', '/api/study/rounds', RoundListResponse);

export interface NewRound {
  name: string;
  bankIds: string[];
  weeklySize: number;
  monthlySize: number;
  monthlyMinutes: number;
}

export const createRound = (round: NewRound) =>
  apiRequest('POST', '/api/study/rounds', z.object({ id: z.uuid() }), round);

export const archiveRound = (id: string) =>
  apiRequest('POST', `/api/study/rounds/${id}/archive`, z.null());

export const startRound = (id: string, kind: RoundKind) =>
  apiRequest('POST', `/api/study/rounds/${id}/start`, SessionResponse, { kind });

export const fetchWeeklyReview = (id: string) =>
  apiRequest('GET', `/api/study/rounds/${id}/weekly`, WeeklyReviewResponse);

export const fetchMonthlyHistory = (id: string) =>
  apiRequest('GET', `/api/study/rounds/${id}/monthly`, MonthlyHistoryResponse);
