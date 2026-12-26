import fs from 'fs';
import path from 'path';
import {
  generateVAPIDKeys,
  setVapidDetails,
  sendNotification,
} from 'web-push';
import PushSubscription from '../models/PushSubscription.js';
import env from '../config/env.js';

const DEV_KEY_FILE = path.resolve(process.cwd(), '.vapid-keys.json');
let vapidKeys = null;
let configured = false;

function ensureVapidConfigured() {
  if (configured && vapidKeys) return vapidKeys;

  const subject = process.env.VAPID_SUBJECT || 'mailto:notifications@dwellio.app';
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapidKeys = {
      publicKey: process.env.VAPID_PUBLIC_KEY.trim(),
      privateKey: process.env.VAPID_PRIVATE_KEY.trim(),
    };
  } else if (process.env.NODE_ENV === 'test') {
    vapidKeys = generateVAPIDKeys();
  } else if (!env.isProd) {
    try {
      if (fs.existsSync(DEV_KEY_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(DEV_KEY_FILE, 'utf8'));
        if (parsed.publicKey && parsed.privateKey) {
          vapidKeys = parsed;
        }
      }
      if (!vapidKeys) {
        vapidKeys = generateVAPIDKeys();
        fs.writeFileSync(DEV_KEY_FILE, JSON.stringify(vapidKeys, null, 2));
      }
    } catch {
      vapidKeys = generateVAPIDKeys();
    }
  }

  if (vapidKeys?.publicKey && vapidKeys?.privateKey) {
    setVapidDetails(subject, vapidKeys.publicKey, vapidKeys.privateKey);
    configured = true;
  }

  return vapidKeys;
}

export function getVapidPublicKey() {
  const keys = ensureVapidConfigured();
  return keys?.publicKey || null;
}

export async function savePushSubscription(userId, subscription, userAgent = '') {
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error('Invalid Web Push subscription payload');
  }

  return PushSubscription.findOneAndUpdate(
    { user: userId, endpoint: subscription.endpoint },
    {
      user: userId,
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      userAgent: String(userAgent || '').slice(0, 200),
    },
    { upsert: true, new: true }
  );
}

export async function removePushSubscription(userId, endpoint) {
  if (endpoint) {
    await PushSubscription.deleteOne({ user: userId, endpoint });
  } else {
    await PushSubscription.deleteMany({ user: userId });
  }
  return { unsubscribed: true };
}

/**
 * Send Web Push notifications to all stored devices of the given recipients.
 * Automatically prunes expired (404 / 410) subscriptions.
 */
export async function sendWebPushToUsers(userIds = [], payload = {}) {
  const keys = ensureVapidConfigured();
  if (!keys || !userIds.length) return;

  const subs = await PushSubscription.find({ user: { $in: userIds } });
  if (!subs.length) return;

  const body = JSON.stringify({
    title: payload.title || 'Dwellio',
    message: payload.message || 'New household update',
    url: payload.actionUrl || '/',
    tag: payload.tag || 'dwellio-notif',
  });

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          body
        );
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
        }
      }
    })
  );
}
