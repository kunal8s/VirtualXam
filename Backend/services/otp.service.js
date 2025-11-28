// backend/services/otp.service.js
import crypto from "crypto";
import User from "../models/User.model.js";

/**
 * OTP Service
 *
 * Responsibilities:
 *  - generate numeric OTP
 *  - hash OTP (SHA256) before saving
 *  - save otp hash, expiry, channel on user document
 *  - limit resend frequency and verification attempts
 *  - verify OTP and clear after success
 *
 * Environment variables used:
 *  - OTP_LENGTH (default 6)
 *  - OTP_EXPIRY_MINUTES (default 10)
 *  - OTP_RESEND_COOLDOWN_SECONDS (default 30)  // prevent spamming resend
 *  - OTP_MAX_ATTEMPTS (default 5)
 */

/* ---------------------------
   Config / defaults
---------------------------- */
const OTP_LENGTH = parseInt(process.env.OTP_LENGTH, 10) || 6;
const OTP_EXPIRY_MINUTES = parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 10;
const OTP_RESEND_COOLDOWN_SECONDS = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 10) || 30;
const OTP_MAX_ATTEMPTS = parseInt(process.env.OTP_MAX_ATTEMPTS, 10) || 5;

/* ---------------------------
   Helpers
---------------------------- */
const generateNumericOtp = (length = OTP_LENGTH) => {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(Math.floor(Math.random() * (max - min + 1)) + min);
};

const hashOtp = (otp) => {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
};

const now = () => new Date();

/* ---------------------------
   Core API
---------------------------- */

/**
 * Generate OTP and save (hashed) on a user document.
 *
 * @param {Object} opts
 * @param {String} opts.identifier - email or phone (exact match)
 * @param {"email"|"phone"} opts.channel
 * @param {Boolean} opts.createIfNotExists - if true, create a temp user doc if not present (default true)
 *
 * @returns {Object} { otp (plain) - for immediate sending, expiresAt (Date) }
 *
 * Note: Controller must send the OTP (email/sms) using email.service / sms.service.
 */
export const generateAndSaveOtp = async ({ identifier, channel, createIfNotExists = true }) => {
  if (!identifier) throw new Error("Identifier is required.");
  if (!["email", "phone"].includes(channel)) throw new Error("channel must be 'email' or 'phone'.");

  // Find existing user by email or phone
  const query = channel === "email" ? { email: identifier } : { phone: identifier };
  let user = await User.findOne(query);

  // If user exists and is a fully registered user (has password that's not placeholder), block OTP for signup flow.
  // But sometimes you want to allow OTP for login/verification — controllers decide policy.
  if (user && user.password && user.password !== "TEMP") {
    // If user is already registered, return user so controller can decide (e.g., resend only for verification).
    // For signup flow you probably want to block and return conflict from controller.
    return { user, created: false, message: "user_exists" };
  }

  // If user not found, optionally create a temp record to hold OTP (useful for signup flows)
  if (!user && createIfNotExists) {
    const temp = {
      name: "TEMP",
      email: channel === "email" ? identifier : null,
      phone: channel === "phone" ? identifier : null,
      password: "TEMP", // placeholder to satisfy schema - delete when real signup occurs
      role: "student" // placeholder role (controller will create real user later)
    };
    user = new User(temp);
  }

  // Prevent rapid resends: if existing otpExpiresAt is in future but was created recently, block until cooldown
  if (user.otpExpiresAt) {
    const cooldownBoundary = new Date(Date.now() - (OTP_EXPIRY_MINUTES * 60 * 1000) + (OTP_RESEND_COOLDOWN_SECONDS * 1000));
    // If otp was set very recently (less than cooldown seconds), disallow resend
    // We infer "recent" by comparing expiresAt - expiryDuration + cooldown
    // Simpler: store otpCreatedAt? If not present, derive from otpExpiresAt - expiryDuration
    const otpCreatedAt = new Date(user.otpExpiresAt.getTime() - (OTP_EXPIRY_MINUTES * 60 * 1000));
    const secondsSinceCreated = (Date.now() - otpCreatedAt.getTime()) / 1000;
    if (secondsSinceCreated < OTP_RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - secondsSinceCreated);
      throw new Error(`OTP recently sent. Please wait ${waitSeconds} seconds before requesting a new OTP.`);
    }
  }

  // Generate OTP
  const otp = generateNumericOtp(OTP_LENGTH);
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  // Save hashed OTP, expiry, channel, reset attempts
  user.otpCodeHash = otpHash;
  user.otpExpiresAt = expiresAt;
  user.otpChannel = channel;
  user.otpVerified = false;
  user.otpAttempts = 0; // reset attempts
  user.otpLastSentAt = now();

  // Persist (if newly created, this saves temp user)
  await user.save();

  // Return plain OTP to caller so it can be sent via email/sms services
  return { otp, expiresAt, user };
};

