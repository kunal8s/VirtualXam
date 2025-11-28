// server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import connectDB from "./config/db.js";

// Routes
import authRoutes from "./routes/auth.routes.js";

dotenv.config();

// Initialize Express
const app = express();

// Connect MongoDB
connectDB();

/* -------------------------------------
   Middlewares
-------------------------------------- */
app.use(cors({
    origin: "*",        // You can restrict to frontend URL later
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));

app.use(express.json({ limit: "10mb" }));
app.use(morgan("dev"));  // Logs incoming requests

/* -------------------------------------
   API Routes
-------------------------------------- */
app.use("/api/auth", authRoutes);

/* -------------------------------------
   Health Check Route
-------------------------------------- */
app.get("/", (req, res) => {
    res.status(200).json({
        status: "OK",
        message: "Virtual Exam Hall Backend Running...",
        timestamp: new Date().toISOString()
    });
});

/* -------------------------------------
   Global Error Handler (Production-safe)
-------------------------------------- */
app.use((err, req, res, next) => {
    console.error("🔥 Server Error:", err);

    return res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Internal Server Error",
    });
});

/* -------------------------------------
   Start Server
-------------------------------------- */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
