import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Client } from '../models/Client.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const AUTH_COOKIE_NAME = 'cp_auth';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const token = bearerToken || req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, 'Authentication required');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired session');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account not found');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is inactive. Please contact the agency.');
  }

  req.user = user;

  if (user.role === 'client') {
    const client = await Client.findOne({ userId: user._id });
    if (!client) {
      throw new ApiError(403, 'Client profile not found');
    }
    if (client.status !== 'active') {
      throw new ApiError(403, 'Client account is inactive. Please contact the agency.');
    }
    req.client = client;
  }

  next();
});

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Forbidden: insufficient permissions'));
    }
    return next();
  };
}

export const requireAdmin = requireRole('admin');
export const requireClient = requireRole('client');
