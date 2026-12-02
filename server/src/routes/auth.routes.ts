import { Router } from "express";
import {
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  getMe,
  uploadMyAvatar,
  getMyAvatar,
} from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { registerSchema, loginSchema } from "../validators/auth.validator.js";
import {
  googleCallback,
  initiateGoogleAuth,
} from "../controllers/google-oauth.controller.js";
import { avatarUpload } from "../config/upload.config.js";
import { ENV } from "../config/env.js";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/refresh", refreshToken);

// Which sign-in methods are configured (the UI hides unavailable ones).
router.get("/providers", (_req, res) => {
  const google =
    Boolean(ENV.GOOGLE_CLIENT_ID) &&
    !ENV.GOOGLE_CLIENT_ID.startsWith("disabled") &&
    Boolean(ENV.GOOGLE_CLIENT_SECRET) &&
    !ENV.GOOGLE_CLIENT_SECRET.startsWith("disabled");
  res.json({ success: true, message: "OK", data: { password: true, google } });
});

// Google OAuth2.0
router.get("/google", initiateGoogleAuth);
router.get("/google/callback", googleCallback);

router.post("/logout", logout);
router.post("/logout-all", authenticate, logoutAll);
router.get("/me", authenticate, getMe);

// Avatar (authenticated)
router.post(
  "/me/avatar",
  authenticate,
  avatarUpload.single("avatar"),
  uploadMyAvatar,
);
router.get("/me/avatar", authenticate, getMyAvatar);

export default router;
