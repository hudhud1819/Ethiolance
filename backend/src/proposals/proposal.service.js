
const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");

const createProposal = async (proposalData) => {
    const proposal = await prisma.proposal.create({
        data: proposalData,
    });

    return proposal;
};

// Check whether the job exists
const getJobById = async (jobId) => {
    const job = await prisma.job.findUnique({
        where: {
            id: jobId,
        },
    });

    return job;
};

const getExistingProposal = async (freelancerId, jobId) => {
    const proposal = await prisma.proposal.findUnique({
        where: {
            freelancerId_jobId: {
                freelancerId,
                jobId,
            },
        },
    });

    return proposal;
};

const getMyProposals = async (freelancerId) => {
    const proposals = await prisma.proposal.findMany({
        where: {
            freelancerId,
        },
        include: {
            job: {
                select: {
                    id: true,
                    title: true,
                    contractType: true,
                    fixedBudget: true,
                    hourlyMinRate: true,
                    hourlyMaxRate: true,
                    status: true,
                    deadline: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return proposals;
};

const getProposalsByJobId = async (jobId) => {
    const proposals = await prisma.proposal.findMany({
        where: {
            jobId,
        },
        include: {
            freelancer: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    freelancerProfile: {
                        select: {
                            headline: true,
                            bio: true,
                            location: true,
                            profileImageUrl: true,
                            skills: true,
                            hourlyRate: true,
                        },
                    },
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return proposals;
};

const getProposalById = async (proposalId) => {
    const proposal = await prisma.proposal.findUnique({
        where: {
            id: proposalId,
        },
        include: {
            job: true,
            freelancer: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                },
            },
        },
    });

    return proposal;
};

const acceptProposal = async (
    proposalId,
    jobId,
    clientId,
    totalAmount,
    paymentStructure,
    dueDate,
    milestones
) => {
    try {
        return await prisma.$transaction(
            async (tx) => {
                // 1. Get the proposal and its related job
                const proposal = await tx.proposal.findUnique({
                    where: { id: proposalId },
                    include: {
                        job: true,
                    },
                });

                if (!proposal) {
                    throw new AppError("Proposal not found", 404);
                }

                // 2. Verify job ownership
                if (proposal.job.clientId !== clientId) {
                    throw new AppError(
                        "You can only hire freelancers for your own jobs",
                        403
                    );
                }

                // 3. Verify proposal belongs to the expected job
                if (proposal.jobId !== jobId) {
                    throw new AppError(
                        "Proposal does not belong to this job",
                        400
                    );
                }

                // 4. Check proposal status
                if (!["PENDING", "SHORTLISTED"].includes(proposal.status)) {
                    throw new AppError(
                        "This proposal is no longer available",
                        409
                    );
                }

                // 5. Check job status
                if (proposal.job.status !== "OPEN") {
                    throw new AppError(
                        "This job is no longer open",
                        409
                    );
                }

                // 6. Prepare contract information
                const contractData = {
                    proposalId,
                    clientId,
                    freelancerId: proposal.freelancerId,
                    totalAmount,
                    paymentStructure,
                    dueDate: paymentStructure === "SINGLE" ? dueDate : null,
                    status: "PENDING",
                };

                // 7. Add milestones only for milestone-based contracts
                if (paymentStructure === "MILESTONE") {
                    contractData.milestones = {
                        create: milestones.map((milestone) => ({
                            title: milestone.title,
                            amount: milestone.amount,
                            dueDate: milestone.dueDate,
                        })),
                    };
                }

                // 8. Mark the selected proposal as ACCEPTED
                const acceptedProposal = await tx.proposal.update({
                    where: { id: proposalId },
                    data: { status: "ACCEPTED" },
                });

                // 9. Create the contract
                const contract = await tx.contract.create({
                    data: contractData,
                    include: {
                        milestones: true,
                    },
                });

                // 10. Find other active proposals before rejecting them
                const rejectedProposals = await tx.proposal.findMany({
                    where: {
                        jobId,
                        id: {
                            not: proposalId,
                        },
                        status: {
                            in: ["PENDING", "SHORTLISTED"],
                        },
                    },
                    select: {
                        id: true,
                        freelancerId: true,
                    },
                });

                // 11. Reject the other active proposals
                await tx.proposal.updateMany({
                    where: {
                        jobId,
                        id: {
                            not: proposalId,
                        },
                        status: {
                            in: ["PENDING", "SHORTLISTED"],
                        },
                    },
                    data: {
                        status: "REJECTED",
                    },
                });

                return {
                    proposal: acceptedProposal,
                    contract,
                    rejectedProposals,
                };
            },
            {
                isolationLevel: "Serializable",
            }
        );
    } catch (error) {
        // Handle concurrent transaction conflicts
        if (error.code === "P2034") {
            throw new AppError(
                "Another hiring operation is taking place. Please try again.",
                409
            );
        }

        // Handle duplicate contract creation
        if (error.code === "P2002") {
            throw new AppError(
                "An offer has already been created for this proposal.",
                409
            );
        }

        throw error;
    }
};

const shortlistProposal = async (proposalId) => {
    return await prisma.proposal.update({
        where: {
            id: proposalId,
        },
        data: {
            status: "SHORTLISTED",
        },
    });
};

const unshortlistProposal = async (proposalId) => {
    return await prisma.proposal.update({
        where: {
            id: proposalId,
        },
        data: {
            status: "PENDING",
        },
    });
};

const rejectProposal = async (proposalId) => {
    return await prisma.proposal.update({
        where: {
            id: proposalId,
        },
        data: {
            status: "REJECTED",
        },
    });
};

const archiveProposal = async (proposalId) => {
    return await prisma.proposal.update({
        where: {
            id: proposalId,
        },
        data: {
            status: "ARCHIVED",
        },
    });
};

const restoreArchivedProposal = async (proposalId) => {
    return await prisma.proposal.update({
        where: {
            id: proposalId,
        },
        data: {
            status: "PENDING",
        },
    });
};

module.exports = {
    createProposal,
    getJobById,
    getExistingProposal,
    getMyProposals,
    getProposalsByJobId,
    getProposalById,
    acceptProposal,
    rejectProposal,
    shortlistProposal,
    unshortlistProposal,
    archiveProposal,
    restoreArchivedProposal,
};
