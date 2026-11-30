const prisma = require("../lib/prisma");
const path = require("path");
const fs = require("fs/promises");
const {
  deleteResource: deleteStoredResource,
  ResourceDeletionError,
} = require("../lib/resourceDeletion");

const uploadRoot = path.resolve(__dirname, "../../uploads");

function examWithContentUrl(exam) {
  const { fileUrl, ...publicExam } = exam;
  return {
    ...publicExam,
    isPremium: exam.type === "FINAL",
    contentUrl: `/api/exams/${encodeURIComponent(exam.id)}/content`,
  };
}

async function canAccessFinal(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: { isPremium: true, role: true },
  });
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return false;
  }
  if (!user.isPremium && user.role !== "ADMIN") {
    res.status(403).json({ message: "Premium lifetime access is required" });
    return false;
  }
  return true;
}

async function getExamsByCourse(req, res) {
  try {
    const { courseId } = req.params;

    const exams = await prisma.exam.findMany({
      where: { courseId },
      select: {
        id: true,
        title: true,
        type: true,
        isPremium: true,
        courseId: true,
        createdAt: true,
      },
      orderBy: [
        { type: "asc" },
      ],
    });

    return res.status(200).json({ exams: exams.map(examWithContentUrl) });
  } catch (error) {
    console.error("Get exams error:", error);
    return res.status(500).json({ message: "Server error" });
  }
}

async function getExamById(req, res) {
  try {
    const { id } = req.params;

    const exam = await prisma.exam.findUnique({
      where: { id },
    });

    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    if (exam.type === "FINAL" && !(await canAccessFinal(req, res))) {
      return;
    }

    return res.status(200).json({ exam: examWithContentUrl(exam) });
  } catch (error) {
    console.error("Get exam by ID error:", error);
    return res.status(500).json({ message: "Server error" });
  }
}

async function getExamContent(req, res) {
  try {
    const exam = await prisma.exam.findUnique({
      where: { id: req.params.id },
      select: { id: true, type: true, fileUrl: true },
    });
    if (!exam) return res.status(404).json({ message: "Exam not found" });

    if (exam.type === "FINAL" && !(await canAccessFinal(req, res))) return;

    const expectedFolder = exam.type === "FINAL" ? "final" : "mid";
    const match = /^\/uploads\/exams\/(final|mid)\/(\d+-\d+\.pdf)$/i.exec(exam.fileUrl || "");
    if (!match || match[1].toLowerCase() !== expectedFolder) {
      return res.status(404).json({ message: "Exam file not found" });
    }

    const filePath = path.resolve(uploadRoot, "exams", expectedFolder, match[2]);
    const directory = path.resolve(uploadRoot, "exams", expectedFolder);
    if (path.dirname(filePath) !== directory) {
      return res.status(404).json({ message: "Exam file not found" });
    }
    const file = await fs.stat(filePath).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (!file?.isFile()) return res.status(404).json({ message: "Exam file not found" });

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: "Exam file not found" });
    });
  } catch (error) {
    console.error("Get exam content error:", error);
    return res.status(500).json({ message: "Unable to load exam file" });
  }
}

async function createExam(req, res) {
  try {
    const { courseId } = req.params;
    const { title, type, isPremium, fileUrl } = req.body;

    if (!title || !type || !fileUrl) {
      return res.status(400).json({
        message: "Title, type and fileUrl are required",
      });
    }
    if (!["MID", "FINAL"].includes(type)) {
      return res.status(400).json({
        message: "Type must be MID or FINAL",
      });
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const exam = await prisma.exam.create({
      data: {
        title,
        type,
        isPremium: type === "FINAL" ? true : Boolean(isPremium),
        fileUrl,
        courseId,
      },
    });

    return res.status(201).json({
      message: "Exam created successfully",
      exam: examWithContentUrl(exam),
    });
  } catch (error) {
    console.error("Create exam error:", error);
    return res.status(500).json({ message: "Server error" });
  }
}

async function deleteExam(req, res) {
  try {
    const result = await deleteStoredResource({
      model: prisma.exam,
      id: req.params.id,
      kind: "exam",
      notFoundMessage: "Exam not found",
    });

    return res.status(200).json({
      message: "Exam deleted successfully",
      ...result,
    });
  } catch (error) {
    if (error instanceof ResourceDeletionError) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    console.error("Delete exam error:", error);
    return res.status(500).json({ message: "Unable to delete exam" });
  }
}

module.exports = {
  getExamsByCourse,
  getExamById,
  getExamContent,
  createExam,
  deleteExam,
};

