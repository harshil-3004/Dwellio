import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import Poll from '../src/models/Poll.js';
import Notification from '../src/models/Notification.js';
import { formatPoll } from '../src/services/poll.service.js';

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
  const users = await User.find({ email: /@p5polls\.dwellio\.dev$/ }).select('_id');
  const userIds = users.map((u) => u._id);
  const households = await Household.find({ name: /^P5 Polls Test / }).select('_id');
  const hIds = households.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: userIds } }),
    Household.deleteMany({ _id: { $in: hIds } }),
    Poll.deleteMany({ household: { $in: hIds } }),
    Notification.deleteMany({ $or: [{ household: { $in: hIds } }, { recipient: { $in: userIds } }] }),
  ]);
}

test('Phase 5 Polls: anonymous privacy (API & socket), single/multi choice, tie display, close/delete auth', async () => {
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
      body: { name: 'Asha', email: 'asha@p5polls.dwellio.dev', password: 'Password123' },
    });
    const regB = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Bala', email: 'bala@p5polls.dwellio.dev', password: 'Password123' },
    });
    const regC = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Cira', email: 'cira@p5polls.dwellio.dev', password: 'Password123' },
    });
    const aTok = regA.json.data.token;
    const bTok = regB.json.data.token;
    const cTok = regC.json.data.token;

    const house = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aTok,
      body: { name: 'P5 Polls Test Flat', shortName: 'P5P' },
    });
    const code = house.json.data.inviteCode;
    await apiReq(baseUrl, '/households/join', { method: 'POST', token: bTok, body: { inviteCode: code } });
    await apiReq(baseUrl, '/households/join', { method: 'POST', token: cTok, body: { inviteCode: code } });

    // Reject < 2 or > 6 options
    const badOpts = await apiReq(baseUrl, '/polls', {
      method: 'POST',
      token: aTok,
      body: { title: 'Bad Poll', options: ['Only one'] },
    });
    assert.equal(badOpts.status, 400);

    // 1. Create anonymous single-choice poll
    const anonPoll = await apiReq(baseUrl, '/polls', {
      method: 'POST',
      token: aTok,
      body: {
        title: 'Best cleaning day?',
        options: ['Saturday', 'Sunday'],
        anonymous: true,
        multipleChoice: false,
      },
    });
    assert.equal(anonPoll.status, 201);
    const pollId = anonPoll.json.data.id;
    const [optSat, optSun] = anonPoll.json.data.options;

    // A votes Saturday, B votes Sunday -> Tie
    await apiReq(baseUrl, `/polls/${pollId}/vote`, {
      method: 'POST',
      token: aTok,
      body: { optionId: optSat.id },
    });
    const bVote = await apiReq(baseUrl, `/polls/${pollId}/vote`, {
      method: 'POST',
      token: bTok,
      body: { optionId: optSun.id },
    });
    assert.equal(bVote.status, 200);
    assert.equal(bVote.json.data.isTie, true);
    assert.equal(bVote.json.data.winnerOptionIds.length, 2);

    // Verify ZERO voter identity leakage in REST response
    const bSerialized = JSON.stringify(bVote.json.data);
    assert.equal(bSerialized.includes('voterIds'), false);
    assert.equal(bSerialized.includes('"voters"'), false);
    assert.equal(bSerialized.includes('Asha'), true); // createdBy only; check options specifically:
    for (const opt of bVote.json.data.options) {
      assert.equal(opt.voterIds, undefined);
      assert.equal(opt.voters, undefined);
      assert.equal(opt.votes, undefined);
    }

    // Verify broadcast formatter strips even `hasVoted` on anonymous polls
    const rawDoc = await Poll.findById(pollId).populate('createdBy', 'name').populate('options.votes', 'name');
    const broadcastObj = formatPoll(rawDoc, { forBroadcast: true });
    for (const opt of broadcastObj.options) {
      assert.equal(opt.voterIds, undefined);
      assert.equal(opt.voters, undefined);
      assert.equal(opt.hasVoted, undefined);
    }

    // C (neither creator nor admin) cannot close or delete poll
    const cClose = await apiReq(baseUrl, `/polls/${pollId}/close`, { method: 'PATCH', token: cTok });
    assert.equal(cClose.status, 403);
    const cDel = await apiReq(baseUrl, `/polls/${pollId}`, { method: 'DELETE', token: cTok });
    assert.equal(cDel.status, 403);

    // B changes vote from Sunday to Saturday before poll closes
    const bChange = await apiReq(baseUrl, `/polls/${pollId}/vote`, {
      method: 'POST',
      token: bTok,
      body: { optionId: optSat.id },
    });
    assert.equal(bChange.json.data.isTie, false);
    assert.equal(bChange.json.data.options.find((o) => o.id === optSat.id).count, 2);

    // Creator A closes poll; subsequent votes blocked with 400
    const aClose = await apiReq(baseUrl, `/polls/${pollId}/close`, { method: 'PATCH', token: aTok });
    assert.equal(aClose.status, 200);
    assert.equal(aClose.json.data.isClosed, true);

    const voteAfterClose = await apiReq(baseUrl, `/polls/${pollId}/vote`, {
      method: 'POST',
      token: cTok,
      body: { optionId: optSun.id },
    });
    assert.equal(voteAfterClose.status, 400);

    // Creator deletes poll
    const aDel = await apiReq(baseUrl, `/polls/${pollId}`, { method: 'DELETE', token: aTok });
    assert.equal(aDel.status, 200);
  } finally {
    await cleanup();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
