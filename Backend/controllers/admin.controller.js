import mongoose from "mongoose";
import User from "../models/User.model.js";
import Test from "../models/Test.model.js";
import Question from "../models/Question.model.js";

/* --------------------------------------------------
   Get all students (real-time)
-------------------------------------------------- */
export const getAllStudents = async (req, res) => {
  try {
    const students = await User.find({ 
      role: "student",
      password: { $ne: "TEMP" } // Exclude temp users
    })
    .select("name email phone createdAt")
    .sort({ createdAt: -1 })
    .lean();

    return res.status(200).json({
      success: true,
      count: students.length,
      students
    });
  } catch (err) {
    console.error("🔥 getAllStudents error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch students."
    });
  }
};

/* --------------------------------------------------
   Get all teachers (real-time)
-------------------------------------------------- */
export const getAllTeachers = async (req, res) => {
  try {
    const teachers = await User.find({ 
      role: "teacher",
      password: { $ne: "TEMP" } // Exclude temp users
    })
    .select("name email phone createdAt")
    .sort({ createdAt: -1 })
    .lean();

    return res.status(200).json({
      success: true,
      count: teachers.length,
      teachers
    });
  } catch (err) {
    console.error("🔥 getAllTeachers error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch teachers."
    });
  }
};

/* --------------------------------------------------
   Create Test
-------------------------------------------------- */
export const createTest = async (req, res) => {
  try {
    const {
      title,
      description,
      startAt,
      endAt,
      durationMinutes,
      assignedStudents,
      assignedTeachers,
      questions,
      published = false
    } = req.body;

    // Validation
    if (!title || !startAt || !durationMinutes) {
      return res.status(400).json({
        success: false,
        message: "Title, startAt, and durationMinutes are required."
      });
    }

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one question is required."
      });
    }

    // Get or create admin user for createdBy
    let adminUser = await User.findOne({ email: "kunalsharmakunu09@gmail.com", role: "admin" });
    if (!adminUser) {
      // Create admin user if doesn't exist
      adminUser = new User({
        name: "Admin",
        email: "kunalsharmakunu09@gmail.com",
        password: "TEMP", // Will be set properly if needed
        role: "admin",
        emailVerified: true
      });
      await adminUser.save();
    }

    // Validate and parse dates
    const startDate = new Date(startAt);
    if (isNaN(startDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date format."
      });
    }

    let endDate = null;
    if (endAt && endAt.trim() !== '') {
      endDate = new Date(endAt);
      if (isNaN(endDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid end date format."
        });
      }
      if (endDate <= startDate) {
        return res.status(400).json({
          success: false,
          message: "End date must be after start date."
        });
      }
    }

    // Create test
    const test = new Test({
      title,
      description: description || "",
      startAt: startDate,
      endAt: endDate,
      durationMinutes,
      assignedStudents: assignedStudents || [],
      assignedTeachers: assignedTeachers || [],
      createdBy: adminUser._id, // Use admin user ObjectId
      published,
      totalQuestions: questions.length,
      totalMarks: questions.reduce((sum, q) => sum + (q.marks || 1), 0)
    });

    await test.save();

    // Validate and create questions
    const validationErrors = {};
    
    questions.forEach((q, index) => {
      const questionNum = index + 1;
      if (!q.questionText || q.questionText.trim() === '') {
        validationErrors[`question_${questionNum}`] = `Question ${questionNum}: Question text is required`;
      }
      if (!q.options || !Array.isArray(q.options) || q.options.length < 2) {
        validationErrors[`question_${questionNum}_options`] = `Question ${questionNum}: At least 2 options are required`;
      }
      if (!q.correctOption || q.correctOption < 1 || q.correctOption > (q.options?.length || 0)) {
        validationErrors[`question_${questionNum}_correct`] = `Question ${questionNum}: Invalid correct option`;
      }
    });

    if (Object.keys(validationErrors).length > 0) {
      return res.status(400).json({
        success: false,
        message: "Question validation failed",
        errors: validationErrors
      });
    }

    // Create questions
    const questionPromises = questions.map((q, index) => {
      // Ensure options have optionId
      const optionsWithIds = q.options.map((opt, optIdx) => ({
        optionId: typeof opt === 'object' ? (opt.optionId || optIdx + 1) : optIdx + 1,
        text: typeof opt === 'object' ? (opt.text || opt) : opt
      }));

      return new Question({
        testId: test._id,
        questionNumber: index + 1,
        questionText: q.questionText.trim(),
        options: optionsWithIds,
        correctOption: q.correctOption,
        marks: q.marks || 1,
        explanation: q.explanation || null,
        createdBy: adminUser._id // Use admin user ObjectId
      }).save();
    });

    await Promise.all(questionPromises);

    return res.status(201).json({
      success: true,
      message: "Test created successfully.",
      test: {
        id: test._id,
        title: test.title,
        totalQuestions: test.totalQuestions,
        totalMarks: test.totalMarks
      }
    });
  } catch (err) {
    console.error("🔥 createTest error:", err);
    
    // Handle Mongoose validation errors
    if (err.name === 'ValidationError') {
      const validationErrors = {};
      Object.keys(err.errors || {}).forEach(key => {
        validationErrors[key] = err.errors[key].message;
      });
      
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validationErrors
      });
    }
    
    // Handle other errors
    return res.status(500).json({
      success: false,
      message: err.message || "Failed to create test.",
      error: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
};

/* --------------------------------------------------
   Upload Questions from JSON
-------------------------------------------------- */
export const uploadQuestionsFromJSON = async (req, res) => {
  try {
    const { questions, testId } = req.body;

    if (!questions || !Array.isArray(questions)) {
      return res.status(400).json({
        success: false,
        message: "Invalid JSON format. Expected an array of questions."
      });
    }

    // Validate and format questions
    const formattedQuestions = questions.map((q, index) => {
      if (!q.questionText || !q.options || q.options.length < 2) {
        throw new Error(`Question ${index + 1} is invalid.`);
      }

      const optionsWithIds = q.options.map((opt, optIdx) => ({
        optionId: typeof opt === 'string' ? optIdx + 1 : (opt.optionId || optIdx + 1),
        text: typeof opt === 'string' ? opt : (opt.text || opt)
      }));

      return {
        questionText: q.questionText,
        options: optionsWithIds,
        correctOption: q.correctOption,
        marks: q.marks || 1,
        explanation: q.explanation || null
      };
    });

    return res.status(200).json({
      success: true,
      message: "Questions parsed successfully.",
      questions: formattedQuestions,
      count: formattedQuestions.length
    });
  } catch (err) {
    console.error("🔥 uploadQuestionsFromJSON error:", err);
    return res.status(400).json({
      success: false,
      message: err.message || "Failed to parse JSON questions."
    });
  }
};

