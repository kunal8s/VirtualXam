import express from "express";
import { getStudentTests } from "../controllers/student.controller.js";

const router = express.Router();

// Get tests assigned to student
router.get("/tests/:studentId", getStudentTests);
router.get("/tests", getStudentTests); // Also support query param

export default router;


