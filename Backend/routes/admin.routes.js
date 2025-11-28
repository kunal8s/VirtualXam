import express from "express";
import {
  getAllStudents,
  getAllTeachers,
  createTest,
  uploadQuestionsFromJSON
} from "../controllers/admin.controller.js";

const router = express.Router();

// Get all students
router.get("/students", getAllStudents);

// Get all teachers
router.get("/teachers", getAllTeachers);

// Create test
router.post("/tests", createTest);

// Upload questions from JSON
router.post("/questions/upload-json", uploadQuestionsFromJSON);

export default router;


