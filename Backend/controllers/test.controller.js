import mongoose from "mongoose";
import Test from "../models/Test.model.js";
import Question from "../models/Question.model.js";
import ExamSession from "../models/ExamSession.model.js";

/* --------------------------------------------------
   Get test with questions for student
-------------------------------------------------- */
export const getTestForStudent = async (req, res) => {
  try {
    const { testId } = req.params;
    const studentId = req.query.studentId || req.user?.id;

    if (!testId || !studentId) {
      return res.status(400).json({
        success: false,
        message: "Test ID and Student ID are required."
      });
    }

    // Convert to ObjectId if string
    let testObjectId, studentObjectId;
    try {
      testObjectId = mongoose.Types.ObjectId.isValid(testId) 
        ? new mongoose.Types.ObjectId(testId) 
        : testId;
      studentObjectId = mongoose.Types.ObjectId.isValid(studentId)
        ? new mongoose.Types.ObjectId(studentId)
        : studentId;
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID format."
      });
    }

    // Get full test details
    const fullTest = await Test.findById(testObjectId).lean();

    if (!fullTest) {
      return res.status(404).json({
        success: false,
        message: "Test not found."
      });
    }

    // Check if student is assigned to this test
    const isAssigned = fullTest.assignedStudents.some(id => 
      id.toString() === studentObjectId.toString()
    );

    if (!isAssigned) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this test."
      });
    }

    // Check if test is published
    if (!fullTest.published) {
      return res.status(403).json({
        success: false,
        message: "This test is not available yet."
      });
    }

    // Check if test has started
    const now = new Date();
    if (new Date(fullTest.startAt) > now) {
      return res.status(403).json({
        success: false,
        message: "Test has not started yet.",
        startAt: fullTest.startAt
      });
    }

    // Check if student already has an active session
    const existingSession = await ExamSession.findOne({
      testId: testObjectId,
      studentId: studentObjectId,
      submittedAt: null
    });

    if (existingSession) {
      return res.status(400).json({
        success: false,
        message: "You already have an active session for this test."
      });
    }

    // Create new exam session
    const examSession = new ExamSession({
      testId: testObjectId,
      studentId: studentObjectId,
      startedAt: new Date()
    });
    await examSession.save();

    // Get questions (randomize if needed)
    let questions = await Question.find({ testId: testObjectId })
      .select("questionNumber questionText options marks")
      .sort({ questionNumber: 1 })
      .lean();

    // Store original question numbers for answer mapping
    const questionMapping = questions.map((q, idx) => ({
      originalNumber: q.questionNumber,
      displayNumber: idx + 1
    }));

    // Randomize questions if test requires it
    if (fullTest.randomizeQuestions) {
      questions = questions.sort(() => Math.random() - 0.5);
      // Update question numbers after randomization
      questions = questions.map((q, idx) => ({
        ...q,
        questionNumber: idx + 1
      }));
    }

    // Randomize options if test requires it
    if (fullTest.randomizeOptions) {
      questions = questions.map(q => {
        const shuffledOptions = [...q.options].sort(() => Math.random() - 0.5);
        // Map correct option to new position
        const originalCorrect = q.correctOption;
        const newCorrectIndex = shuffledOptions.findIndex(opt => 
          opt.optionId === originalCorrect
        );
        return { 
          ...q, 
          options: shuffledOptions,
          correctOption: shuffledOptions[newCorrectIndex]?.optionId || originalCorrect
        };
      });
    }

    // Remove correct answers from response (don't send correctOption to student)
    const questionsForStudent = questions.map(q => ({
      questionNumber: q.questionNumber,
      questionText: q.questionText,
      options: q.options.map(opt => ({
        optionId: opt.optionId,
        text: opt.text
      })),
      marks: q.marks
    }));

    return res.status(200).json({
      success: true,
      test: {
        id: fullTest._id,
        title: fullTest.title,
        description: fullTest.description,
        durationMinutes: fullTest.durationMinutes,
        totalQuestions: fullTest.totalQuestions,
        totalMarks: fullTest.totalMarks,
        startAt: fullTest.startAt,
        endAt: fullTest.endAt
      },
      questions: questionsForStudent
    });
  } catch (err) {
    console.error("🔥 getTestForStudent error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch test."
    });
  }
};

