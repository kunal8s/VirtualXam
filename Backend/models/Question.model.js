// backend/models/Question.model.js
import mongoose from "mongoose";

const { Schema } = mongoose;

const optionSchema = new Schema({
  optionId: {
    type: Number,
    required: true
  },
  text: {
    type: String,
    required: true,
    trim: true
  }
}, { _id: false });

const questionSchema = new Schema({
  testId: {
    type: Schema.Types.ObjectId,
    ref: "Test",
    required: true,
    index: true
  },

  questionNumber: {
    type: Number,
    required: true,
    min: 1
  },

  questionText: {
    type: String,
    required: true,
    trim: true
  },

  // Dynamic options for MCQ (minimum 2, can have more)
  options: {
    type: [optionSchema],
    validate: {
      validator: function (val) {
        return val.length >= 2;          // must have at least 2 options
      },
      message: "MCQ must have at least 2 options."
    },
    required: true
  },

  // Correct answer (optionId from options array)
  correctOption: {
    type: Number,
    required: true
  },

  marks: {
    type: Number,
    default: 1,
    min: 1
  },

  explanation: {
    type: String,
    default: null,
    trim: true
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Efficient Query Indexes
questionSchema.index({ testId: 1, questionNumber: 1 }, { unique: true });
questionSchema.index({ createdBy: 1 });

export default mongoose.model("Question", questionSchema);
