const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const uploadReceipt = require("../middleware/receiptUploadMiddleware");

const {
  createPaymentRequest,
  getPaymentConfig,
  getPaymentStatus,
  getPaymentHistory,
  getPaymentReceipt,
} = require("../controllers/paymentController");

const router = express.Router();

router.get("/config", authMiddleware, getPaymentConfig);
router.post("/request", authMiddleware, uploadReceipt, createPaymentRequest);
router.get("/status", authMiddleware, getPaymentStatus);
router.get("/history", authMiddleware, getPaymentHistory);
router.get("/:paymentId/receipt", authMiddleware, getPaymentReceipt);

module.exports = router;