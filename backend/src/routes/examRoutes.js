const express = require("express");
const path = require("path");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const uploadPdf = require("../middleware/uploadMiddleware");

const {
  getExamsByCourse,
  getExamById,
  getExamContent,
  createExam,
  deleteExam,
} = require("../controllers/examController");

const router = express.Router();

router.get("/course/:courseId", getExamsByCourse);
router.get("/:id/content", authMiddleware, getExamContent);
router.get("/:id", authMiddleware, getExamById);
router.delete("/:id", authMiddleware, adminMiddleware, deleteExam);

router.post(
  "/course/:courseId",
  authMiddleware,
  adminMiddleware,
  uploadPdf.single("pdf"),
  (req, res, next) => {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload a PDF file",
      });
    }

    const folder = req.body.type === "FINAL" ? "final" : "mid";
    req.body.fileUrl = `/uploads/exams/${folder}/${path.basename(req.file.path)}`;
    next();
  },
  createExam
);

module.exports = router;
