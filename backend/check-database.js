require("dotenv").config();

const prisma = require("./src/lib/prisma");

async function main() {
  const universityCount = await prisma.university.count();

  const courses = await prisma.course.findMany({
    select: {
      id: true,
      name: true,
      code: true,
      universityId: true,
    },
  });

  console.log("Universities:", universityCount);
  console.log("Courses:", courses);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });