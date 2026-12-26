import ShoppingItem from '../models/ShoppingItem.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { fanOutNotification } from './notification.service.js';

/**
 * Get all shopping items for a household.
 */
export async function getShoppingItems(householdId) {
  const items = await ShoppingItem.find({ household: householdId })
    .populate('addedBy', 'name color avatar')
    .sort({ createdAt: -1 });

  return items.map(formatShoppingForFrontend);
}

/**
 * Add a shopping item and notify.
 */
export async function addShoppingItem({ label, quantity, category, userId, householdId, emitSocket }) {
  const user = await User.findById(userId);

  const item = await ShoppingItem.create({
    label: label.trim(),
    quantity: quantity ? String(quantity).trim() : '',
    category: category ? String(category).trim() : 'Other',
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

  const populated = await ShoppingItem.findById(item._id).populate('addedBy', 'name color avatar');
  const formatted = formatShoppingForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'shopping:added', formatted, { room: true });
  }

  return formatted;
}

/**
 * Toggle a shopping item's done status.
 */
export async function toggleShoppingItem(itemId, userId, householdId, emitSocket) {
  const item = await ShoppingItem.findOne({ _id: itemId, household: householdId });
  if (!item) throw new AppError('Item not found.', 404);

  const wasUndone = !item.done;
  item.done = !item.done;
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

  const populated = await ShoppingItem.findById(item._id).populate('addedBy', 'name color avatar');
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

function formatShoppingForFrontend(doc) {
  const json = doc.toJSON();
  json.addedBy = doc.addedBy?.name || 'Former Member';
  json.addedById = doc.addedBy?._id || doc.addedBy;
  return json;
}