/* --------------------------------------------------
   Submit test answers
-------------------------------------------------- */
/* --------------------------------------------------
   Report violation
-------------------------------------------------- */
export const reportViolation = async (req, res) => {
  try {
    const { testId } = req.params;
    const { studentId, violation } = req.body;

    if (!testId || !studentId || !violation) {
      return res.status(400).json({
        success: false,
        message: "Test ID, Student ID, and violation data are required."
      });
    }

    const testObjectId = mongoose.Types.ObjectId.isValid(testId)
      ? new mongoose.Types.ObjectId(testId)
      : testId;
    const studentObjectId = mongoose.Types.ObjectId.isValid(studentId)
      ? new mongoose.Types.ObjectId(studentId)
      : studentId;

    // Update exam session with violation
    const examSession = await ExamSession.findOneAndUpdate(
      { testId: testObjectId, studentId: studentObjectId, submittedAt: null },
      {
        $push: {
          violations: {
            count: violation.count,
            type: violation.type,
            timestamp: new Date(violation.timestamp || Date.now()),
            details: violation
          }
        },
        $set: {
          violationCount: violation.count
        }
      },
      { new: true }
    );

    if (!examSession) {
      return res.status(404).json({
        success: false,
        message: "Active exam session not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Violation reported successfully.",
      violationCount: violation.count
    });
  } catch (err) {
    console.error("🔥 reportViolation error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to report violation."
    });
  }
};

/* --------------------------------------------------
   Submit test answers
-------------------------------------------------- */
export const submitTestAnswers = async (req, res) => {
  try {
    const { testId } = req.params;
    const { studentId, answers, timeSpent, violations } = req.body;

    if (!testId || !studentId || !answers) {
      return res.status(400).json({
        success: false,
        message: "Test ID, Student ID, and answers are required."
      });
    }

    // Convert to ObjectId
    const testObjectId = mongoose.Types.ObjectId.isValid(testId)
      ? new mongoose.Types.ObjectId(testId)
      : testId;
    const studentObjectId = mongoose.Types.ObjectId.isValid(studentId)
      ? new mongoose.Types.ObjectId(studentId)
      : studentId;

    // Get test and questions
    const test = await Test.findById(testObjectId);
    if (!test) {
      return res.status(404).json({
        success: false,
        message: "Test not found."
      });
    }

    const questions = await Question.find({ testId: testObjectId })
      .select("questionNumber correctOption marks")
      .lean();

    // Get questions with correct answers for scoring
    const questionsWithAnswers = await Question.find({ testId: testObjectId })
      .select("questionNumber correctOption marks")
      .lean();

    // Calculate score
    let totalScore = 0;
    let correctAnswers = 0;
    const questionResults = [];

    questionsWithAnswers.forEach(q => {
      const studentAnswer = answers[q.questionNumber];
      const isCorrect = studentAnswer === q.correctOption;
      
      if (isCorrect) {
        totalScore += q.marks;
        correctAnswers++;
      } else if (test.negativeMarking) {
        totalScore -= (test.negativeMarksValue || 0);
        if (totalScore < 0) totalScore = 0; // Don't allow negative scores
      }

      questionResults.push({
        questionNumber: q.questionNumber,
        correct: isCorrect,
        studentAnswer: studentAnswer || null,
        correctAnswer: q.correctOption,
        marks: isCorrect ? q.marks : (test.negativeMarking ? -(test.negativeMarksValue || 0) : 0)
      });
    });

    // Calculate violation count and auto-submit status
    const violationCount = violations && Array.isArray(violations) ? violations.length : 0;
    const autoSubmitted = violationCount >= 3;

    // Create or update exam session
    const examSession = await ExamSession.findOneAndUpdate(
      { testId: testObjectId, studentId: studentObjectId },
      {
        testId: testObjectId,
        studentId: studentObjectId,
        answers,
        score: totalScore,
        correctAnswers,
        totalQuestions: questionsWithAnswers.length,
        timeSpent: timeSpent || 0,
        submittedAt: new Date(),
        questionResults,
        violations: violations || [],
        violationCount: violationCount,
        autoSubmitted: autoSubmitted,
        autoSubmitReason: autoSubmitted ? 'maximum_violations' : null
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      message: "Test submitted successfully.",
      result: {
        score: totalScore,
        totalMarks: test.totalMarks,
        correctAnswers,
        totalQuestions: questions.length,
        submittedAt: examSession.submittedAt
      }
    });
  } catch (err) {
    console.error("🔥 submitTestAnswers error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to submit test."
    });
  }
};

