// backend/models/User.model.js
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import crypto from "crypto";
import Test from "./Test.model.js";

const { Schema } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, index: true },
  email: { type: String, required: false, unique: true, sparse: true, lowercase: true, index: true },
  phone: { type: String, default: null },

  password: { type: String, required: true },

  role: { type: String, enum: ["student", "teacher", "admin"], required: true, index: true },

  /* -------------------------
      Verification Flags
  -------------------------- */
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },

  /* -------------------------
      OTP SYSTEM
  -------------------------- */
  otpCodeHash: { type: String, default: null },  // hashed OTP
  otpExpiresAt: { type: Date, default: null },   // expiry time
  otpChannel: { type: String, enum: ["email", "phone", null], default: null },
  otpVerified: { type: Boolean, default: false },
  otpAttempts: { type: Number, default: 0 },     // verification attempts counter
  otpLastSentAt: { type: Date, default: null },  // last OTP send timestamp

  /* -------------------------
      Token storage
  -------------------------- */
  emailVerifyTokenHash: { type: String, default: null },
  phoneVerifyTokenHash: { type: String, default: null },
  resetPasswordTokenHash: { type: String, default: null },

  /* -------------------------
      UI / Settings
  -------------------------- */
  settings: {
    darkMode: { type: Boolean, default: false },
    notifications: { type: Boolean, default: true },
    language: { type: String, default: "en" }
  },

  studentData: {
    upcomingCountCache: { type: Number, default: 0 },
    batchYear: { type: Number, default: null }, // e.g., 2024, 2025
    branch: { type: String, default: null } // e.g., "Computer Science", "Electrical", etc.
  },

  teacherData: {
    proctoringCountCache: { type: Number, default: 0 }
  },

  refreshToken: { type: String, default: null },

}, { timestamps: true });

/* -------------------------
   Indexes
-------------------------- */
userSchema.index({ email: 1 });
userSchema.index({ phone: 1 });
userSchema.index({ role: 1 });

/* -------------------------
   Password hashing
-------------------------- */
const SALT_ROUNDS = 12;

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  try {
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (err) {
    return next(err);
  }
});

/* -------------------------
   Instance Methods
-------------------------- */

// Compare plain password with stored hash
userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

/* -------------------------
      OTP METHODS
-------------------------- */

// Generate OTP (plain), store its **hashed** version
userSchema.methods.setOtp = function (otp, channel) {
  this.otpCodeHash = crypto.createHash("sha256").update(String(otp)).digest("hex");
  this.otpExpiresAt = new Date(Date.now() + (1000 * 60 * 10)); // default expiry: 10 mins
  this.otpChannel = channel; // 'email' or 'phone'
  this.otpVerified = false;
};

// Verify OTP entered by user
userSchema.methods.verifyOtp = function (enteredOtp) {
  if (!this.otpCodeHash || !this.otpExpiresAt) return false;

  const now = new Date();
  if (now > this.otpExpiresAt) return false; // expired

  const enteredHash = crypto
    .createHash("sha256")
    .update(String(enteredOtp))
    .digest("hex");

  return enteredHash === this.otpCodeHash;
};

// Clear OTP once verified
userSchema.methods.clearOtp = function () {
  this.otpCodeHash = null;
  this.otpExpiresAt = null;
  this.otpChannel = null;
  this.otpVerified = true; // mark OTP as verified
};

/* -------------------------
     Upcoming Tests Methods
-------------------------- */

userSchema.statics.getUpcomingTestsForStudent = async function (userId, daysAhead = 15, limit = 50) {
  const now = new Date();
  const upper = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

  return Test.find({
    published: true,
    assignedStudents: userId,
    startAt: { $gte: now, $lte: upper }
  })
    .sort({ startAt: 1 })
    .limit(limit)
    .populate([
      { path: "createdBy", select: "name email" },
      { path: "assignedTeachers", select: "name email" }
    ])
    .lean();
};

// Teacher version
userSchema.statics.getUpcomingTestsForTeacher = async function (userId, daysAhead = 15, limit = 50) {
  const now = new Date();
  const upper = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

  return Test.find({
    published: true,
    assignedTeachers: userId,
    startAt: { $gte: now, $lte: upper }
  })
    .sort({ startAt: 1 })
    .limit(limit)
    .populate([
      { path: "createdBy", select: "name email" },
      { path: "assignedStudents", select: "name email" }
    ])
    .lean();
};

export default mongoose.model("User", userSchema);
