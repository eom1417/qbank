import { z } from 'zod';
import { SessionResponse } from '../../../contracts/study.js';
import {
  MonthlyCompareResponse,
  MonthlyHistoryResponse,
  RoundChoices,
  RoundListResponse,
  type RoundKind,
  WeeklyExamCompareResponse,
  WeeklyExamHistoryResponse,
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

/** The member's own choices in a round, and this month's comparison when shared (M51). */
export const fetchRoundChoices = (id: string) =>
  apiRequest('GET', `/api/study/rounds/${id}/me`, RoundChoices);

export const updateRoundChoices = (id: string, choices: Partial<RoundChoices>) =>
  apiRequest('PUT', `/api/study/rounds/${id}/me`, RoundChoices, choices);

export const fetchMonthlyCompare = (id: string) =>
  apiRequest('GET', `/api/study/rounds/${id}/monthly/compare`, MonthlyCompareResponse);

/** The member's own weekly exams, and this week's comparison when shared (DEC-67). */
export const fetchWeeklyExamHistory = (id: string) =>
  apiRequest('GET', `/api/study/rounds/${id}/weekly-exam`, WeeklyExamHistoryResponse);

export const fetchWeeklyExamCompare = (id: string) =>
  apiRequest('GET', `/api/study/rounds/${id}/weekly-exam/compare`, WeeklyExamCompareResponse);
