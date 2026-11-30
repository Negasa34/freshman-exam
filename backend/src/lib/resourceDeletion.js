const fs = require("fs/promises");
const path = require("path");

const uploadRoot = path.resolve(__dirname, "../../uploads");
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const storedFilenamePattern = /^\d+-\d+\.pdf$/;

class ResourceDeletionError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

function resolveStoredFile(fileUrl, kind, examType) {
  if (!fileUrl && kind === "note") {
    return null;
  }

  const folders = {
    module: "/uploads/modules/",
    note: "/uploads/notes/",
    MID: "/uploads/exams/mid/",
    FINAL: "/uploads/exams/final/",
  };
  const expectedFolder =
    kind === "exam" ? folders[examType] : folders[kind];

  if (
    !expectedFolder ||
    typeof fileUrl !== "string" ||
    !fileUrl.startsWith(expectedFolder)
  ) {
    throw new ResourceDeletionError(
      "The resource file path is invalid; the resource was not deleted.",
      409
    );
  }

  const filename = fileUrl.slice(expectedFolder.length);
  if (
    !storedFilenamePattern.test(filename) ||
    filename.includes("/") ||
    filename.includes("\\")
  ) {
    throw new ResourceDeletionError(
      "The resource file path is invalid; the resource was not deleted.",
      409
    );
  }

  const directory = path.resolve(
    uploadRoot,
    expectedFolder.slice("/uploads/".length, -1)
  );
  const filePath = path.resolve(directory, filename);
  if (path.dirname(filePath) !== directory) {
    throw new ResourceDeletionError(
      "The resource file path is invalid; the resource was not deleted.",
      409
    );
  }

  return { directory, filePath };
}

function isWithinDirectory(parent, child) {
  const relativePath = path.relative(parent, child);
  return (
    relativePath === "" ||
    (!relativePath.startsWith(`..${path.sep}`) &&
      relativePath !== ".." &&
      !path.isAbsolute(relativePath))
  );
}

async function removeStoredFile({ directory, filePath }) {
  let realUploadRoot;
  let realDirectory;

  try {
    realUploadRoot = await fs.realpath(uploadRoot);
    realDirectory = await fs.realpath(directory);
  } catch (error) {
    if (error.code === "ENOENT") {
      return { deleted: false, missing: true };
    }
    throw error;
  }

  if (!isWithinDirectory(realUploadRoot, realDirectory)) {
    throw new Error("Upload directory resolved outside the upload root.");
  }

  const file = await fs.lstat(filePath).catch((error) => {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  });

  if (!file) {
    return { deleted: false, missing: true };
  }

  if (!file.isFile() || file.isSymbolicLink()) {
    throw new Error("The stored resource is not a regular file.");
  }

  await fs.unlink(filePath);
  return { deleted: true, missing: false };
}

async function deleteResource({ model, id, kind, notFoundMessage }) {
  if (!uuidPattern.test(id || "")) {
    throw new ResourceDeletionError("Invalid resource ID.", 400);
  }

  const resource = await model.findUnique({ where: { id } });
  if (!resource) {
    throw new ResourceDeletionError(notFoundMessage, 404);
  }

  const storedFile = resolveStoredFile(
    resource.fileUrl,
    kind,
    resource.type
  );

  await model.delete({ where: { id } });

  if (!storedFile) {
    return { fileDeleted: false, warning: null };
  }

  try {
    const result = await removeStoredFile(storedFile);
    if (result.missing) {
      console.warn(
        `Resource ${id} was deleted, but its PDF was already missing.`
      );
      return {
        fileDeleted: false,
        warning: "The resource was deleted, but its PDF file was already missing.",
      };
    }

    return { fileDeleted: result.deleted, warning: null };
  } catch (error) {
    console.error(
      `Resource ${id} was deleted, but its PDF could not be removed:`,
      error
    );
    return {
      fileDeleted: false,
      warning:
        "The resource was deleted, but its PDF could not be removed from storage.",
    };
  }
}

module.exports = {
  deleteResource,
  ResourceDeletionError,
};
