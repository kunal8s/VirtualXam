// backend/routes/auth.routes.js

import express from "express";
import {
  signupStudent,
  signupTeacher,
  signupAdmin,
  signin,
  sendOtp,
  verifyOtp
} from "../controllers/auth.controller.js";

const router = express.Router();

/* --------------------------------------------------
   OTP ROUTES (Email / Phone)
   Production-Level Structure
-------------------------------------------------- */

// Send OTP to email or phone
router.post("/send-otp", sendOtp);

// Verify OTP
router.post("/verify-otp", verifyOtp);

/* --------------------------------------------------
   AUTH ROUTES (Signup + Signin)
   Clean, Scalable & Production-Ready
-------------------------------------------------- */

// Student Signup
router.post("/signup-student", signupStudent);

// Teacher Signup
router.post("/signup-teacher", signupTeacher);

// Admin Signup
router.post("/signup-admin", signupAdmin);

// Signin (for all roles)
router.post("/signin", signin);


/* --------------------------------------------------
   DEFAULT EXPORT
-------------------------------------------------- */
export default router;
