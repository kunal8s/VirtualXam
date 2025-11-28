import express from "express";
import { getTestForStudent, submitTestAnswers, reportViolation } from "../controllers/test.controller.js";

const router = express.Router();

// Get test with questions for student
router.get("/:testId/start", getTestForStudent);

// Report violation
router.post("/:testId/violation", reportViolation);

// Submit test answers
router.post("/:testId/submit", submitTestAnswers);

export default router;


