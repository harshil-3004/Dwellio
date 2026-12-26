import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import ShoppingItem from '../src/models/ShoppingItem.js';
import Notification from '../src/models/Notification.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dwellio_test';

async function apiReq(baseUrl, path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function cleanup() {
  const users = await User.find({ email: /@p6shop\.dwellio\.dev$/ }).select('_id');
  const userIds = users.map((u) => u._id);
  const households = await Household.find({ name: /^P6 Shop Test / }).select('_id');
  const hIds = households.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: userIds } }),
    Household.deleteMany({ _id: { $in: hIds } }),
    ShoppingItem.deleteMany({ household: { $in: hIds } }),
    Notification.deleteMany({ $or: [{ household: { $in: hIds } }, { recipient: { $in: userIds } }] }),
  ]);
}

test('Phase 6 Shopping & Invites: duplicate prevention, edit, frequent items, 24h claim/release, invite preview', async () => {
  process.env.DISABLE_RATE_LIMIT = 'true';
  await mongoose.connect(TEST_URI);
  await cleanup();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const regA = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Asha', email: 'asha@p6shop.dwellio.dev', password: 'Password123' },
    });
    const regB = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Bala', email: 'bala@p6shop.dwellio.dev', password: 'Password123' },
    });
    const aTok = regA.json.data.token;
    const bTok = regB.json.data.token;
    const bId = regB.json.data.user.id;

    const house = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aTok,
      body: { name: 'P6 Shop Test Flat', shortName: 'P6S' },
    });
    const hId = house.json.data.id;
    const inviteCode = house.json.data.inviteCode;

    // Public invite preview: valid, invalid, expired
    const prevValid = await apiReq(baseUrl, `/households/invite-preview?code=${inviteCode}`);
    assert.equal(prevValid.status, 200);
    assert.equal(prevValid.json.data.status, 'valid');
    assert.equal(prevValid.json.data.householdName, 'P6 Shop Test Flat');

    const prevInvalid = await apiReq(baseUrl, '/households/invite-preview?code=NOPE-9999');
    assert.equal(prevInvalid.status, 200);
    assert.equal(prevInvalid.json.data.status, 'invalid');

    await apiReq(baseUrl, '/households/join', {
      method: 'POST',
      token: bTok,
      body: { inviteCode },
    });

    await Household.findByIdAndUpdate(hId, { inviteExpiresAt: new Date(Date.now() - 60_000) });
    const prevExpired = await apiReq(baseUrl, `/households/invite-preview?code=${inviteCode}`);
    assert.equal(prevExpired.status, 200);
    assert.equal(prevExpired.json.data.status, 'expired');

    // Add shopping item + prevent case-insensitive duplicate
    const milk = await apiReq(baseUrl, '/shopping', {
      method: 'POST',
      token: aTok,
      body: { label: 'Milk', quantity: '2L', category: 'Dairy' },
    });
    assert.equal(milk.status, 201);
    const milkId = milk.json.data.id;

    const dupMilk = await apiReq(baseUrl, '/shopping', {
      method: 'POST',
      token: bTok,
      body: { label: 'milk', quantity: '1L', category: 'Dairy' },
    });
    assert.equal(dupMilk.status, 409);

    // Edit shopping item
    const editMilk = await apiReq(baseUrl, `/shopping/${milkId}`, {
      method: 'PUT',
      token: bTok,
      body: { label: 'Whole Milk', quantity: '3L', category: 'Dairy' },
    });
    assert.equal(editMilk.status, 200);
    assert.equal(editMilk.json.data.label, 'Whole Milk');

    // "I'm buying" claim: B claims, A gets 409 trying to claim, B releases
    const bClaim = await apiReq(baseUrl, `/shopping/${milkId}/claim`, { method: 'PATCH', token: bTok });
    assert.equal(bClaim.status, 200);
    assert.equal(bClaim.json.data.claimedById, bId);

    const aSteal = await apiReq(baseUrl, `/shopping/${milkId}/claim`, { method: 'PATCH', token: aTok });
    assert.equal(aSteal.status, 409);

    const bRelease = await apiReq(baseUrl, `/shopping/${milkId}/release`, { method: 'PATCH', token: bTok });
    assert.equal(bRelease.status, 200);
    assert.equal(bRelease.json.data.claimedBy, null);

    // Expired claim (>24h ago) reads as unclaimed
    await apiReq(baseUrl, `/shopping/${milkId}/claim`, { method: 'PATCH', token: bTok });
    await ShoppingItem.findByIdAndUpdate(milkId, {
      claimExpiresAt: new Date(Date.now() - 1000),
    });
    const listAfterExpiry = await apiReq(baseUrl, '/shopping', { token: aTok });
    const expMilk = listAfterExpiry.json.data.find((i) => i.id === milkId);
    assert.equal(expMilk.claimedBy, null);

    // Frequent items excludes active pending items, includes completed items
    const freqWhilePending = await apiReq(baseUrl, '/shopping/frequent', { token: aTok });
    assert.equal(freqWhilePending.json.data.length, 0);

    await apiReq(baseUrl, `/shopping/${milkId}/toggle`, { method: 'PATCH', token: aTok });
    const freqAfterDone = await apiReq(baseUrl, '/shopping/frequent', { token: aTok });
    assert.equal(freqAfterDone.json.data.length, 1);
    assert.equal(freqAfterDone.json.data[0].label, 'Whole Milk');
  } finally {
    await cleanup();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
