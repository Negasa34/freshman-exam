const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const receiptDirectory = path.join(__dirname, "../../uploads/private-receipts");
const allowedTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, callback) => {
      fs.mkdir(receiptDirectory, { recursive: true }, (error) => {
        callback(error, receiptDirectory);
      });
    },
    filename: (req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      callback(null, `${crypto.randomUUID()}${extension}`);
    },
  }),
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedTypes[extension] !== file.mimetype) {
      return callback(new Error("Receipt must be a JPEG, PNG, or WebP image"));
    }
    callback(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

function uploadReceipt(req, res, next) {
  upload.single("receipt")(req, res, (error) => {
    if (!error) return next();
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(tooLarge ? 413 : 400).json({
      message: tooLarge
        ? "Receipt image must be 5 MB or smaller"
        : "Receipt must be a JPEG, PNG, or WebP image",
    });
  });
}

module.exports = uploadReceipt;