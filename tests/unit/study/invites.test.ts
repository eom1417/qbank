import { describe, expect, it } from 'vitest';
import {
  invitedOwnerOf,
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
