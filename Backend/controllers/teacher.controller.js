import mongoose from "mongoose";
import Test from "../models/Test.model.js";
import User from "../models/User.model.js";

/* --------------------------------------------------
   Get tests assigned to teacher
-------------------------------------------------- */
export const getTeacherTests = async (req, res) => {
  try {
    let teacherId = req.params.teacherId || req.query.teacherId || req.user?.id;
    
    if (!teacherId) {
      return res.status(400).json({
        success: false,
        message: "Teacher ID is required."
      });
    }

    // Convert to ObjectId if it's a string
    if (typeof teacherId === 'string' && mongoose.Types.ObjectId.isValid(teacherId)) {
      teacherId = new mongoose.Types.ObjectId(teacherId);
    } else if (typeof teacherId === 'string') {
      // If not a valid ObjectId, try to find user by email
      const user = await User.findOne({ email: teacherId, role: 'teacher' });
      if (user) {
        teacherId = user._id;
      } else {
        return res.status(404).json({
          success: false,
          message: "Teacher not found."
        });
      }
    }

    const tests = await Test.find({
      assignedTeachers: teacherId,
      published: true
    })
    .select("title description startAt endAt durationMinutes totalQuestions totalMarks createdAt")
    .populate({
      path: "assignedStudents",
      select: "name email"
    })
    .sort({ startAt: 1 })
    .lean();

    // Format response to include student count and names
    const formattedTests = tests.map(test => ({
      ...test,
      studentCount: test.assignedStudents?.length || 0,
      students: test.assignedStudents?.map(s => ({
        id: s._id,
        name: s.name,
        email: s.email
      })) || []
    }));

    return res.status(200).json({
      success: true,
      count: formattedTests.length,
      tests: formattedTests
    });
  } catch (err) {
    console.error("🔥 getTeacherTests error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch teacher tests."
    });
  }
};

/* --------------------------------------------------
   Get test details with students
-------------------------------------------------- */
export const getTestDetails = async (req, res) => {
  try {
    const { testId } = req.params;
    
    if (!testId) {
      return res.status(400).json({
        success: false,
        message: "Test ID is required."
      });
    }

    const test = await Test.findById(testId)
      .populate({
        path: "assignedStudents",
        select: "name email phone"
      })
      .populate({
        path: "assignedTeachers",
        select: "name email"
      })
      .populate({
        path: "createdBy",
        select: "name email"
      })
      .lean();

    if (!test) {
      return res.status(404).json({
        success: false,
        message: "Test not found."
      });
    }

    return res.status(200).json({
      success: true,
      test: {
        ...test,
        studentCount: test.assignedStudents?.length || 0,
        teacherCount: test.assignedTeachers?.length || 0,
        students: test.assignedStudents?.map(s => ({
          id: s._id,
          name: s.name,
          email: s.email,
          phone: s.phone
        })) || [],
        teachers: test.assignedTeachers?.map(t => ({
          id: t._id,
          name: t.name,
          email: t.email
        })) || []
      }
    });
  } catch (err) {
    console.error("🔥 getTestDetails error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch test details."
    });
  }
};

