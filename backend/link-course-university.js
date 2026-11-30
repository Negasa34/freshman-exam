
require("dotenv").config();

const prisma = require("./src/lib/prisma");

async function main() {
  const course = await prisma.course.findUnique({
    where: { code: "CS101" },
  });

  if (!course) {
    throw new Error("CS101 hin argamne. Jijjiirama hin goone.");
  }

  const university = await prisma.university.findUnique({
    where: { code: "AMU" },
  });

  if (!university) {
    throw new Error("AMU hin argamne. Jijjiirama hin goone.");
  }

  if (course.universityId === university.id) {
    console.log("CS101 duraan Ambo University jalatti hidhameera.");
    return;
  }

  if (course.universityId !== null) {
    throw new Error(
      "CS101 yunivarsiitii biraatti hidhameera. Jijjiirama hin goone."
    );
  }

  const updatedCourse = await prisma.course.update({
    where: { code: "CS101" },
    data: { universityId: university.id },
  });

  console.log("Walqabsiisni milkaa'e:");
  console.log({
    course: updatedCourse.name,
    code: updatedCourse.code,
    university: university.name,
    universityId: updatedCourse.universityId,
  });
}

main()
  .catch((error) => {
    console.error("Update hin milkoofne:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
