
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const prisma = require("../lib/prisma");

const uploadRoot = path.resolve(__dirname, "../../uploads");
const receiptRoot = path.join(uploadRoot, "private-receipts");
const paymentFields = {
  id: true,
  amount: true,
  currency: true,
  reference: true,
  paymentMethod: true,
  transactionId: true,
  senderPhone: true,
  status: true,
  adminNote: true,
  createdAt: true,
  verifiedAt: true,
};

function safePayment(payment) {
  return {
    ...payment,
    receiptUrl: `/payments/${payment.id}/receipt`,
  };
}

async function getPaymentConfig(req, res) {
  const paymentMethods = [
    {
      paymentMethod: "TELEBIRR",
      name: "Telebirr",
      accountLabel: "Account phone number",
      accountNumber: "0947277148",
      accountHolder: "Malkaamuu Lata",
    },
    {
      paymentMethod: "CBE",
      name: "CBE",
      accountLabel: "Account number",
      accountNumber: "1000554558597",
      accountHolder: "Mosisa Shifera",
    },
  ];

  return res.status(200).json({
    amount: 200,
    currency: "ETB",
    paymentMethods,
  });
}

async function createPaymentRequest(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: "Payment receipt is required" });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { role: true },
    });
    if (!user || user.role !== "STUDENT") {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(403).json({ message: "Only student accounts can submit payment requests" });
    }

    const transactionId = String(req.body.transactionId || "").trim();
    const senderPhone = String(req.body.senderPhone || "").trim();
    const paymentMethod = String(req.body.paymentMethod || "").trim().toUpperCase();
    const amount = req.body.amount;

    if (!["TELEBIRR", "CBE"].includes(paymentMethod)) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: "Choose a valid payment method" });
    }

    if (!transactionId || transactionId.length > 120 || /[\x00-\x1f]/.test(transactionId)) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: "A valid transaction reference is required" });
    }

    if (String(amount || "") !== "200") {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: "The payment amount must be exactly 200 ETB" });
    }

    if (senderPhone && !/^\+?[0-9 ()-]{8,20}$/.test(senderPhone)) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: "Enter a valid sender phone number" });
    }

    const image = await fs.readFile(req.file.path);
    const isJpeg = image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const isPng = image.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
    const isWebp = image.toString("ascii", 0, 4) === "RIFF" &&
      image.toString("ascii", 8, 12) === "WEBP";
    if (!isJpeg && !isPng && !isWebp) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: "Receipt must be a valid JPEG, PNG, or WebP image" });
    }

    const payment = await prisma.payment.create({
      data: {
        userId: req.user.userId,
        amount: 200,
        currency: "ETB",
        reference: crypto.randomUUID(),
        paymentMethod,
        transactionId,
        senderPhone: senderPhone || null,
        receiptImageUrl: path.relative(uploadRoot, req.file.path).split(path.sep).join("/"),
      },
      select: paymentFields,
    });

    return res.status(201).json({
      message: "Your payment request has been submitted and is waiting for admin verification.",
      payment: safePayment(payment),
    });
  } catch (error) {
    await fs.unlink(req.file.path).catch(() => {});
    if (error.code === "P2002") {
      return res.status(409).json({ message: "This transaction reference has already been submitted" });
    }

    console.error("Create payment request error:", error);
    return res.status(500).json({ message: "Unable to submit payment request" });
  }
}

async function getPaymentStatus(req, res) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { isPremium: true },
    });
    if (!user) return res.status(404).json({ message: "User not found" });

    const latestPayment = await prisma.payment.findFirst({
      where: { userId: req.user.userId },
      orderBy: { createdAt: "desc" },
      select: paymentFields,
    });

    return res.status(200).json({
      isPremium: user.isPremium,
      lifetimeAccess: user.isPremium,
      latestPayment: latestPayment ? safePayment(latestPayment) : null,
    });
  } catch (error) {
    console.error("Get payment status error:", error);
    return res.status(500).json({ message: "Unable to get payment status" });
  }
}

async function getPaymentHistory(req, res) {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user.userId },
      orderBy: { createdAt: "desc" },
      select: { ...paymentFields, receiptImageUrl: false },
    });
    return res.status(200).json({ payments: payments.map(safePayment) });
  } catch (error) {
    console.error("Get payment history error:", error);
    return res.status(500).json({ message: "Unable to get payment history" });
  }
}

async function getPaymentReceipt(req, res) {
  try {
    const [payment, user] = await Promise.all([
      prisma.payment.findUnique({
        where: { id: req.params.paymentId },
        select: { userId: true, receiptImageUrl: true },
      }),
      prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { role: true },
      }),
    ]);
    if (!payment || !payment.receiptImageUrl) {
      return res.status(404).json({ message: "Receipt not found" });
    }
    if (payment.userId !== req.user.userId && user?.role !== "ADMIN") {
      return res.status(403).json({ message: "Receipt access denied" });
    }

    const match = /^private-receipts\/([0-9a-f-]+)\.(jpg|jpeg|png|webp)$/i.exec(payment.receiptImageUrl);
    if (!match) return res.status(404).json({ message: "Receipt not found" });
    const filePath = path.resolve(uploadRoot, payment.receiptImageUrl);
    if (path.dirname(filePath) !== receiptRoot) {
      return res.status(404).json({ message: "Receipt not found" });
    }

    const contentTypes = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
    res.set({
      "Content-Type": contentTypes[match[2].toLowerCase()],
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: "Receipt not found" });
    });
  } catch (error) {
    console.error("Get payment receipt error:", error);
    return res.status(500).json({ message: "Unable to load payment receipt" });
  }
}

module.exports = {
  createPaymentRequest,
  getPaymentConfig,
  getPaymentStatus,
  getPaymentHistory,
  getPaymentReceipt,
  safePayment,
  paymentFields,
};
