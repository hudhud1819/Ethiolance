const prisma = require("../config/prisma");

const getContractById = async (contractId) => {
    const contract = await prisma.contract.findUnique({
        where: {
            id: contractId,
        },
        include: {
            client: { select: { id: true, firstName: true, lastName: true, email: true } },
            freelancer: { select: { id: true, firstName: true, lastName: true } },
            milestones: { include: { payment: true } },
            payment: true,
            workSubmissions: true,
            proposal: {
                include: {
                    job: {
                        select: { id: true, title: true, description: true, deadline: true, attachments: true },
                    },
                },
            },
        },
    });

    return contract;
};

const declineContract = async (contractId) => {
    return prisma.$transaction(async (tx) => {
        const contract = await tx.contract.findUnique({ where: { id: contractId } });
        if (!contract) throw new Error("Contract not found");
        if (contract.status !== "PENDING") throw new Error("This contract is no longer pending");

        const updatedContract = await tx.contract.update({
            where: { id: contractId },
            data: { status: "CANCELLED" },
        });
        await tx.proposal.update({
            where: { id: contract.proposalId },
            data: { status: "REJECTED" },
        });
        return updatedContract;
    });
};

const acceptContract = async (contractId) => {
    return await prisma.$transaction(async (tx) => {
        const contract = await tx.contract.findUnique({
            where: {
                id: contractId,
            },
        });

        if (!contract) {
            throw new Error("Contract not found");
        }

        if (contract.status !== "PENDING") {
            throw new Error("This contract is no longer pending");
        }

        const proposal = await tx.proposal.findUnique({
            where: {
                id: contract.proposalId,
            },
            select: {
                jobId: true,
            },
        });

        if (!proposal) {
            throw new Error("Related proposal not found");
        }

        const updatedContract = await tx.contract.update({
            where: {
                id: contractId,
            },
            data: {
                status: "ACTIVE",
                startDate: new Date(),
            },
        });

        await tx.job.update({
            where: {
                id: proposal.jobId,
            },
            data: {
                status: "IN_PROGRESS",
            },
        });

        return updatedContract;
    });
};

module.exports = {
    getContractById,
    acceptContract,
    declineContract,
};
