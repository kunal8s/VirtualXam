// backend/controllers/auth.controller.js
import jwt from "jsonwebtoken";
import User from "../models/User.model.js";
import otpService from "../services/otp.service.js";
import { sendOtpEmail } from "../services/email.service.js";
import { validateSignupInput } from "../utils/validators.js";

/* --------------------------------------------------
   Helper: JWT generation
-------------------------------------------------- */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
};

/* --------------------------------------------------
   SEND OTP (email or phone)
-------------------------------------------------- */
export const sendOtp = async (req, res) => {
  try {
    const { identifier, channel } = req.body;

    if (!identifier || !channel || !["email", "phone"].includes(channel)) {
      return res.status(400).json({ 
        success: false, 
        message: "identifier and channel ('email'|'phone') are required." 
      });
    }

    // Generate & store OTP
    const result = await otpService.generateAndSaveOtp({ 
      identifier, 
      channel, 
      createIfNotExists: true 
    });

    // If user already exists and is registered
    if (result && result.message === "user_exists") {
      return res.status(409).json({ 
        success: false, 
        message: "A user already exists with this identifier." 
      });
    }

    const { otp, expiresAt, user } = result;

    // Send OTP via selected channel
    if (channel === "email") {
      await sendOtpEmail(identifier, otp);
    } else {
      // For phone, you'll need to implement SMS service
      console.log(`SMS OTP for ${identifier}: ${otp}`); // Temporary log
      // await sendOtpSMS(identifier, otp);
    }

    return res.status(200).json({
      success: true,
      message: `OTP sent to your ${channel}.`,
      meta: { 
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        identifier: identifier // Return masked identifier for frontend
      }
    });

  } catch (err) {
    console.error("🔥 sendOtp error:", err);
    
    if (err.message && err.message.toLowerCase().includes("wait")) {
      return res.status(429).json({ 
        success: false, 
        message: err.message 
      });
    }
    
    return res.status(500).json({ 
      success: false, 
      message: err.message || "Failed to send OTP." 
    });
  }
};

/* --------------------------------------------------
   VERIFY OTP
-------------------------------------------------- */
export const verifyOtp = async (req, res) => {
  try {
    const { identifier, otp } = req.body;
    
    if (!identifier || !otp) {
      return res.status(400).json({ 
        success: false, 
        message: "identifier and otp are required." 
      });
    }

    const result = await otpService.verifyOtp({ identifier, otp });

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      user: {
        id: result.user._id,
        email: result.user.email,
        phone: result.user.phone
      }
    });

  } catch (err) {
    console.error("🔥 verifyOtp error:", err);
    const msg = err.message || "Invalid or expired OTP.";
    
    if (msg.toLowerCase().includes("expired") || msg.toLowerCase().includes("no pending")) {
      return res.status(400).json({ success: false, message: msg });
    }
    if (msg.toLowerCase().includes("attempt")) {
      return res.status(429).json({ success: false, message: msg });
    }
    return res.status(400).json({ success: false, message: msg });
  }
};

/* --------------------------------------------------
   Reusable CREATE USER (after OTP verified)
-------------------------------------------------- */
const createUser = async (req, res, roleType) => {
  try {
    const { name, email, password, phone, identifier, batchYear, branch } = req.body;

    // Use identifier from OTP verification or from body
    const verifiedIdentifier = identifier || email || phone;
    
    if (!verifiedIdentifier) {
      return res.status(400).json({ 
        success: false, 
        message: "Identifier (email/phone) is required." 
      });
    }

    // Basic validation
    const validationErrors = validateSignupInput({ name, email, password, phone });
    if (Object.keys(validationErrors).length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: "Validation failed.", 
        errors: validationErrors 
      });
    }

    // Find user with OTP verified for this identifier
    const identifierQuery = { 
      $or: [
        { email: verifiedIdentifier }, 
        { phone: verifiedIdentifier }
      ] 
    };
    
    const otpVerifiedUser = await User.findOne({ 
      ...identifierQuery, 
      otpVerified: true 
    });

    if (!otpVerifiedUser) {
      return res.status(401).json({ 
        success: false, 
        message: "OTP verification required before signup." 
      });
    }

    // Check if a registered user already exists with this email/phone
    const existingUser = await User.findOne({
      $or: [{ email }, { phone }],
      password: { $ne: "TEMP" } // Exclude temp users
    });

    if (existingUser && existingUser._id.toString() !== otpVerifiedUser._id.toString()) {
      return res.status(409).json({ 
        success: false, 
        message: "A registered user already exists with this email/phone." 
      });
    }

    // Convert temp user to permanent user
    otpVerifiedUser.name = name;
    otpVerifiedUser.email = email || otpVerifiedUser.email;
    otpVerifiedUser.phone = phone || otpVerifiedUser.phone;
    otpVerifiedUser.password = password;
    otpVerifiedUser.role = roleType;
    otpVerifiedUser.emailVerified = true;
    otpVerifiedUser.phoneVerified = Boolean(phone);
    otpVerifiedUser.otpVerified = false; // Reset after use
    
    // Add student-specific fields
    if (roleType === "student") {
      if (batchYear) otpVerifiedUser.studentData.batchYear = batchYear;
      if (branch) otpVerifiedUser.studentData.branch = branch;
    }
    
    await otpVerifiedUser.save();

    // Generate JWT token
    const token = generateToken(otpVerifiedUser);

    return res.status(201).json({
      success: true,
      message: `${roleType} signup successful.`,
      token,
      user: {
        id: otpVerifiedUser._id,
        name: otpVerifiedUser.name,
        email: otpVerifiedUser.email,
        role: otpVerifiedUser.role
      }
    });

  } catch (err) {
    console.error("🔥 createUser error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Internal server error during signup." 
    });
  }
};

/* --------------------------------------------------
   Exported signup functions
-------------------------------------------------- */
export const signupStudent = async (req, res) => createUser(req, res, "student");
export const signupTeacher = async (req, res) => createUser(req, res, "teacher");
export const signupAdmin = async (req, res) => createUser(req, res, "admin");

/* --------------------------------------------------
   Signin (existing users)
-------------------------------------------------- */
export const signin = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: "Email and password required." 
      });
    }

    const user = await User.findOne({ email });
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: "Invalid email or password." 
      });
    }

    // Block signin for TEMP accounts
    if (user.password === "TEMP") {
      return res.status(403).json({ 
        success: false, 
        message: "Please complete OTP verification and signup first." 
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    
    if (!isPasswordValid) {
      return res.status(401).json({ 
        success: false, 
        message: "Invalid email or password." 
      });
    }

    const token = generateToken(user);
    
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: { 
        id: user._id, 
        name: user.name, 
        role: user.role, 
        email: user.email 
      }
    });

  } catch (err) {
    console.error("🔥 signin error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Internal server error during signin." 
    });
  }
};