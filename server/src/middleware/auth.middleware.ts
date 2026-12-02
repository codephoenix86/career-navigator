import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/token.utils.js";
import { sendError } from "../utils/response.utils.js";

/**
 * Middleware to verify JWT access token
 * Token can be in:
 *   1. Authorization header: "Bearer <token>"
 *   2. Cookie: "accessToken"
 */
export const authenticate = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  try {
    let token: string | undefined;

    // 1. Check Authorization header
    const authHeader = req.headers["authorization"];
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }

    // 2. Fallback to cookie
    if (!token) {
      token = req.cookies?.["accessToken"] as string | undefined;
    }

    if (!token) {
      sendError(res, 401, "Access token is required. Please log in.");
      return;
    }

    // Verify token
    const decoded = verifyAccessToken(token);

    // Attach user info to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (_error) {
    sendError(res, 401, "Invalid or expired access token");
  }
};

/**
 * Middleware to restrict access to specific roles
 */
export const authorize = (
  ...roles: Array<"student" | "mentor" | "recruiter">
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, 401, "Authentication required");
      return;
    }

    if (!roles.includes(req.user.role)) {
      sendError(
        res,
        403,
        `Access denied. Required role: ${roles.join(" or ")}`,
      );
      return;
    }

    next();
  };
};

/**
 * Like `authenticate`, but never rejects: attaches `req.user` when a valid token
 * is present and otherwise continues anonymously. For public routes that behave
 * slightly differently for signed-in users (e.g. counting profile views).
 */
export const optionalAuthenticate = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : (req.cookies?.["accessToken"] as string | undefined);
    if (token) {
      const decoded = verifyAccessToken(token);
      req.user = { userId: decoded.userId, email: decoded.email, role: decoded.role };
    }
  } catch {
    // Invalid/expired token on a public route: treat as anonymous.
  }
  next();
};
