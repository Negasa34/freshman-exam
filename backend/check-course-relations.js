require("dotenv").config();

const prisma = require("./src/lib/prisma");

async function main() {
  const courses = await prisma.course.findMany({
    include: {
      _count: {
        select: {
          moduleMaterials: true,
          notes: true,
          exams: true,
        },
      },
    },
  });

  console.log(JSON.stringify(courses, null, 2));
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });