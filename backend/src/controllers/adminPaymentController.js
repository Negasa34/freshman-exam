const prisma = require("../lib/prisma");
const { paymentFields, safePayment } = require("./paymentController");

class PaymentDecisionError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

function readAdminNote(req, res) {
  const note = req.body?.adminNote;
  if (note !== undefined && (typeof note !== "string" || note.length > 1000)) {
    res.status(400).json({ message: "Admin note must be 1000 characters or fewer" });
    return undefined;
  }
  return note?.trim() || null;
}

async function listPayments(req, res) {
  try {
    const status = req.query.status;
    if (status && !["PENDING", "COMPLETED", "FAILED"].includes(status)) {
      return res.status(400).json({ message: "Invalid payment status filter" });
    }
    const payments = await prisma.payment.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        ...paymentFields,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    return res.status(200).json({ payments: payments.map(safePayment) });
  } catch (error) {
    console.error("List payments error:", error);
    return res.status(500).json({ message: "Unable to load payment requests" });
  }
}

async function getPayment(req, res) {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.paymentId },
      select: {
        ...paymentFields,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    return res.status(200).json({ payment: safePayment(payment) });
  } catch (error) {
    console.error("Get payment error:", error);
    return res.status(500).json({ message: "Unable to load payment" });
  }
}

async function approvePayment(req, res) {
  const adminNote = readAdminNote(req, res);
  if (adminNote === undefined) return;
  if (req.body?.verifiedExternally !== true) {
    return res.status(400).json({
      message: "Confirm that the transaction was verified against the official payment account records",
    });
  }

  try {
    const payment = await prisma.$transaction(async (transaction) => {
      const current = await transaction.payment.findUnique({
        where: { id: req.params.paymentId },
        select: { id: true, userId: true, status: true },
      });
      if (!current) throw new PaymentDecisionError("Payment not found", 404);
      if (current.userId === req.user.userId) {
        throw new PaymentDecisionError("Administrators cannot approve their own payment requests", 403);
      }
      if (current.status !== "PENDING") {
        throw new PaymentDecisionError("Only pending payments can be approved", 409);
      }

      const changed = await transaction.payment.updateMany({
        where: { id: current.id, status: "PENDING" },
        data: { status: "COMPLETED", adminNote, verifiedAt: new Date() },
      });
      if (changed.count !== 1) {
        throw new PaymentDecisionError("Payment has already been reviewed", 409);
      }

      await transaction.user.update({
        where: { id: current.userId },
        data: { isPremium: true },
      });

      return transaction.payment.findUnique({
        where: { id: current.id },
        select: {
          ...paymentFields,
          user: { select: { id: true, name: true, email: true } },
        },
      });
    });
    return res.status(200).json({ message: "Payment approved and lifetime access activated", payment: safePayment(payment) });
  } catch (error) {
    if (error instanceof PaymentDecisionError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Approve payment error:", error);
    return res.status(500).json({ message: "Unable to approve payment" });
  }
}

async function rejectPayment(req, res) {
  const adminNote = readAdminNote(req, res);
  if (adminNote === undefined) return;

  try {
    const result = await prisma.payment.updateMany({
      where: { id: req.params.paymentId, status: "PENDING" },
      data: { status: "FAILED", adminNote },
    });
    if (result.count !== 1) {
      const exists = await prisma.payment.findUnique({
        where: { id: req.params.paymentId },
        select: { id: true },
      });
      return res.status(exists ? 409 : 404).json({
        message: exists ? "Only pending payments can be rejected" : "Payment not found",
      });
    }
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.paymentId },
      select: {
        ...paymentFields,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    return res.status(200).json({ message: "Payment request rejected", payment: safePayment(payment) });
  } catch (error) {
    console.error("Reject payment error:", error);
    return res.status(500).json({ message: "Unable to reject payment" });
  }
}

module.exports = { listPayments, getPayment, approvePayment, rejectPayment };