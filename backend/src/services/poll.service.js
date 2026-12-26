import crypto from 'crypto';
import Poll from '../models/Poll.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { fanOutNotification } from './notification.service.js';

const POLL_POPULATE = [
  { path: 'createdBy', select: 'name color avatar' },
  { path: 'closedBy', select: 'name' },
  { path: 'options.votes', select: 'name color avatar' },
];

export function isPollEffectivelyClosed(poll) {
  if (!poll) return true;
  if (poll.status === 'closed') return true;
  if (poll.deadline && new Date(poll.deadline).getTime() <= Date.now()) return true;
  return false;
}

/**
 * Formats a Poll document safely.
 * STRICT PRIVACY: When poll.anonymous is true, voter IDs and names are NEVER
 * exposed in any REST or Socket.IO broadcast payload. Broadcasts also omit `hasVoted`.
 */
export function formatPoll(doc, { viewerUserId = null, forBroadcast = false } = {}) {
  const isAnon = Boolean(doc.anonymous);
  const viewerStr = viewerUserId && !forBroadcast ? viewerUserId.toString() : null;
  const distinctVoters = new Set();
  let totalVotes = 0;
  let topCount = 0;

  const rawOptions = (doc.options || []).map((opt) => {
    const rawVotes = opt.votes || [];
    const voteCount = rawVotes.length;
    totalVotes += voteCount;
    if (voteCount > topCount) topCount = voteCount;

    const voterIds = rawVotes.map((v) => (v?._id || v).toString());
    for (const id of voterIds) distinctVoters.add(id);

    const hasVoted = viewerStr ? voterIds.includes(viewerStr) : false;

    if (isAnon) {
      return {
        id: opt.id,
        text: opt.text,
        count: voteCount,
        ...(forBroadcast ? {} : { hasVoted }),
      };
    }

    const voters = rawVotes.map((v) => ({
      id: (v?._id || v).toString(),
      name: v?.name || 'Former Member',
    }));

    return {
      id: opt.id,
      text: opt.text,
      count: voteCount,
      voterIds,
      voters,
      hasVoted,
    };
  });

  const options = rawOptions.map((opt) => ({
    ...opt,
    percentage: totalVotes > 0 ? Math.round((opt.count / totalVotes) * 100) : 0,
  }));

  const winnerOptionIds =
    topCount > 0 ? options.filter((o) => o.count === topCount).map((o) => o.id) : [];
  const isTie = winnerOptionIds.length > 1;
  const isClosed = isPollEffectivelyClosed(doc);

  return {
    id: (doc._id || doc.id).toString(),
    household: (doc.household?._id || doc.household)?.toString(),
    title: doc.title,
    multipleChoice: Boolean(doc.multipleChoice),
    anonymous: isAnon,
    deadline: doc.deadline ? new Date(doc.deadline).toISOString() : null,
    status: isClosed ? 'closed' : 'open',
    isClosed,
    totalVotes,
    totalVoters: distinctVoters.size,
    topCount,
    winnerOptionIds,
    isTie,
    createdBy: doc.createdBy?.name || 'Former Member',
    createdById: (doc.createdBy?._id || doc.createdBy)?.toString(),
    closedBy: doc.closedBy?.name || null,
    closedAt: doc.closedAt || null,
    createdAt: doc.createdAt,
    options,
  };
}

export async function getPolls(householdId, viewerUserId) {
  const docs = await Poll.find({ household: householdId })
    .populate(POLL_POPULATE)
    .sort({ createdAt: -1 });
  return docs.map((d) => formatPoll(d, { viewerUserId }));
}

export async function createPoll({
  householdId,
  createdById,
  title,
  options,
  multipleChoice = false,
  anonymous = false,
  deadline = null,
  emitSocket,
}) {
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (!cleanTitle) throw new AppError('Poll title is required.', 400);

  if (!Array.isArray(options)) {
    throw new AppError('Poll options must be an array.', 400);
  }
  const cleanOptions = options
    .map((o) => String(typeof o === 'object' ? o?.text : o || '').trim())
    .filter(Boolean);

  if (cleanOptions.length < 2 || cleanOptions.length > 6) {
    throw new AppError('A poll must have between 2 and 6 non-empty options.', 400);
  }

  let parsedDeadline = null;
  if (deadline) {
    parsedDeadline = new Date(deadline);
    if (isNaN(parsedDeadline.getTime())) {
      throw new AppError('Invalid poll deadline date.', 400);
    }
    if (parsedDeadline.getTime() <= Date.now()) {
      throw new AppError('Poll deadline must be in the future.', 400);
    }
  }

  const creator = await User.findById(createdById);
  const poll = await Poll.create({
    household: householdId,
    title: cleanTitle,
    options: cleanOptions.map((text, idx) => ({
      id: `opt_${idx + 1}_${crypto.randomBytes(3).toString('hex')}`,
      text,
      votes: [],
    })),
    multipleChoice: Boolean(multipleChoice),
    anonymous: Boolean(anonymous),
    deadline: parsedDeadline,
    status: 'open',
    createdBy: createdById,
  });

  await fanOutNotification({
    actorId: createdById,
    actorName: creator?.name || 'Someone',
    householdId,
    type: 'announcement',
    title: `📊 ${creator?.name || 'Someone'} started a${anonymous ? 'n anonymous' : ''} poll`,
    message: cleanTitle,
    entityId: poll._id.toString(),
    entityType: 'poll',
    actionUrl: '/people',
    emitSocket,
  });

  const populated = await Poll.findById(poll._id).populate(POLL_POPULATE);
  if (emitSocket) {
    emitSocket(
      householdId.toString(),
      'poll:created',
      formatPoll(populated, { forBroadcast: true }),
      { room: true }
    );
  }

  return formatPoll(populated, { viewerUserId: createdById });
}

