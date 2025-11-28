import express from "express";
import { getTeacherTests, getTestDetails } from "../controllers/teacher.controller.js";

const router = express.Router();

// Get tests assigned to teacher
router.get("/tests/:teacherId", getTeacherTests);
router.get("/tests", getTeacherTests); // Also support query param

// Get test details with students
router.get("/test/:testId", getTestDetails);

export default router;


