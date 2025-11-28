import mongoose from "mongoose";
import Test from "../models/Test.model.js";
import User from "../models/User.model.js";

/* --------------------------------------------------
   Get tests assigned to student
-------------------------------------------------- */
export const getStudentTests = async (req, res) => {
  try {
    let studentId = req.params.studentId || req.query.studentId || req.user?.id;
    
    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "Student ID is required."
      });
    }

    // Convert to ObjectId if it's a string
    if (typeof studentId === 'string' && mongoose.Types.ObjectId.isValid(studentId)) {
      studentId = new mongoose.Types.ObjectId(studentId);
    } else if (typeof studentId === 'string') {
      // If not a valid ObjectId, try to find user by email
      const user = await User.findOne({ email: studentId, role: 'student' });
      if (user) {
        studentId = user._id;
      } else {
        return res.status(404).json({
          success: false,
          message: "Student not found."
        });
      }
    }

    const tests = await Test.find({
      assignedStudents: studentId,
      published: true
    })
    .select("title description startAt endAt durationMinutes totalQuestions totalMarks createdAt")
    .sort({ startAt: 1 })
    .lean();

    return res.status(200).json({
      success: true,
      count: tests.length,
      tests
    });
  } catch (err) {
    console.error("🔥 getStudentTests error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student tests."
    });
  }
};

