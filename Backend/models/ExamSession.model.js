import mongoose from "mongoose";

const { Schema } = mongoose;

const examSessionSchema = new Schema({
  testId: {
    type: Schema.Types.ObjectId,
    ref: "Test",
    required: true,
    index: true
  },

  studentId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  answers: {
    type: Map,
    of: Number, // questionNumber -> optionId
    default: {}
  },

  score: {
    type: Number,
    default: 0
  },

  correctAnswers: {
    type: Number,
    default: 0
  },

  totalQuestions: {
    type: Number,
    default: 0
  },

  timeSpent: {
    type: Number, // in seconds
    default: 0
  },

  startedAt: {
    type: Date,
    default: Date.now
  },

  submittedAt: {
    type: Date,
    default: null
  },

  questionResults: [{
    questionNumber: Number,
    correct: Boolean,
    studentAnswer: Number,
    correctAnswer: Number,
    marks: Number
  }],

  // Proctoring flags
  flags: [{
    type: String,
    timestamp: Date,
    reason: String
  }],

  warnings: [{
    type: String,
    timestamp: Date,
    message: String
  }],

  // Violations tracking
  violations: [{
    count: Number,
    type: String, // 'esc', 'fullscreen-exit', 'tab-switch', 'window-blur', 'devtools-shortcut'
    timestamp: Date,
    details: Schema.Types.Mixed
  }],

  violationCount: {
    type: Number,
    default: 0
  },

  autoSubmitted: {
    type: Boolean,
    default: false
  },

  autoSubmitReason: {
    type: String,
    default: null
  }

}, { timestamps: true });

// Indexes
examSessionSchema.index({ testId: 1, studentId: 1 }, { unique: true });
examSessionSchema.index({ studentId: 1 });
examSessionSchema.index({ submittedAt: 1 });

export default mongoose.model("ExamSession", examSessionSchema);


