// backend/models/Test.model.js
import mongoose from "mongoose";

const { Schema } = mongoose;

const testSchema = new Schema({
  /* ------------------------------------------
      BASIC DETAILS
  ------------------------------------------- */
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },

  description: {
    type: String,
    default: "",
    maxlength: 2000
  },

  /* ------------------------------------------
      SCHEDULING / TIMING
  ------------------------------------------- */
  startAt: {
    type: Date,
    required: true,
    index: true
  },

  endAt: {
    type: Date
  },

  durationMinutes: {
    type: Number,
    required: true,
    min: 1,
    max: 300 // up to 5 hours
  },

  /* ------------------------------------------
      CONTROL & SECURITY
  ------------------------------------------- */
  published: {
    type: Boolean,
    default: false,
    index: true
  },

  randomizeQuestions: {
    type: Boolean,
    default: false
  },

  randomizeOptions: {
    type: Boolean,
    default: false
  },

  allowTabChange: {
    type: Boolean,
    default: false
  },

  autoSubmitOnLeave: {
    type: Boolean,
    default: true
  },

  maxAttempts: {
    type: Number,
    default: 1,
    min: 1,
    max: 5
  },

  negativeMarking: {
    type: Boolean,
    default: false
  },

  negativeMarksValue: {
    type: Number,
    default: 0,
    min: 0
  },

  /* ------------------------------------------
      PARTICIPATION
  ------------------------------------------- */
  assignedStudents: [{
    type: Schema.Types.ObjectId,
    ref: "User",
    index: true
  }],

  assignedTeachers: [{
    type: Schema.Types.ObjectId,
    ref: "User",
    index: true
  }],

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  /* ------------------------------------------
      TEST META
  ------------------------------------------- */
  totalQuestions: {
    type: Number,
    default: 0
  },

  totalMarks: {
    type: Number,
    default: 0
  },

  tags: [{ type: String, trim: true }],

  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

/* ---------------------------------------------------
   INDEXES FOR HIGH PERFORMANCE
---------------------------------------------------- */
testSchema.index({ startAt: 1, published: 1 });
testSchema.index({ createdBy: 1 });
testSchema.index({ assignedStudents: 1 });
testSchema.index({ assignedTeachers: 1 });

/* ---------------------------------------------------
   PRE-SAVE VALIDATIONS
---------------------------------------------------- */

// ensure endAt is greater than startAt
testSchema.pre("save", function (next) {
  if (this.endAt && this.endAt <= this.startAt) {
    return next(new Error("endAt must be greater than startAt"));
  }
  next();
});

// Ensure negative marking value only if enabled
testSchema.pre("save", function (next) {
  if (!this.negativeMarking) {
    this.negativeMarksValue = 0;
  }
  next();
});

/* ---------------------------------------------------
   INSTANCE METHODS (OPTIONAL)
---------------------------------------------------- */

testSchema.methods.isActive = function () {
  const now = new Date();
  return now >= this.startAt && now <= this.endAt;
};

testSchema.methods.isUpcoming = function () {
  const now = new Date();
  return this.startAt > now;
};

/* ---------------------------------------------------
   STATIC HELPERS (Useful)
---------------------------------------------------- */

testSchema.statics.getUpcomingTests = function (userId, role, daysAhead = 15) {
  const now = new Date();
  const upperLimit = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

  const query = {
    published: true,
    startAt: { $gte: now, $lte: upperLimit }
  };

  if (role === "student") {
    query.assignedStudents = userId;
  } else if (role === "teacher") {
    query.assignedTeachers = userId;
  }

  return this.find(query)
    .sort({ startAt: 1 })
    .limit(100)
    .lean();
};

export default mongoose.model("Test", testSchema);
