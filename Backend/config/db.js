// backend/config/db.js
import mongoose from "mongoose";

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);

        console.log(`📦 MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error("❌ MongoDB Connection Failed:", error.message);
        process.exit(1);  // Stop server if DB fails
    }
};

// Handle unexpected errors (production standard)
mongoose.connection.on("error", (err) => {
    console.error("🔥 MongoDB Error:", err.message);
});

// Optional: Log when disconnected
mongoose.connection.on("disconnected", () => {
    console.log("⚠️ MongoDB Disconnected");
});

export default connectDB;
