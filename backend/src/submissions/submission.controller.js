
const {
    createSubmission,
    requestRevision,
    approveSubmission,
    getSubmissionById,
} = require("./submission.service");
const { createNotification } = require("../notifications/notification.service");
const prisma = require("../config/prisma");

const createSubmissionController = async (req, res) => {
    try {
        const contractId = Number(req.params.contractId);
        const { description, attachments = [], milestoneId } = req.body;

        if (!Number.isInteger(contractId) || contractId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid contract ID",
            });
        }

        if (!description || typeof description !== "string" || !description.trim()) {
            return res.status(400).json({
                success: false,
                message: "Description is required",
            });
        }

        if (!Array.isArray(attachments) || !attachments.every(
            item => typeof item === "string" && item.trim()
        )) {
            return res.status(400).json({
                success: false,
                message: "Invalid attachments",
            });
        }

        const parsedMilestoneId =
            milestoneId === undefined || milestoneId === null
                ? null
                : Number(milestoneId);

        if (
            parsedMilestoneId !== null &&
            (!Number.isInteger(parsedMilestoneId) || parsedMilestoneId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid milestone ID",
            });
        }

        // Verify that the logged-in user owns this contract as freelancer
        const contract = await prisma.contract.findUnique({
            where: { id: contractId },
            select: {
                freelancerId: true,
            },
        });

        if (!contract) {
            return res.status(404).json({
                success: false,
                message: "Contract not found",
            });
        }

        if (contract.freelancerId !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: "Only the assigned freelancer can submit work",
            });
        }

        const submission = await createSubmission(
            contractId,
            description.trim(),
            attachments,
            parsedMilestoneId
        );

        // Notify the client when milestone work is submitted
        if (parsedMilestoneId !== null) {
            const submissionDetails = await getSubmissionById(submission.id);

            try {
                await createNotification({
                    recipientId: submissionDetails.contract.clientId,
                    type: "MILESTONE_SUBMITTED",
                    title: "Milestone work submitted",
                    message: "The freelancer has submitted work for your milestone.",
                    relatedId: submission.id,
                    relatedType: "SUBMISSION",
                });
            } catch (error) {
                console.error("Failed to create milestone submission notification:", error);
            }
        }

        return res.status(201).json({
            success: true,
            message: "Work submitted successfully",
            submission,
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

const requestRevisionController = async (req, res) => {
    try {
        const submissionId = Number(req.params.submissionId);
        const { feedback } = req.body;

        if (!Number.isInteger(submissionId) || submissionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID",
            });
        }

        if (!feedback || typeof feedback !== "string" || !feedback.trim()) {
            return res.status(400).json({
                success: false,
                message: "Revision feedback is required",
            });
        }

        const submission = await requestRevision(
            submissionId,
            req.user.userId,
            feedback.trim()
        );

        const submissionDetails = await getSubmissionById(submission.id);

        try {
            await createNotification({
                recipientId: submissionDetails.contract.freelancerId,
                type: "WORK_REVISION_REQUESTED",
                title: "Revision requested",
                message: "The client has requested revisions to your submitted work.",
                relatedId: submission.id,
                relatedType: "SUBMISSION",
            });
        } catch (error) {
            console.error("Failed to create revision notification:", error);
        }

        return res.status(200).json({
            success: true,
            message: "Revision requested successfully",
            submission,
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

// Client approves work
const approveSubmissionController = async (req, res) => {
    try {
        const submissionId = Number(req.params.submissionId);

        if (!Number.isInteger(submissionId) || submissionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID",
            });
        }

        const submission = await approveSubmission(
            submissionId,
            req.user.userId
        );

        const submissionDetails = await getSubmissionById(submission.id);

        try {
            await createNotification({
                recipientId: submissionDetails.contract.freelancerId,
                type: "WORK_APPROVED",
                title: "Work approved",
                message: "The client has approved your submitted work.",
                relatedId: submission.id,
                relatedType: "SUBMISSION",
            });
        } catch (error) {
            console.error("Failed to create work approval notification:", error);
        }

        return res.status(200).json({
            success: true,
            message: "Work approved successfully",
            submission,
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

const getSubmissionController = async (req, res) => {
    try {
        const submissionId = Number(req.params.submissionId);

        if (!Number.isInteger(submissionId) || submissionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID",
            });
        }

        const submission = await getSubmissionById(submissionId);

        if (!submission) {
            return res.status(404).json({
                success: false,
                message: "Submission not found",
            });
        }

        const userId = req.user.userId;

        if (
            submission.contract.freelancerId !== userId &&
            submission.contract.clientId !== userId
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this submission",
            });
        }

        return res.status(200).json({
            success: true,
            submission,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    createSubmissionController,
    requestRevisionController,
    approveSubmissionController,
    getSubmissionController,
};
