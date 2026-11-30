const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const {
  listPayments,
  getPayment,
  approvePayment,
  rejectPayment,
} = require("../controllers/adminPaymentController");

const router = express.Router();

router.use(authMiddleware, adminMiddleware);
router.get("/", listPayments);
router.get("/:paymentId", getPayment);
router.patch("/:paymentId/approve", approvePayment);
router.patch("/:paymentId/reject", rejectPayment);

module.exports = router;