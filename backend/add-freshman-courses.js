require("dotenv").config();

const prisma = require("./src/lib/prisma");

const amboCourses = [
  { name: "Communicative English Language Skills I", code: "FLEn1011" },
  { name: "Communicative English Language Skills II", code: "FLEn1012" },
  { name: "Critical Thinking", code: "LoCT1011" },
  { name: "Mathematics for Natural Sciences", code: "MATH1011" },
  { name: "General Physics", code: "Phys1011" },
  { name: "Geography of Ethiopia and the Horn", code: "GeES1011" },
  { name: "Social Anthropology", code: "Anth1012" },
  { name: "Entrepreneurship", code: "MGMT1012" },
  { name: "Introduction to Emerging Technologies", code: "EmTe1012" },
  { name: "General Psychology", code: "Psch1011" },
  { name: "History of Ethiopia and the Horn", code: "Hist1012" },
  { name: "Moral and Civic Education", code: "MCiE1012" },
  { name: "Physical Fitness", code: "SPSC1011" },
];

const provisionalCourses = {
  AAU: [
    "Communicative English Language Skills I",
    "Communicative English Language Skills II",
    "Critical Thinking",
    "Moral and Civic Education",
    "Geography of Ethiopia and the Horn",
    "History of Ethiopia and the Horn",
    "Physical Fitness",
    "Entrepreneurship",
  ],
  ASTU: [
    "Communicative English Language Skills I",
    "Communicative English Language Skills II",
    "Critical Thinking",
    "Moral and Civic Education",
    "Mathematics for Natural Sciences",
    "General Physics",
    "Introduction to Emerging Technologies",
    "Physical Fitness",
  ],
  JU: [
    "Communicative English Language Skills I",
    "Communicative English Language Skills II",
    "Critical Thinking",
    "Moral and Civic Education",
    "Geography of Ethiopia and the Horn",
    "Social Anthropology",
    "General Psychology",
    "Physical Fitness",
  ],
  HU: [
    "Communicative English Language Skills I",
    "Communicative English Language Skills II",
    "Critical Thinking",
    "Moral and Civic Education",
    "History of Ethiopia and the Horn",
    "Social Anthropology",
    "Entrepreneurship",
    "Physical Fitness",
  ],
};

const universities = [
  { code: "AMU", name: "Ambo University" },
  { code: "AAU", name: "Addis Ababa University" },
  {
    code: "ASTU",
    name: "Adama Science and Technology University",
  },
  { code: "JU", name: "Jimma University" },
  { code: "HU", name: "Hawassa University" },
];

const provisionalDescription =
  "PROVISIONAL: Candidate first-year course only; the title and offering have not " +
  "been confirmed against this university's current official curriculum. " +
  "Verify with the university before treating it as official. The course code " +
  "is an internal placeholder, not an official code.";

const courseEntries = [
  ...amboCourses.map((course) => ({
    universityCode: "AMU",
    ...course,
    description: null,
  })),
  ...Object.entries(provisionalCourses).flatMap(
    ([universityCode, courseNames]) =>
      courseNames.map((name, index) => ({
        universityCode,
        name,
        code: `PROVISIONAL-${universityCode}-${String(index + 1).padStart(2, "0")}`,
        description: provisionalDescription,
      }))
  ),
];

async function main() {
  const codes = courseEntries.map((course) => course.code);
  if (new Set(codes).size !== codes.length) {
    throw new Error("The seed contains duplicate course codes.");
  }

  const universityRecords = await prisma.university.findMany({
    where: { code: { in: universities.map(({ code }) => code) } },
    select: { id: true, code: true, name: true },
  });
  const universityByCode = new Map(
    universityRecords.map((university) => [university.code, university])
  );

  for (const university of universities) {
    if (!universityByCode.has(university.code)) {
      throw new Error(
        `University ${university.code} (${university.name}) was not found. No courses were changed.`
      );
    }
  }

  const existingCourses = await prisma.course.findMany({
    where: { code: { in: codes } },
    select: { code: true, universityId: true },
  });
  const existingByCode = new Map(
    existingCourses.map((course) => [course.code, course])
  );

  for (const course of courseEntries) {
    const existing = existingByCode.get(course.code);
    const university = universityByCode.get(course.universityCode);

    if (existing && existing.universityId !== university.id) {
      throw new Error(
        `Course code ${course.code} already belongs to another university. No courses were changed.`
      );
    }
  }

  let added = 0;
  let alreadyPresent = 0;

  for (const course of courseEntries) {
    const university = universityByCode.get(course.universityCode);
    const existing = existingByCode.get(course.code);

    await prisma.course.upsert({
      where: { code: course.code },
      update: {},
      create: {
        name: course.name,
        code: course.code,
        description: course.description,
        universityId: university.id,
      },
    });

    if (existing) {
      alreadyPresent += 1;
    } else {
      added += 1;
    }
  }

  const counts = await prisma.university.findMany({
    where: { code: { in: universities.map(({ code }) => code) } },
    orderBy: { code: "asc" },
    select: {
      code: true,
      name: true,
      _count: { select: { courses: true } },
    },
  });

  console.log(`Courses added: ${added}`);
  console.log(`Courses already present: ${alreadyPresent}`);
  console.log(
    "Course counts:",
    counts
      .map(
        (university) =>
          `${university.code} (${university.name}): ${university._count.courses}`
      )
      .join("; ")
  );
  console.log(
    "The AAU, ASTU, JU, and HU entries are provisional and need official curriculum verification."
  );
}

main()
  .catch((error) => {
    console.error("Course seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
