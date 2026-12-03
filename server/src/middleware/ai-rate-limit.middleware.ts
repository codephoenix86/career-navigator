import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

export const aiEndpointLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // max 10 AI generations/evaluations per user per minute
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request): string => {
    if (req.user?.userId) {
      return `user:${req.user.userId}`;
    }
    return ipKeyGenerator(req.ip ?? "127.0.0.1");
  },
  message: {
    success: false,
    message: "Too many AI requests. Please wait a minute before trying again.",
  },
});
