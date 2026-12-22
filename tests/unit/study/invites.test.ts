import { describe, expect, it } from 'vitest';
import {
  invitedOwnerOf,
  invitedYearsOf,
  inviteStatus,
  type InviteState,
} from '../../../src/server/capabilities/study/domain/invites.js';

// M43 (DEC-51): where an invitation stands, and whose library a learner's scope studies.

const NOW = new Date('2026-12-18T10:00:00Z');
const LATER = new Date('2026-12-30T10:00:00Z');
const invite = (over: Partial<InviteState> = {}): InviteState => ({
  owner_id: 'owner',
  invitee_id: 'learner',
  bank_ids: ['b1', 'b2'],
  expires_at: LATER,
  accepted_at: NOW,
  declined_at: null,
  revoked_at: null,
  ...over,
});

describe('where an invitation stands', () => {
  it('is pending, then active once accepted; withdrawal, refusal and time end it', () => {
    expect(inviteStatus(invite({ accepted_at: null }), NOW)).toBe('pending');
    expect(inviteStatus(invite(), NOW)).toBe('active');
    expect(inviteStatus(invite({ revoked_at: NOW }), NOW)).toBe('revoked');
    expect(inviteStatus(invite({ declined_at: NOW, accepted_at: null }), NOW)).toBe('declined');
    expect(inviteStatus(invite(), LATER)).toBe('expired');
  });
});

describe("whose library a learner's scope studies", () => {
  it('is the one owner whose active invitation covers every bank', () => {
    expect(invitedOwnerOf([invite()], 'learner', ['b1', 'b2'], NOW)).toBe('owner');
    expect(invitedOwnerOf([invite()], 'learner', ['b1', 'b3'], NOW)).toBeNull();
  });

  it('is nobody for another account, an ended invitation, or banks of two owners', () => {
    expect(invitedOwnerOf([invite()], 'stranger', ['b1'], NOW)).toBeNull();
    expect(invitedOwnerOf([invite({ revoked_at: NOW })], 'learner', ['b1'], NOW)).toBeNull();
    expect(invitedOwnerOf([invite()], 'learner', ['b1'], LATER)).toBeNull();
    expect(invitedOwnerOf([invite({ accepted_at: null })], 'learner', ['b1'], NOW)).toBeNull();
    const other = invite({ owner_id: 'other', bank_ids: ['b9'] });
    expect(invitedOwnerOf([invite(), other], 'learner', ['b1', 'b9'], NOW)).toBeNull();
  });
});

describe('which book editions an invited learner may study (BE-23)', () => {
  const scope = { accountId: 'learner', ownerId: 'owner', bankId: 'b1' };
  it('is every book when a covering invitation names no year, else the years together', () => {
    expect(invitedYearsOf([invite()], scope, NOW)).toBeNull();
    expect(invitedYearsOf([invite({ years: [2022] }), invite()], scope, NOW)).toBeNull();
    const two = [invite({ years: [2022] }), invite({ years: [2023] })];
    expect([...(invitedYearsOf(two, scope, NOW) ?? [])].sort()).toEqual([2022, 2023]);
  });

  it('ignores ended invitations and those of other people, owners or banks', () => {
    const years = [2022];
    const others = [
      invite({ years: [], revoked_at: NOW }),
      invite({ years: [], invitee_id: 'stranger' }),
      invite({ years: [], owner_id: 'other' }),
      invite({ years: [], bank_ids: ['b9'] }),
      invite({ years }),
    ];
    expect([...(invitedYearsOf(others, scope, NOW) ?? [])]).toEqual(years);
    expect(invitedYearsOf([invite({ years })], scope, LATER)?.size).toBe(0);
  });
});
