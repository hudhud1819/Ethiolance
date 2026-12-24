const prisma = require("../config/prisma");

const createJob = async (jobData) => {
    const job = await prisma.job.create({
        data: jobData,
    });

    return job;
};

const getJobs = async (filters = {}) => {
    const { categoryId, skill, location, isRemote } = filters;

    const where = {
        status: "OPEN",
    };

    if (categoryId) {
        where.categoryId = Number(categoryId);
    }

    if (skill) {
        where.requiredSkills = {
            has: skill,
        };
    }

    if (location) {
        where.location = {
            contains: location,
            mode: "insensitive",
        };
    }

    if (isRemote !== undefined) {
        where.isRemote = isRemote;
    }

    const jobs = await prisma.job.findMany({
        where,
        orderBy: {
            createdAt: "desc",
        },
        include: {
            category: true,
            client: {
                select: {
                    id: true,
                    clientProfile: {
                        select: {
                            companyName: true,
                            profileImageUrl: true,
                            website: true,
                        },
                    },
                },
            },
        },
    });

    return jobs;
};

const getFeaturedJobs = async (search = "") => {
    const term = search.trim();
    const where = { status: "OPEN" };

    if (term) {
        where.OR = [
            { title: { contains: term, mode: "insensitive" } },
            { description: { contains: term, mode: "insensitive" } },
            { requiredSkills: { has: term } },
            { category: { name: { contains: term, mode: "insensitive" } } },
        ];
    }

    return prisma.job.findMany({
        where,
        take: 4,
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            title: true,
            description: true,
            contractType: true,
            fixedBudget: true,
            hourlyMinRate: true,
            hourlyMaxRate: true,
            createdAt: true,
            category: { select: { name: true } },
        },
    });
};


const getJobById = async (jobId) => {
    const job = await prisma.job.findUnique({
        where: {
            id: jobId,
        },
        include: {
            category: true,
            client: {
                select: {
                    id: true,
                    clientProfile: {
                        select: {
                            companyName: true,
                            profileImageUrl: true,
                            website: true,
                        },
                    },
                },
            },
        },
    });

    return job;
};

const updateJob = async (jobId, jobData) => {
    const job = await prisma.job.update({
        where: {
            id: jobId,
        },
        data: jobData,
    });

    return job;
};

const deleteJob = async (jobId) => {
    const job = await prisma.job.delete({
        where: {
            id: jobId,
        },
    });
}

const getJobCategories = async () => {
    return await prisma.jobCategory.findMany({
        orderBy: {
            name: "asc",
        },
    });
};

const createJobCategories = async () => {
    const categories = [
        "Web Development",
        "Mobile App Development",
        "UI/UX Design",
        "Graphic Design",
        "Data Science",
        "Artificial Intelligence",
        "Cybersecurity",
        "Software Testing & QA",
        "Database Management",
        "Digital Marketing",
        "Content Writing",
        "Video Editing",
    ];

    await prisma.jobCategory.createMany({
        data: categories.map((name) => ({ name })),
        skipDuplicates: true,
    });
};

const getJobCategoryById = async (categoryId) => {
    return await prisma.jobCategory.findUnique({
        where: {
            id: categoryId,
        },
    });
};

module.exports = {
    createJob,
    getJobs,
    getFeaturedJobs,
    getJobById,
    updateJob,
    deleteJob,
    getJobCategories,
    createJobCategories,
    getJobCategoryById,
};
