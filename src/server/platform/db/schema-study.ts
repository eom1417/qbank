import type { ColumnType } from 'kysely';

/** An invitation to study an owner's banks, read only (M43, DEC-51). */
interface StudyInviteTable {
  id: string;
  owner_id: string;
  /** The invited e-mail, lower case; the account that accepts it signs in with it. */
  email: string;
  /** Set when that account accepts; only it may then study the banks. */
  invitee_id: ColumnType<string | null, string | null | undefined, string | null>;
  bank_ids: ColumnType<string[], string[], string[]>;
  created_at: Date;
  expires_at: Date;
  accepted_at: ColumnType<Date | null, Date | null | undefined, Date | null>;
  declined_at: ColumnType<Date | null, Date | null | undefined, Date | null>;
  revoked_at: ColumnType<Date | null, Date | null | undefined, Date | null>;
  /** The hash of the one-time code the owner hands over (M49); null on older invitations. */
  code_hash: ColumnType<string | null, string | null | undefined, string | null>;
  /** The book editions in scope, by year (BE-23); empty: every book of the banks. */
  years: ColumnType<number[], number[] | undefined, number[]>;
}

/** An account's weekly goal of answered questions (M44, DEC-52). */
interface WeeklyGoalTable {
  owner_id: string;
  questions: number;
  updated_at: Date;
  /** The week (its Monday, YYYY-MM-DD) the account was last reminded of the goal. */
  reminded_week: ColumnType<string | null, string | null | undefined, string | null>;
  /** M51: the banks the goal counts; empty is every bank of the account. */
  bank_ids: ColumnType<string[], string[] | undefined, string[]>;
  /** ISO weekdays (1 Monday … 7 Sunday) the learner means to study; empty is any day. */
  days: ColumnType<number[], number[] | undefined, number[]>;
  /** One or two local reminder times, "HH:MM"; empty keeps the weekly Thursday reminder. */
  times: ColumnType<string[], string[] | undefined, string[]>;
  time_zone: ColumnType<string, string | undefined, string>;
  /** The last daily reminder sent, by its local date and time ("2026-12-18T07:30"). */
  reminded_slot: ColumnType<string | null, string | null | undefined, string | null>;
}

/** A browser that asked to be reminded by Web Push (M44): its endpoint and keys. */
interface PushSubscriptionTable {
  id: string;
  owner_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: Date;
}

/** An owner's study round over chosen banks (M45–M46, DEC-53). */
interface StudyRoundTable {
  id: string;
  owner_id: string;
  name: string;
  bank_ids: ColumnType<string[], string[], string[]>;
  weekly_size: number;
  monthly_size: number;
  monthly_minutes: number;
  created_at: Date;
  archived_at: ColumnType<Date | null, Date | null | undefined, Date | null>;
}

export type RoundKind = 'weekly' | 'monthly' | 'weekly_exam';

/** The one question set of a round for a week or a month, drawn once and kept. */
interface StudyRoundSetTable {
  round_id: string;
  kind: RoundKind;
  /** The week's Monday (YYYY-MM-DD) or the month (YYYY-MM), UTC. */
  period: string;
  question_ids: ColumnType<string[], string[], string[]>;
  created_at: Date;
}

/** A member's one session of a round's period. */
interface StudyRoundSessionTable {
  round_id: string;
  kind: RoundKind;
  period: string;
  account_id: string;
  session_id: string;
}

/** A member's own choices in a round (M51): share their flagged questions, compare results. */
interface StudyRoundMemberTable {
  round_id: string;
  account_id: string;
  share_flags: ColumnType<boolean, boolean | undefined, boolean>;
  compare: ColumnType<boolean, boolean | undefined, boolean>;
  updated_at: Date;
}

/** A learner's own highlight on one field of a question version (STU-04). */
interface QuestionHighlightTable {
  id: string;
  owner_id: string;
  question_id: string;
  version: number;
  /** 'stem', 'case', 'explanation' or 'option:<letter>'. */
  field: string;
  start: number;
  end: number;
  /** 'yellow', 'green', 'blue' or 'pink' (BE-16). */
  color: ColumnType<string, string | undefined, string>;
  created_at: ColumnType<Date, Date | undefined, never>;
}

export interface StudyTables {
  question_highlight: QuestionHighlightTable;
  study_round: StudyRoundTable;
  study_round_set: StudyRoundSetTable;
  study_round_session: StudyRoundSessionTable;
  study_round_member: StudyRoundMemberTable;
  study_invite: StudyInviteTable;
  weekly_goal: WeeklyGoalTable;
  push_subscription: PushSubscriptionTable;
}