/**
 * Verify OTP for identifier (email/phone).
 *
 * @param {Object} opts
 * @param {String} opts.identifier - email or phone (exact match)
 * @param {String|Number} opts.otp - entered OTP
 *
 * @returns {Object} { success: true, user } on success
 * Throws Error on failure
 */
export const verifyOtp = async ({ identifier, otp }) => {
  if (!identifier || !otp) throw new Error("Identifier and otp are required.");

  // Find matching user with an otp set
  const user = await User.findOne({
    $or: [{ email: identifier }, { phone: identifier }],
    otpCodeHash: { $ne: null }
  });

  if (!user) throw new Error("No pending OTP found for this identifier.");

  // Check expiry
  if (!user.otpExpiresAt || new Date() > user.otpExpiresAt) {
    // Clear OTP fields to avoid reuse
    user.otpCodeHash = null;
    user.otpExpiresAt = null;
    user.otpChannel = null;
    user.otpAttempts = 0;
    await user.save();
    throw new Error("OTP expired. Please request a new one.");
  }

  // Initialize attempts counter if missing
  user.otpAttempts = Number(user.otpAttempts || 0);

  // Check attempts limit
  if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
    // lockout behavior: clear OTP to force requesting new OTP; or keep and inform
    user.otpCodeHash = null;
    user.otpExpiresAt = null;
    user.otpChannel = null;
    user.otpAttempts = 0;
    await user.save();
    throw new Error("Maximum OTP attempts exceeded. Please request a new OTP.");
  }

  // Compare hashes (constant-time compare)
  const enteredHash = hashOtp(otp);
  const isMatch = crypto.timingSafeEqual(Buffer.from(enteredHash), Buffer.from(user.otpCodeHash));

  if (!isMatch) {
    user.otpAttempts += 1;
    await user.save();
    const attemptsLeft = OTP_MAX_ATTEMPTS - user.otpAttempts;
    throw new Error(`Invalid OTP. Attempts left: ${attemptsLeft}`);
  }

  // OTP is valid: clear OTP, mark verified and reset counters
  user.otpCodeHash = null;
  user.otpExpiresAt = null;
  user.otpChannel = null;
  user.otpAttempts = 0;
  user.otpVerified = true;

  // If OTP was for email, also mark emailVerified; for phone, mark phoneVerified
  if (user.email && identifier === user.email) user.emailVerified = true;
  if (user.phone && identifier === user.phone) user.phoneVerified = true;

  await user.save();

  return { success: true, user };
};

/**
 * Clear OTP for an identifier (useful for admin/cleanup)
 */
export const clearOtpForIdentifier = async (identifier) => {
  const user = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
  if (!user) return false;
  user.otpCodeHash = null;
  user.otpExpiresAt = null;
  user.otpChannel = null;
  user.otpAttempts = 0;
  user.otpVerified = false;
  await user.save();
  return true;
};

/**
 * Utility: check whether identifier currently has a valid OTP (for UI to show resend / timer)
 * @returns {Object} { hasOtp: Boolean, secondsLeft: Number }
 */
export const getOtpStatus = async (identifier) => {
  const user = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
  if (!user || !user.otpExpiresAt) return { hasOtp: false, secondsLeft: 0 };
  const msLeft = user.otpExpiresAt.getTime() - Date.now();
  const secondsLeft = msLeft > 0 ? Math.ceil(msLeft / 1000) : 0;
  return { hasOtp: secondsLeft > 0, secondsLeft };
};

/* ---------------------------
   Exports
---------------------------- */
export default {
  generateAndSaveOtp,
  verifyOtp,
  clearOtpForIdentifier,
  getOtpStatus
};
