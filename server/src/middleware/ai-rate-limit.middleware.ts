import rateLimit from "express-rate-limit";
import type { Request } from "express";

export const aiEndpointLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // max 10 AI generations/evaluations per user per minute
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request): string => {
    return req.user?.userId ?? req.ip ?? "anonymous";
  },
  message: {
    success: false,
    message: "Too many AI requests. Please wait a minute before trying again.",
  },
});
