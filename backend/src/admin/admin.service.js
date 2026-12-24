
const prisma = require("../config/prisma");

// Get all users
const getAllUsers = async (page = 1, limit = 20) => {
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
        prisma.user.findMany({
            skip,
            take: limit,
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                role: true,
                isVerified: true,
                isSuspended: true,
                suspensionReason: true,
                suspendedAt: true,
                createdAt: true,
            },
        }),
        prisma.user.count(),
    ]);

    return {
        users,
        total,
        page,
        totalPages: Math.ceil(total / limit),
    };
};

// Get one user's details
const getUserById = async (userId) => {
    return prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            isVerified: true,
            isSuspended: true,
            suspensionReason: true,
            suspendedAt: true,
            createdAt: true,
            updatedAt: true,
        },
    });
};


const suspendUser = async (userId, reason) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
    });

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    if (user.role === "ADMIN") {
        throw new Error("CANNOT_SUSPEND_ADMIN");
    }

    if (user.isSuspended) {
        throw new Error("USER_ALREADY_SUSPENDED");
    }

    return prisma.user.update({
        where: { id: userId },
        data: {
            isSuspended: true,
            suspensionReason: reason,
            suspendedAt: new Date(),
            tokenVersion: {
                increment: 1,
            },
        },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            isSuspended: true,
            suspensionReason: true,
            suspendedAt: true,
        },
    });
};


const unsuspendUser = async (userId) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
    });

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    if (!user.isSuspended) {
        throw new Error("USER_NOT_SUSPENDED");
    }

    return prisma.user.update({
        where: { id: userId },
        data: {
            isSuspended: false,
            suspensionReason: null,
            suspendedAt: null,
            tokenVersion: {
                increment: 1,
            },
        },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            isSuspended: true,
            suspensionReason: true,
            suspendedAt: true,
        },
    });
};


const getDashboardStats = async () => {
    const [
        totalUsers,
        totalFreelancers,
        totalClients,
        totalAdmins,
        suspendedUsers,
        activeUsers,
        totalJobs,
        totalContracts,
        completedContracts,
        totalPayments,
    ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: "FREELANCER" } }),
        prisma.user.count({ where: { role: "CLIENT" } }),
        prisma.user.count({ where: { role: "ADMIN" } }),
        prisma.user.count({ where: { isSuspended: true } }),
        prisma.user.count({ where: { isSuspended: false } }),
        prisma.job.count(),
        prisma.contract.count(),
        prisma.contract.count({ where: { status: "COMPLETED" } }),
        prisma.payment.count(),
    ]);

    return {
        users: {
            total: totalUsers,
            freelancers: totalFreelancers,
            clients: totalClients,
            admins: totalAdmins,
            active: activeUsers,
            suspended: suspendedUsers,
        },
        jobs: {
            total: totalJobs,
        },
        contracts: {
            total: totalContracts,
            completed: completedContracts,
        },
        payments: {
            total: totalPayments,
        },
    };
};


const getAllMessageViolations = async (page = 1, limit = 20) => {
    const skip = (page - 1) * limit;

    const [violations, total] = await Promise.all([
        prisma.messageViolation.findMany({
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        role: true,
                    },
                },
                conversation: {
                    select: {
                        id: true,
                        jobId: true,
                        clientId: true,
                        freelancerId: true,
                    },
                },
            },
        }),
        prisma.messageViolation.count(),
    ]);

    return {
        violations,
        total,
        page,
        totalPages: Math.ceil(total / limit),
    };
};
           
module.exports = {
    getAllUsers,
    getUserById,
    suspendUser,
    unsuspendUser,
    getDashboardStats,
    getAllMessageViolations,
};
