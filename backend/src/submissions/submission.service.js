
const prisma = require("../config/prisma");

// Freelancer submits work
const createSubmission = async (
    contractId,
    description,
    attachments = [],
    milestoneId = null
) => {
    return await prisma.$transaction(async (tx) => {
        const contract = await tx.contract.findUnique({
            where: { id: contractId },
        });

        if (!contract) throw new Error("Contract not found");
        if (contract.status !== "ACTIVE") {
            throw new Error("Contract is not active");
        }

        // Validate payment structure
        if (milestoneId === null) {
            if (contract.paymentStructure !== "SINGLE") {
                throw new Error("A milestone ID is required for this contract");
            }
        } else {
            if (contract.paymentStructure !== "MILESTONE") {
                throw new Error("This is not a MILESTONE contract");
            }
        }

        // Validate milestone if provided
        if (milestoneId !== null) {
            const milestone = await tx.milestone.findFirst({
                where: {
                    id: milestoneId,
                    contractId,
                },
            });

            if (!milestone) throw new Error("Milestone not found");

            if (["APPROVED", "PAID"].includes(milestone.status)) {
                throw new Error("This milestone has already been approved or paid");
            }
        }

        // Find latest submission for this contract or milestone
        const latest = await tx.workSubmission.findFirst({
            where: {
                contractId,
                milestoneId,
            },
            orderBy: { submittedAt: "desc" },
        });

        if (latest && latest.status !== "REVISION_REQUESTED") {
            throw new Error("You can only resubmit after a revision request");
        }

        const submission = await tx.workSubmission.create({
            data: {
                contractId,
                milestoneId,
                description,
                attachments,
            },
        });

        // Mark milestone as delivered
        if (milestoneId !== null) {
            await tx.milestone.update({
                where: { id: milestoneId },
                data: { status: "DELIVERED" },
            });
        }

        return submission;
    });
};

// Client requests revisions
const requestRevision = async (submissionId, clientId, feedback) => {
    return await prisma.$transaction(async (tx) => {
        const submission = await tx.workSubmission.findUnique({
            where: { id: submissionId },
            include: { contract: true },
        });

        if (!submission) throw new Error("Submission not found");

        if (submission.contract.clientId !== clientId) {
            throw new Error("You are not authorized to review this submission");
        }

        if (submission.contract.status !== "ACTIVE") {
            throw new Error("Contract is not active");
        }

        if (submission.status !== "SUBMITTED") {
            throw new Error("This submission cannot be reviewed");
        }

        const updated = await tx.workSubmission.update({
            where: { id: submissionId },
            data: {
                status: "REVISION_REQUESTED",
                feedback,
            },
        });

        // Return milestone to IN_PROGRESS for revision
        if (submission.milestoneId !== null) {
            await tx.milestone.update({
                where: { id: submission.milestoneId },
                data: { status: "IN_PROGRESS" },
            });
        }

        return updated;
    });
};

// Client approves work
const approveSubmission = async (submissionId, clientId) => {
    return await prisma.$transaction(async (tx) => {
        const submission = await tx.workSubmission.findUnique({
            where: { id: submissionId },
            include: {
                contract: {
                    include: {
                        proposal: {
                            select: { jobId: true },
                        },
                    },
                },
            },
        });

        if (!submission) throw new Error("Submission not found");

        if (submission.contract.clientId !== clientId) {
            throw new Error("You are not authorized to approve this submission");
        }

        if (submission.contract.status !== "ACTIVE") {
            throw new Error("Contract is not active");
        }

        if (submission.status !== "SUBMITTED") {
            throw new Error("This submission cannot be approved");
        }

        const updated = await tx.workSubmission.update({
            where: { id: submissionId },
            data: { status: "APPROVED" },
        });

        // MILESTONE: approve only this milestone
        if (submission.milestoneId !== null) {
            await tx.milestone.update({
                where: { id: submission.milestoneId },
                data: { status: "APPROVED" },
            });

            return updated;
        }

        // SINGLE: complete the entire contract and job
        await tx.contract.update({
            where: { id: submission.contractId },
            data: { status: "COMPLETED" },
        });

        await tx.job.update({
            where: { id: submission.contract.proposal.jobId },
            data: { status: "COMPLETED" },
        });

        return updated;
    });
};

// Get submission details and client feedback
const getSubmissionById = async (submissionId) => {
    return await prisma.workSubmission.findUnique({
        where: { id: submissionId },
        include: {
            contract: {
                select: {
                    id: true,
                    freelancerId: true,
                    clientId: true,
                    status: true,
                },
            },
            milestone: true,
        },
    });
};

module.exports = {
    createSubmission,
    requestRevision,
    approveSubmission,
    getSubmissionById,
};
