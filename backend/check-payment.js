const prisma = require("./src/lib/prisma");

console.log("Payment model:", typeof prisma.payment);

prisma.$disconnect();
