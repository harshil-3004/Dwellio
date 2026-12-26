import Activity from '../models/Activity.js';

/**
 * Create an activity record.
 */
export async function createActivity({ text, actorId, type, householdId }) {
  return Activity.create({
    text,
    actor: actorId,
    type,
    household: householdId,
  });
}

/**
 * Get recent activity for a household (paginated).
 */
export async function getHouseholdActivity(householdId, { limit = 20, skip = 0 } = {}) {
  const activities = await Activity.find({ household: householdId })
    .populate('actor', 'name color avatar')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  return activities.map((a) => {
    const json = a.toJSON();
    // Map to frontend's expected shape
    json.avatar = a.actor?.name || 'Former Member';
    json.time = formatRelativeTime(a.createdAt);
    return json;
  });
}

/**
 * Format a date as a relative time string.
 */
function formatRelativeTime(date) {
  const now = new Date();
  const diff = Math.floor((now - new Date(date)) / 1000);

  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 172800) return 'Yesterday';
  if (diff < 604800) return `${Math.floor(diff / 86400)} days ago`;
  return new Date(date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}
