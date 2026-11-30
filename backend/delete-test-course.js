
require("dotenv").config();

const prisma = require("./src/lib/prisma");

async function main() {
  const course = await prisma.course.findUnique({
    where: { code: "TEST999" },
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

  if (!course) {
    console.log("TEST999 course not found.");
    return;
  }

  const { moduleMaterials, notes, exams } = course._count;

  if (moduleMaterials + notes + exams > 0) {
    console.log("Course has related resources. Nothing deleted.");
    return;
  }

  await prisma.course.delete({
    where: { code: "TEST999" },
  });

  console.log("Student Test Course deleted successfully.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
