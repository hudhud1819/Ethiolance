const prisma = require("../config/prisma");

// Create a new dispute
const createDispute = async (userId, data) => {
    const { contractId, milestoneId, reason, description, evidenceUrls = [] } = data;

    const contract = await prisma.contract.findUnique({
        where: { id: Number(contractId) },
        include: {
            milestones: {
                include: {
                    payment: true,
                },
            },
        },
    });

    if (!contract) {
        throw new Error("Contract not found.");
    }

    // Only the client or freelancer involved can raise a dispute
    if (contract.clientId !== userId && contract.freelancerId !== userId) {
        throw new Error("You are not authorized to dispute this contract.");
    }

    if (contract.status !== "ACTIVE") {
        throw new Error("Only active contracts can be disputed.");
    }

    let milestone = null;

    if (milestoneId) {
        milestone = contract.milestones.find(
            (item) => item.id === Number(milestoneId)
        );

        if (!milestone) {
            throw new Error("Milestone does not belong to this contract.");
        }

        if (!["DELIVERED", "APPROVED"].includes(milestone.status)) {
            throw new Error(
                "Disputes can only be raised for delivered or approved milestones."
            );
        }
        
        if (milestone.payment?.status === "COMPLETED") {
            throw new Error("A completed payment cannot be disputed.");
        }
        
        if (milestone.payment?.isFrozen) {
            throw new Error("This milestone payment is already frozen.");
        }
    }

    // Prevent duplicate open disputes for the same milestone/contract
    const existingDispute = await prisma.dispute.findFirst({
        where: {
            contractId: contract.id,
            milestoneId: milestone ? milestone.id : null,
            status: {
                in: ["OPEN", "UNDER_REVIEW"],
            },
        },
    });

    if (existingDispute) {
        throw new Error("An open dispute already exists for this contract or milestone.");
    }

    // Create dispute and freeze related payment in one transaction
    const dispute = await prisma.$transaction(async (tx) => {
        const newDispute = await tx.dispute.create({
            data: {
                contractId: contract.id,
                milestoneId: milestone ? milestone.id : null,
                raisedById: userId,
                reason,
                description,
                evidenceUrls,
            },
        });

        if (milestone) {
            await tx.payment.updateMany({
                where: {
                    milestoneId,
                    status: "INITIATED",
                    isFrozen: false,
                },
                data: {
                    isFrozen: true,
                    frozenAt: new Date(),
                    freezeReason: reason,
                },
            });
        }

        return newDispute;
    });

    return dispute;
};


const getMyDisputes = async (userId) => {
    const disputes = await prisma.dispute.findMany({
        where: {
            OR: [
                { raisedById: userId },
                { contract: { clientId: userId } },
                { contract: { freelancerId: userId } },
            ],
        },
        include: {
            contract: true,
            milestone: true,
            raisedBy: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                },
            },
            resolvedBy: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return disputes;
};


const getDisputeById = async (userId, disputeId) => {
    const dispute = await prisma.dispute.findUnique({
        where: {
            id: Number(disputeId),
        },
        include: {
            contract: true,
            milestone: true,
            raisedBy: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                },
            },
            resolvedBy: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
        },
    });

    if (!dispute) {
        throw new Error("Dispute not found.");
    }

    const isParticipant =
        dispute.contract.clientId === userId ||
        dispute.contract.freelancerId === userId;

    if (!isParticipant) {
        throw new Error("You are not authorized to view this dispute.");
    }

    return dispute;
};


const getAllDisputes = async (page = 1, limit = 20, status) => {
    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const where = status ? { status } : {};

    const [disputes, total] = await prisma.$transaction([
        prisma.dispute.findMany({
            where,
            include: {
                contract: true,
                milestone: true,
                raisedBy: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        role: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
            skip: (currentPage - 1) * pageSize,
            take: pageSize,
        }),
        prisma.dispute.count({ where }),
    ]);

    return {
        disputes,
        pagination: {
            total,
            page: currentPage,
            limit: pageSize,
            totalPages: Math.ceil(total / pageSize),
        },
    };
};


const updateDisputeStatus = async (disputeId, status) => {
    const allowedStatuses = ["OPEN", "UNDER_REVIEW"];

    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid dispute status.");
    }

    const dispute = await prisma.dispute.findUnique({
        where: { id: Number(disputeId) },
    });

    if (!dispute) {
        throw new Error("Dispute not found.");
    }

    if (["RESOLVED_FOR_FREELANCER", "RESOLVED_FOR_CLIENT", "CLOSED"].includes(dispute.status)) {
        throw new Error("This dispute is already closed.");
    }

    const updatedDispute = await prisma.dispute.update({
        where: { id: Number(disputeId) },
        data: { status },
    });

    return updatedDispute;
};


const resolveDispute = async (adminId, disputeId, resolution, adminNote) => {
    const allowedResolutions = [
        "RELEASE_TO_FREELANCER",
        "REFUND_TO_CLIENT",
    ];

    if (!allowedResolutions.includes(resolution)) {
        throw new Error("Invalid dispute resolution.");
    }

    if (!adminNote || !adminNote.trim()) {
        throw new Error("Admin note is required.");
    }

    const dispute = await prisma.dispute.findUnique({
        where: { id: Number(disputeId) },
    });

    if (!dispute) {
        throw new Error("Dispute not found.");
    }

    if (!["OPEN", "UNDER_REVIEW"].includes(dispute.status)) {
        throw new Error("This dispute has already been resolved or closed.");
    }

    const updatedDispute = await prisma.dispute.update({
        where: { id: Number(disputeId) },
        data: {
            resolution,
            status:
                resolution === "RELEASE_TO_FREELANCER"
                    ? "RESOLVED_FOR_FREELANCER"
                    : "RESOLVED_FOR_CLIENT",
            adminNote: adminNote.trim(),
            resolvedById: adminId,
            resolvedAt: new Date(),
        },
    });

    return updatedDispute;
};

module.exports = {
    createDispute,
    getMyDisputes,
    getDisputeById,
    getAllDisputes,
    updateDisputeStatus,
    resolveDispute,
};
