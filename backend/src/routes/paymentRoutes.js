const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const {
  getPaymentStatus,
} = require("../controllers/paymentController");

const router = express.Router();

router.get("/status", authMiddleware, getPaymentStatus);

module.exports = router;