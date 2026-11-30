
const prisma = require("../lib/prisma");

async function getPaymentStatus(req, res) {
  try {
    const userId = req.user.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        isPremium: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const payments = await prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        amount: true,
        currency: true,
        reference: true,
        status: true,
        createdAt: true,
        verifiedAt: true,
      },
    });

    return res.status(200).json({
      isPremium: user.isPremium,
      lifetimeAccess: user.isPremium,
      payments,
    });
  } catch (error) {
    console.error("Get payment status error:", error);

    return res.status(500).json({
      message: "Unable to get payment status",
    });
  }
}

module.exports = {
  getPaymentStatus,
};
