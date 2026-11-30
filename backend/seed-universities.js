require("dotenv").config();

const prisma = require("./src/lib/prisma");

const universities = [
  {
    name: "Ambo University",
    code: "AMU",
    description: "Freshman learning resources for Ambo University students.",
  },
  {
    name: "Addis Ababa University",
    code: "AAU",
    description: "Freshman learning resources for Addis Ababa University students.",
  },
  {
    name: "Adama Science and Technology University",
    code: "ASTU",
    description: "Freshman learning resources for Adama students.",
  },
  {
    name: "Jimma University",
    code: "JU",
    description: "Freshman learning resources for Jimma University students.",
  },
  {
    name: "Hawassa University",
    code: "HU",
    description: "Freshman learning resources for Hawassa University students.",
  },
];

async function main() {
  for (const university of universities) {
    await prisma.university.upsert({
      where: { code: university.code },
      update: {
        name: university.name,
        description: university.description,
      },
      create: university,
    });
  }

  console.log("University records checked and added where needed.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });