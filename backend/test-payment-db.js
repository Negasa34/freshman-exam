const prisma = require("./src/lib/prisma");

async function main() {
  console.log("Payment model:", typeof prisma.payment);

  const count = await prisma.payment.count();

  console.log("Payment records:", count);
}

main()
  .catch((error) => {
    console.error("DATABASE TEST ERROR:");
    console.error(error);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
