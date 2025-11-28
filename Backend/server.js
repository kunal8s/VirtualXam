// server.js
import dotenv from "dotenv";
// Load environment variables FIRST
dotenv.config();

import express from "express";
import cors from "cors";
import morgan from "morgan";
import connectDB from "./config/db.js";

// Routes
import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import studentRoutes from "./routes/student.routes.js";
import teacherRoutes from "./routes/teacher.routes.js";
import testRoutes from "./routes/test.routes.js";

// Initialize Express
const app = express();

// Connect MongoDB
connectDB();

/* -------------------------------------
   Middlewares
-------------------------------------- */
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

/* -------------------------------------
   API Routes
-------------------------------------- */
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/test", testRoutes);

/* -------------------------------------
   Health Check Route
-------------------------------------- */
app.get("/", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Virtual Exam Hall Backend Running...",
    timestamp: new Date().toISOString(),
    version: "1.0.0"
  });
});

/* -------------------------------------
   Test Email Route
-------------------------------------- */
app.get("/test-email", async (req, res) => {
  try {
    const { sendOtpEmail } = await import("./services/email.service.js");
    await sendOtpEmail("kunalsharmakunu09@gmail.com", "123456");
    res.json({ 
      success: true, 
      message: "Test email sent successfully" 
    });
  } catch (error) {
    console.error("Test email error:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/* -------------------------------------
   Global Error Handler
-------------------------------------- */
app.use((err, req, res, next) => {
  console.error("🔥 Server Error:", err);
  return res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

/* -------------------------------------
   404 Handler - FIXED SYNTAX
-------------------------------------- */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});

/* -------------------------------------
   Start Server
-------------------------------------- */
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📧 Email Config:`, {
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    user: process.env.EMAIL_USER,
    from: process.env.EMAIL_FROM
  });
});

// Initialize Socket.IO
import { initializeSocket } from './socket.js';
const io = initializeSocket(server);
console.log('🔌 WebSocket server initialized');