
const prisma = require("../lib/prisma");
const {
  deleteResource: deleteStoredResource,
  ResourceDeletionError,
} = require("../lib/resourceDeletion");

async function getNotesByCourse(req, res) {
  try {
    const { courseId } = req.params;

    const notes = await prisma.note.findMany({
      where: {
        courseId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      notes,
    });
  } catch (error) {
    console.error("Get notes error:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
}

async function getNoteById(req, res) {
  try {
    const { id } = req.params;

    const note = await prisma.note.findUnique({
      where: {
        id,
      },
    });

    if (!note) {
      return res.status(404).json({
        message: "Note not found",
      });
    }

    return res.status(200).json({
      note,
    });
  } catch (error) {
    console.error("Get note by ID error:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
}

async function createNote(req, res) {
  try {
    const { courseId } = req.params;
    const { title, content, fileUrl } = req.body;

    if (!title || (!content && !fileUrl)) {
      return res.status(400).json({
        message: "Title and PDF file are required",
      });
    }

    const course = await prisma.course.findUnique({
      where: {
        id: courseId,
      },
    });

    if (!course) {
      return res.status(404).json({
        message: "Course not found",
      });
    }

    const note = await prisma.note.create({
      data: {
        title,
        content: content || "",
        fileUrl: fileUrl || null,
        courseId,
      },
    });

    return res.status(201).json({
      message: "Note created successfully",
      note,
    });
  } catch (error) {
    console.error("Create note error:", error);

    return res.status(500).json({
      message: "Server error",
    });
  }
}

async function deleteNote(req, res) {
  try {
    const result = await deleteStoredResource({
      model: prisma.note,
      id: req.params.id,
      kind: "note",
      notFoundMessage: "Note not found",
    });

    return res.status(200).json({
      message: "Note deleted successfully",
      ...result,
    });
  } catch (error) {
    if (error instanceof ResourceDeletionError) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    console.error("Delete note error:", error);
    return res.status(500).json({ message: "Unable to delete note" });
  }
}

module.exports = {
  getNotesByCourse,
  getNoteById,
  createNote,
  deleteNote,
};
