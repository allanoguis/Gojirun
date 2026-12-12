import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const operations = [];
let links = [];
const database = {
  from(table) {
    const state = { table, filters: [] };
    operations.push(state);
    const query = {
      select() { return query; },
      eq(column, value) { state.filters.push(row => row[column] === value); return query; },
      neq(column, value) { state.filters.push(row => row[column] !== value); return query; },
      maybeSingle() {
        return Promise.resolve({ data: table === 'auth_identity_links' ? links.find(row => state.filters.every(filter => filter(row))) || null : null, error: null });
      },
      limit(count) {
        return Promise.resolve({ data: links.filter(row => state.filters.every(filter => filter(row))).slice(0, count), error: null });
      },
      upsert(value) { state.upsert = value; return query; },
      single() { return Promise.resolve({ data: state.upsert, error: null }); },
    };
    return query;
  },
};

mock.module('./supabase-admin.js', { exports: { default: database } });
const { resolveApplicationIdentity, getSessionApplicationIdentity, syncApplicationUser } = await import('./application-identity.js');

test('unlinked and self-linked accounts resolve only to their authenticated subject', async () => {
  links = [{ auth0_subject: 'auth0|victim', app_user_id: 'auth0|victim' }];
  assert.equal(await resolveApplicationIdentity({ sub: 'auth0|victim', email: 'victim@example.com', email_verified: true }), 'auth0|victim');
  assert.equal(await resolveApplicationIdentity({ sub: 'auth0|attacker', email: 'victim@example.com', email_verified: false }), 'auth0|attacker');
  assert.equal(await resolveApplicationIdentity({ sub: '000000' }), null);
  assert.equal(await getSessionApplicationIdentity({ getSession: async () => null }), null);
});

test('both sides of a legacy cross-account link are denied', async () => {
  links = [{ auth0_subject: 'auth0|victim', app_user_id: 'auth0|attacker' }];
  assert.equal(await resolveApplicationIdentity({ sub: 'auth0|victim' }), null);
  assert.equal(await resolveApplicationIdentity({ sub: 'auth0|attacker' }), null);
  operations.length = 0;
  assert.equal(await syncApplicationUser({ sub: 'auth0|attacker' }, { email: 'victim@example.com' }), null);
  assert.equal(operations.some(op => op.table === 'users' || op.table === 'games'), false);
});

test('profile synchronization cannot persist a client-supplied email', async () => {
  links = [];
  operations.length = 0;
  const result = await syncApplicationUser(
    { sub: 'auth0|attacker', email: 'attacker@example.com', email_verified: false },
    { email: 'victim@example.com', fullname: 'Attacker' },
  );
  assert.equal(result.user_id, 'auth0|attacker');
  assert.equal(result.email, null);
  assert.equal(operations.some(op => op.table === 'games'), false);
});

test('verified session email is stored only on the signed-in subject', async () => {
  links = [];
  const result = await syncApplicationUser(
    { sub: 'auth0|victim', email: ' Victim@example.com ', email_verified: true },
    { email: 'attacker@example.com' },
  );
  assert.equal(result.user_id, 'auth0|victim');
  assert.equal(result.email, 'victim@example.com');
});