export async function votePoll({ pollId, householdId, userId, optionId, optionIds, emitSocket }) {
  const poll = await Poll.findOne({ _id: pollId, household: householdId });
  if (!poll) throw new AppError('Poll not found.', 404);

  if (isPollEffectivelyClosed(poll)) {
    throw new AppError('This poll is closed and no longer accepts votes.', 400);
  }

  const selectedIds = Array.isArray(optionIds)
    ? Array.from(new Set(optionIds.map(String)))
    : optionId
    ? [String(optionId)]
    : [];

  if (selectedIds.length === 0) {
    throw new AppError('Select at least one option to vote.', 400);
  }
  if (!poll.multipleChoice && selectedIds.length > 1) {
    throw new AppError('This poll allows selecting only one option.', 400);
  }

  const validOptionIds = new Set(poll.options.map((o) => o.id));
  for (const id of selectedIds) {
    if (!validOptionIds.has(id)) {
      throw new AppError('Invalid poll option selected.', 400);
    }
  }

  const userIdStr = userId.toString();
  // Remove previous votes by this member (allows changing vote until closed)
  for (const opt of poll.options) {
    opt.votes = opt.votes.filter((v) => v.toString() !== userIdStr);
  }
  // Apply new votes
  for (const opt of poll.options) {
    if (selectedIds.includes(opt.id)) {
      opt.votes.push(userId);
    }
  }

  await poll.save();

  const populated = await Poll.findById(poll._id).populate(POLL_POPULATE);
  if (emitSocket) {
    emitSocket(
      householdId.toString(),
      'poll:updated',
      formatPoll(populated, { forBroadcast: true }),
      { room: true }
    );
  }

  return formatPoll(populated, { viewerUserId: userId });
}

export async function closePoll({ pollId, householdId, requestingUser, emitSocket }) {
  const poll = await Poll.findOne({ _id: pollId, household: householdId });
  if (!poll) throw new AppError('Poll not found.', 404);

  const isAdmin = requestingUser.role === 'Admin';
  const isCreator = poll.createdBy.toString() === requestingUser._id.toString();
  if (!isAdmin && !isCreator) {
    throw new AppError('Only the poll creator or a household admin can close this poll.', 403);
  }

  if (poll.status !== 'closed') {
    poll.status = 'closed';
    poll.closedBy = requestingUser._id;
    poll.closedAt = new Date();
    await poll.save();
  }

  const populated = await Poll.findById(poll._id).populate(POLL_POPULATE);
  const broadcastPayload = formatPoll(populated, { forBroadcast: true });

  const winners = broadcastPayload.options
    .filter((o) => broadcastPayload.winnerOptionIds.includes(o.id))
    .map((o) => o.text);
  const resultMsg =
    winners.length === 0
      ? 'No votes cast.'
      : broadcastPayload.isTie
      ? `Tie between: ${winners.join(', ')}`
      : `Winner: ${winners[0]}`;

  await fanOutNotification({
    actorId: requestingUser._id,
    actorName: requestingUser.name,
    householdId,
    type: 'announcement',
    title: `📊 Poll closed: "${poll.title}"`,
    message: resultMsg,
    entityId: poll._id.toString(),
    entityType: 'poll',
    actionUrl: '/people',
    emitSocket,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'poll:closed', broadcastPayload, { room: true });
  }

  return formatPoll(populated, { viewerUserId: requestingUser._id });
}

export async function deletePoll({ pollId, householdId, requestingUser, emitSocket }) {
  const poll = await Poll.findOne({ _id: pollId, household: householdId });
  if (!poll) throw new AppError('Poll not found.', 404);

  const isAdmin = requestingUser.role === 'Admin';
  const isCreator = poll.createdBy.toString() === requestingUser._id.toString();
  if (!isAdmin && !isCreator) {
    throw new AppError('Only the poll creator or a household admin can delete this poll.', 403);
  }

  await Poll.deleteOne({ _id: pollId, household: householdId });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'poll:deleted', { id: pollId.toString() }, { room: true });
  }
  return { deleted: true };
}
