import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import env, { isOriginAllowed } from '../config/env.js';
import User from '../models/User.js';

let io = null;

/**
 * Initialize Socket.IO server attached to the HTTP server.
 */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Not allowed by CORS for Socket.IO: ${origin}`));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // JWT authentication middleware for socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password +passwordChangedAt');
      if (!user || user.isDeleted) {
        return next(new Error('User not found'));
      }

      if (decoded.tv !== undefined && decoded.tv !== (user.tokenVersion || 0)) {
        return next(new Error('Session invalidated due to password change'));
      }
      if (decoded.tv === undefined && user.passwordChangedAt && decoded.iat) {
        const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
        if (decoded.iat < changedAtSec) {
          return next(new Error('Session invalidated due to password change'));
        }
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    console.log(`[Socket.IO] ${user.name} connected (${socket.id})`);

    // Join the user's personal room (for targeted notifications)
    socket.join(`user:${user._id.toString()}`);

    // Join the household room if the user belongs to one
    if (user.household) {
      socket.join(`household:${user.household.toString()}`);
      console.log(`[Socket.IO] ${user.name} joined household:${user.household}`);
    }

    // Re-sync household room membership after onboarding/joining/leaving without reconnecting
    socket.on('household:sync', async () => {
      try {
        const freshUser = await User.findById(user._id).select('household');
        for (const room of socket.rooms) {
          if (room.startsWith('household:')) {
            socket.leave(room);
          }
        }
        if (freshUser?.household) {
          socket.join(`household:${freshUser.household.toString()}`);
        }
      } catch {
        // ignore room sync errors
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] ${user.name} disconnected`);
    });
  });

  console.log('[Socket.IO] Initialized');
  return io;
}

/**
 * Sync all active sockets for a user to join a household room.
 */
export function joinUserHouseholdRoom(userId, householdId) {
  if (!io || !userId || !householdId) return;
  io.in(`user:${userId.toString()}`).socketsJoin(`household:${householdId.toString()}`);
}

/**
 * Remove all active sockets for a user from a household room.
 */
export function leaveUserHouseholdRoom(userId, householdId) {
  if (!io || !userId || !householdId) return;
  io.in(`user:${userId.toString()}`).socketsLeave(`household:${householdId.toString()}`);
}

/**
 * Emit a Socket.IO event.
 *
 * Usage patterns:
 *   emitSocket(userId, 'notification:new', data)
 *   emitSocket(householdId, 'expense:created', data, { room: true })
 *
 * @param {string} target - User ID or household ID
 * @param {string} event - Event name
 * @param {*} data - Event data
 * @param {Object} [options] - { room: true } to emit to household room
 */
export function emitSocket(target, event, data, options = {}) {
  if (!io) return;

  if (options.room) {
    io.to(`household:${target}`).emit(event, data);
  } else {
    io.to(`user:${target}`).emit(event, data);
  }
}

export function getIO() {
  return io;
}
