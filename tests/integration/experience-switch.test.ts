import { describe, expect, it } from 'vitest';
import { createClient, registeredBrowser } from '../support/client.js';
import { useTestApp } from '../support/test-app.js';

// BE-15 and BE-2: the new experience ships behind a switch the server sets (off, opt-in, on),
// each account may choose it, and the reading size is kept with the account.
const app = useTestApp();
const optIn = useTestApp({ newExperience: 'on' });

describe('the experience switch (BE-15)', () => {
  it('is opt-in unless the server says otherwise', async () => {
    expect((await createClient(app()).get('/api/meta')).json().newExperience).toBe('opt_in');
    expect((await createClient(optIn()).get('/api/meta')).json().newExperience).toBe('on');
  });

  it('starts every account on auto and keeps the choice it makes', async () => {
    const { browser } = await registeredBrowser(app());
    const me = async () => (await browser.get('/api/auth/me')).json().preferences;
    expect(await me()).toMatchObject({ experience: 'auto', readingStep: 3 });
    expect((await browser.patch('/api/account', { experience: 'new' })).statusCode).toBe(200);
    expect((await browser.patch('/api/account', { readingStep: 5 })).statusCode).toBe(200);
    expect(await me()).toMatchObject({ experience: 'new', readingStep: 5 });
  });

  it('refuses values outside the choices', async () => {
    const { browser } = await registeredBrowser(app());
    expect((await browser.patch('/api/account', { experience: 'beta' })).statusCode).toBe(400);
    expect((await browser.patch('/api/account', { readingStep: 8 })).statusCode).toBe(400);
    expect((await browser.patch('/api/account', { readingStep: 0 })).statusCode).toBe(400);
  });
});
