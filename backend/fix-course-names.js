
require("dotenv").config();
const prisma = require("./src/lib/prisma");

const corrections = [
  { code: "Phys1011", name: "General Physics" },
  { code: "Psch1011", name: "General Psychology" },
  {
    code: "Hist1012",
    name: "History of Ethiopia and the Horn",
  },
];

async function main() {
  const university = await prisma.university.findUnique({
    where: { code: "AMU" },
  });

  if (!university) {
    throw new Error("Ambo University hin argamne.");
  }

  for (const item of corrections) {
    const course = await prisma.course.findUnique({
      where: { code: item.code },
    });

    if (!course || course.universityId !== university.id) {
      throw new Error(
        `Course ${item.code} hin argamne ykn AMU waliin hin walqabne.`
      );
    }
  }

  for (const item of corrections) {
    await prisma.course.update({
      where: { code: item.code },
      data: { name: item.name },
    });

    console.log(`Sirreeffame: ${item.code} — ${item.name}`);
  }
}

main()
  .catch((error) => {
    console.error("Dogoggora:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
