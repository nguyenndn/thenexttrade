const { PrismaClient } = require("@prisma/client");
const fs = require("fs");
const path = require("path");

const prisma = new PrismaClient();

const SEED_PATH = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "academy",
    "knowledge-tree-seed-data.json"
);

async function main() {
    const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
    const treeNodeTitles = new Set(seed.nodes.map((n) => n.title));

    await prisma.$transaction(async (tx) => {
        // 1. Safely shift legacy levels (order 1..12) to Reference Library (101..112)
        //    preserving every Level, Module, Lesson slug, UserProgress, and Certificate.
        const allLevels = await tx.level.findMany({
            orderBy: { order: "asc" },
        });
        const legacyToShift = allLevels.filter(
            (lvl) => lvl.order < 100 && !treeNodeTitles.has(lvl.title)
        );

        if (legacyToShift.length > 0) {
            for (const lvl of legacyToShift) {
                await tx.level.update({
                    where: { id: lvl.id },
                    data: { order: lvl.order + 1000 },
                });
            }
            for (const lvl of legacyToShift) {
                await tx.level.update({
                    where: { id: lvl.id },
                    data: { order: 100 + lvl.order },
                });
            }
            console.log(
                `Shifted ${legacyToShift.length} legacy levels to Reference Library (order 101+).`
            );
        }

        // 2. Upsert the 5 Knowledge Tree Levels (order 1..5)
        const levelIdByOrder = new Map();
        for (const node of seed.nodes) {
            const existingByTitle = await tx.level.findFirst({
                where: { title: node.title },
            });
            let levelRecord;
            if (existingByTitle) {
                levelRecord = await tx.level.update({
                    where: { id: existingByTitle.id },
                    data: {
                        title: node.title,
                        description: node.subtitle,
                        order: node.order,
                        accessLevel: "PUBLIC",
                    },
                });
            } else {
                levelRecord = await tx.level.upsert({
                    where: { order: node.order },
                    update: {
                        title: node.title,
                        description: node.subtitle,
                        accessLevel: "PUBLIC",
                    },
                    create: {
                        title: node.title,
                        description: node.subtitle,
                        order: node.order,
                        accessLevel: "PUBLIC",
                    },
                });
            }
            levelIdByOrder.set(node.order, levelRecord.id);
        }

        // 3. Upsert the 10 Knowledge Tree Modules
        const moduleIdByKey = new Map();
        for (const mod of seed.modules) {
            const levelId = levelIdByOrder.get(mod.levelOrder);
            const existingModule = await tx.module.findFirst({
                where: { levelId, order: mod.order },
            });
            const modRecord = existingModule
                ? await tx.module.update({
                      where: { id: existingModule.id },
                      data: {
                          title: mod.title,
                          description: mod.description,
                      },
                  })
                : await tx.module.create({
                      data: {
                          levelId,
                          order: mod.order,
                          title: mod.title,
                          description: mod.description,
                      },
                  });
            moduleIdByKey.set(`${mod.levelOrder}-${mod.order}`, modRecord.id);
        }

        // 4. Upsert the 20 Practical Knowledge Tree Lessons
        for (const lesson of seed.lessons) {
            const moduleId = moduleIdByKey.get(
                `${lesson.levelOrder}-${lesson.moduleOrder}`
            );
            await tx.lesson.upsert({
                where: { slug: lesson.slug },
                update: {
                    title: lesson.title,
                    content: lesson.contentHtml,
                    duration: lesson.duration,
                    metaDescription: lesson.metaDescription,
                    moduleId,
                    order: lesson.order,
                    status: "published",
                    tone: "practical",
                },
                create: {
                    title: lesson.title,
                    slug: lesson.slug,
                    content: lesson.contentHtml,
                    duration: lesson.duration,
                    metaDescription: lesson.metaDescription,
                    moduleId,
                    order: lesson.order,
                    status: "published",
                    tone: "practical",
                },
            });
        }
    });

    const treeCount = await prisma.lesson.count({
        where: { status: "published", module: { level: { order: { lt: 100 } } } },
    });
    const libraryCount = await prisma.lesson.count({
        where: {
            status: "published",
            module: { level: { order: { gte: 100 } } },
        },
    });
    console.log(
        `Knowledge Tree seeded: ${treeCount} Tree lessons (order 1..5), ${libraryCount} Reference Library lessons (order 101+).`
    );
}

main()
    .catch((err) => {
        console.error(err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
