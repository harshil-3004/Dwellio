import mongoose from 'mongoose';
import ShoppingItem from '../models/ShoppingItem.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { fanOutNotification } from './notification.service.js';

export const SHOPPING_CATEGORIES = [
  'Dairy',
  'Bakery',
  'Cleaning',
  'Produce',
  'Personal',
  'Grains',
  'Beverages',
  'Other',
];

export const CLAIM_DURATION_MS = 24 * 60 * 60 * 1000;

const SHOPPING_POPULATE = [
  { path: 'addedBy', select: 'name color avatar' },
  { path: 'claimedBy', select: 'name color avatar' },
];

function normalizeCategory(category) {
  const clean = typeof category === 'string' ? category.trim() : '';
  return SHOPPING_CATEGORIES.includes(clean) ? clean : 'Other';
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isClaimActive(doc) {
  if (!doc.claimedBy || !doc.claimExpiresAt) return false;
  return new Date(doc.claimExpiresAt).getTime() > Date.now();
}

/**
 * Get all shopping items for a household.
 */
export async function getShoppingItems(householdId) {
  const items = await ShoppingItem.find({ household: householdId })
    .populate(SHOPPING_POPULATE)
    .sort({ createdAt: -1 });

  return items.map(formatShoppingForFrontend);
}

/**
 * Add a shopping item (prevents duplicate pending items) and notify.
 */
export async function addShoppingItem({ label, quantity, category, userId, householdId, emitSocket }) {
  const cleanLabel = typeof label === 'string' ? label.trim() : '';
  if (!cleanLabel) throw new AppError('Item name is required.', 400);

  const duplicate = await ShoppingItem.findOne({
    household: householdId,
    done: false,
    label: new RegExp(`^${escapeRegex(cleanLabel)}$`, 'i'),
  });
  if (duplicate) {
    throw new AppError(`"${cleanLabel}" is already on your shopping list.`, 409);
  }

  const user = await User.findById(userId);

  const item = await ShoppingItem.create({
    label: cleanLabel,
    quantity: quantity ? String(quantity).trim() : '',
    category: normalizeCategory(category),
    addedBy: userId,
    household: householdId,
  });

  const actorName = user?.name || 'Someone';
  const qtyText = item.quantity && item.quantity !== '1' ? ` (${item.quantity})` : '';

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'shopping',
    title: `🛒 ${actorName} added an item`,
    message: `${item.label}${qtyText} · Added to shared shopping list`,
    entityId: item._id.toString(),
    entityType: 'shopping',
    actionUrl: '/shopping',
    metadata: { name: item.label, quantity: item.quantity },
    emitSocket,
  });

  const populated = await ShoppingItem.findById(item._id).populate(SHOPPING_POPULATE);
  const formatted = formatShoppingForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:added', formatted, { room: true });
  }

  return formatted;
}

/**
 * Edit a shopping item (label, quantity, category).
 */
export async function updateShoppingItem({ itemId, householdId, updates, emitSocket }) {
  const item = await ShoppingItem.findOne({ _id: itemId, household: householdId });
  if (!item) throw new AppError('Item not found.', 404);

  if (typeof updates.label === 'string' && updates.label.trim()) {
    const cleanLabel = updates.label.trim();
    if (cleanLabel.toLowerCase() !== item.label.toLowerCase() && !item.done) {
      const dup = await ShoppingItem.findOne({
        household: householdId,
        _id: { $ne: item._id },
        done: false,
        label: new RegExp(`^${escapeRegex(cleanLabel)}$`, 'i'),
      });
      if (dup) {
        throw new AppError(`"${cleanLabel}" is already on your shopping list.`, 409);
      }
    }
    item.label = cleanLabel;
  }

  if (updates.quantity !== undefined) {
    item.quantity = String(updates.quantity || '').trim();
  }
  if (updates.category !== undefined) {
    item.category = normalizeCategory(updates.category);
  }

  await item.save();

  const populated = await ShoppingItem.findById(item._id).populate(SHOPPING_POPULATE);
  const formatted = formatShoppingForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Claim an item ("I'm buying") for 24 hours.
 */
export async function claimShoppingItem({ itemId, userId, householdId, emitSocket }) {
  const item = await ShoppingItem.findOne({ _id: itemId, household: householdId }).populate(
    'claimedBy',
    'name'
  );
  if (!item) throw new AppError('Item not found.', 404);
  if (item.done) throw new AppError('Cannot claim an item already marked purchased.', 400);

  if (isClaimActive(item) && (item.claimedBy?._id || item.claimedBy).toString() !== userId.toString()) {
    throw new AppError(`Already being bought by ${item.claimedBy?.name || 'a flatmate'}.`, 409);
  }

  const now = new Date();
  item.claimedBy = userId;
  item.claimedAt = now;
  item.claimExpiresAt = new Date(now.getTime() + CLAIM_DURATION_MS);
  await item.save();

  const populated = await ShoppingItem.findById(item._id).populate(SHOPPING_POPULATE);
  const formatted = formatShoppingForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Release a claim on a shopping item (claimant, Admin, or if already expired).
 */
export async function releaseShoppingItem({ itemId, userId, householdId, emitSocket }) {
  const item = await ShoppingItem.findOne({ _id: itemId, household: householdId });
  if (!item) throw new AppError('Item not found.', 404);

  const actor = await User.findById(userId);
  const active = isClaimActive(item);
  const isClaimant = item.claimedBy && item.claimedBy.toString() === userId.toString();
  const isAdmin = actor?.role === 'Admin';

  if (active && !isClaimant && !isAdmin) {
    throw new AppError('Only the member buying this item or an admin can release the claim.', 403);
  }

  item.claimedBy = null;
  item.claimedAt = null;
  item.claimExpiresAt = null;
  await item.save();

  const populated = await ShoppingItem.findById(item._id).populate(SHOPPING_POPULATE);
  const formatted = formatShoppingForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Toggle a shopping item's done status (clears claim when checked off).
 */
export async function toggleShoppingItem(itemId, userId, householdId, emitSocket) {
  const item = await ShoppingItem.findOne({ _id: itemId, household: householdId });
  if (!item) throw new AppError('Item not found.', 404);

  const wasUndone = !item.done;
  item.done = !item.done;
  if (item.done) {
    item.claimedBy = null;
    item.claimedAt = null;
    item.claimExpiresAt = null;
  }
  await item.save();

  if (wasUndone) {
    const actor = await User.findById(userId);
    const actorName = actor?.name || 'Someone';

    await fanOutNotification({
      actorId: userId,
      actorName,
      householdId,
      type: 'shopping',
      title: `🛒 ${actorName} marked "${item.label}" as purchased`,
      message: 'Item checked off the shopping list.',
      entityId: itemId,
      entityType: 'shopping',
      actionUrl: '/shopping',
      metadata: { name: item.label },
      emitSocket,
    });
  }

  const populated = await ShoppingItem.findById(item._id).populate(SHOPPING_POPULATE);
  const formatted = formatShoppingForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:toggled', formatted, { room: true });
  }

  return formatted;
}

/**
 * Remove a shopping item and notify.
 */
export async function removeShoppingItem(itemId, userId, householdId, emitSocket) {
  const item = await ShoppingItem.findOneAndDelete({ _id: itemId, household: householdId });
  if (!item) throw new AppError('Item not found.', 404);

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'shopping',
    title: `🛒 ${actorName} removed an item`,
    message: `"${item.label}" was removed from the shopping list.`,
    entityType: 'shopping',
    actionUrl: '/shopping',
    emitSocket,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:removed', { id: itemId }, { room: true });
  }

  return { deleted: true };
}

/**
 * Suggest frequent items from household history (excluding currently active pending items).
 */
export async function getFrequentShoppingItems(householdId, { limit = 10 } = {}) {
  const pendingDocs = await ShoppingItem.find({ household: householdId, done: false }).select('label');
  const pendingSet = new Set(pendingDocs.map((d) => d.label.trim().toLowerCase()));

  const agg = await ShoppingItem.aggregate([
    { $match: { household: new mongoose.Types.ObjectId(householdId.toString()) } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: { $toLower: { $trim: { input: '$label' } } },
        label: { $first: '$label' },
        category: { $first: '$category' },
        quantity: { $first: '$quantity' },
        count: { $sum: 1 },
        lastAddedAt: { $max: '$createdAt' },
      },
    },
    { $sort: { count: -1, lastAddedAt: -1 } },
    { $limit: Math.max(limit * 2, 20) },
  ]);

  return agg
    .filter((row) => !pendingSet.has(row._id))
    .slice(0, limit)
    .map((row) => ({
      label: row.label,
      category: normalizeCategory(row.category),
      quantity: row.quantity || '',
      count: row.count,
    }));
}

function formatShoppingForFrontend(doc) {
  const json = doc.toJSON();
  json.addedBy = doc.addedBy?.name || 'Former Member';
  json.addedById = (doc.addedBy?._id || doc.addedBy)?.toString();
  if (isClaimActive(doc)) {
    json.claimedBy = doc.claimedBy?.name || 'Member';
    json.claimedById = (doc.claimedBy?._id || doc.claimedBy)?.toString();
    json.claimedAt = doc.claimedAt;
    json.claimExpiresAt = doc.claimExpiresAt;
  } else {
    json.claimedBy = null;
    json.claimedById = null;
    json.claimedAt = null;
    json.claimExpiresAt = null;
  }
  return json;
}
