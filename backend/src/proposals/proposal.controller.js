const AppError = require("../utils/AppError");
const {
    createProposal,
    getJobById,
    getExistingProposal,
    getProposalsByJobId,
    getMyProposals,
    getProposalById,
    acceptProposal,
    shortlistProposal,
    unshortlistProposal,
    rejectProposal,
    archiveProposal,
    restoreArchivedProposal,
} = require("./proposal.service");
const { createNotification } = require("../notifications/notification.service");

const createProposalController = async (req, res) => {
    const { coverLetter, bidAmount, deliveryTime } = req.body;

    const jobId = Number(req.params.jobId);

    if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid job ID",
        });
    } 

    const freelancerId = req.user.userId;

    const job = await getJobById(jobId);

    if (!job) {
        return res.status(404).json({
            success: false,
            message: "Job not found",
        });
    }

    if (job.clientId === freelancerId) {
        return res.status(403).json({
            success: false,
            message: "You cannot submit a proposal to your own job",
        });
    }

    if (job.status !== "OPEN") {
        return res.status(400).json({
            success: false,
            message: "This job is no longer accepting proposals",
        });
    }

    const existingProposal = await getExistingProposal(
        freelancerId,
        jobId
    );

    if (existingProposal) {
        return res.status(400).json({
            success: false,
            message: "You have already applied to this job",
        });
    }

    const proposal = await createProposal({
        coverLetter,
        bidAmount,
        deliveryTime,
        freelancerId,
        jobId,
    });

      // Notify the client about the new proposal
    try {
        await createNotification({
            recipientId: job.clientId,
            type: "PROPOSAL_RECEIVED",
            title: "New proposal received",
            message: `A freelancer has submitted a proposal for your job "${job.title}".`,
            relatedId: proposal.id,
            relatedType: "PROPOSAL",
        });
    } catch (error) {
        console.error("Failed to create proposal notification:", error);
    }

    return res.status(201).json({
        success: true,
        message: "Proposal submitted successfully",
        proposal,
    });
};

const getMyProposalsController = async (req, res) => {
    const freelancerId = req.user.userId;

    const proposals = await getMyProposals(freelancerId);

    return res.status(200).json({
        success: true,
        proposals,
    });
};

const getProposalsByJobIdController = async (req, res) => {
    const jobId = Number(req.params.jobId);

    if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid job ID",
        });
    }

    const job = await getJobById(jobId);

    if(!job) {
        return res.status(404).json({
            success: false,
            message: "Job not found",
        });
    }

    if(job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only view proposals for your own jobs",
        });
    }

    const proposals = await getProposalsByJobId(jobId);

    return res.status(200).json({
        success: true,
        proposals,
    });
};

const acceptProposalController = async (req, res) => {
    const proposalId = Number(req.params.proposalId);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid proposal ID",
        });
    }

    const { paymentStructure, totalAmount, dueDate, milestones } = req.body;

    const proposal = await getProposalById(proposalId);

    if (!proposal) {
        return res.status(404).json({
            success: false,
            message: "Proposal not found",
        });
    }

    if (proposal.job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only accept proposals for your own jobs",
        });
    }

    if (!["PENDING", "SHORTLISTED"].includes(proposal.status)) {
        return res.status(400).json({
            success: false,
            message: "Only pending or shortlisted proposals can be accepted",
        });
    }

    if (proposal.job.status !== "OPEN") {
        return res.status(400).json({
            success: false,
            message: "This job is no longer open",
        });
    }

    if (!["SINGLE", "MILESTONE"].includes(paymentStructure)) {
        return res.status(400).json({
            success: false,
            message: "Payment structure must be SINGLE or MILESTONE",
        });
    }

    if (
        typeof totalAmount !== "number" ||
        !Number.isFinite(totalAmount) ||
        totalAmount <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Total amount must be a valid positive number",
        });
    }

    let validatedDueDate = null;
    let validatedMilestones = [];

    if (paymentStructure === "SINGLE") {
        validatedDueDate = new Date(dueDate);

        if (!dueDate || Number.isNaN(validatedDueDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "A valid final delivery date is required",
            });
        }

        if (milestones !== undefined &&
            (!Array.isArray(milestones) || milestones.length > 0)) {
            return res.status(400).json({
                success: false,
                message: "Single payment contracts should not contain milestones",
            });
        }
    }

    if (paymentStructure === "MILESTONE") {
        if (!Array.isArray(milestones) || milestones.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one milestone is required",
            });
        }

        for (const milestone of milestones) {
            if (
                !milestone ||
                typeof milestone !== "object" ||
                Array.isArray(milestone)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Each milestone must be a valid object",
                });
            }
        
            if (
                !milestone.title ||
                typeof milestone.title !== "string" ||
                !milestone.title.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Every milestone must have a title",
                });
            }

            if (
                typeof milestone.amount !== "number" ||
                !Number.isFinite(milestone.amount) ||
                milestone.amount <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Every milestone must have a valid positive amount",
                });
            }

            const milestoneDate = new Date(milestone.dueDate);

            if (
                !milestone.dueDate ||
                Number.isNaN(milestoneDate.getTime())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Every milestone must have a valid due date",
                });
            }

            validatedMilestones.push({
                title: milestone.title.trim(),
                amount: milestone.amount,
                dueDate: milestoneDate,
            });
        }

        const milestoneTotal = validatedMilestones.reduce(
            (sum, milestone) => sum + milestone.amount,
            0
        );

        if (Math.abs(milestoneTotal - totalAmount) > 0.01) {
            return res.status(400).json({
                success: false,
                message: "Milestone amounts must add up to the total contract amount",
            });
        }
    }

    const result = await acceptProposal(
        proposalId,
        proposal.jobId,
        req.user.userId,
        totalAmount,
        paymentStructure,
        validatedDueDate,
        validatedMilestones
    );

      // Notify freelancer about the contract offer
    try {
        await createNotification({
            recipientId: proposal.freelancerId,
            type: "CONTRACT_OFFERED",
            title: "New contract offer",
            message: `You have received a contract offer for "${proposal.job.title}".`,
            relatedId: result.contract.id,
            relatedType: "CONTRACT",
        });
    } catch (error) {
        console.error("Failed to create contract offer notification:", error);
    }

    try {
        await createNotification({
            recipientId: proposal.freelancerId,
            type: "PROPOSAL_ACCEPTED",
            title: "Proposal accepted",
            message: `Your proposal for "${proposal.job.title}" has been accepted. Please review your contract offer.`,
            relatedId: proposal.id,
            relatedType: "PROPOSAL",
        });
    } catch (error) {
        console.error("Failed to create proposal acceptance notification:", error);
    }

       // Notify freelancers whose proposals were automatically rejected
    for (const rejectedProposal of result.rejectedProposals) {
        try {
            await createNotification({
                recipientId: rejectedProposal.freelancerId,
                type: "PROPOSAL_REJECTED",
                title: "Proposal not selected",
                message: `Another freelancer was selected for "${proposal.job.title}". Thank you for your interest.`,
                relatedId: rejectedProposal.id,
                relatedType: "PROPOSAL",
            });
        } catch (error) {
            console.error(
                `Failed to notify freelancer ${rejectedProposal.freelancerId} about proposal rejection:`,
                error
            );
        }
    }
    
    return res.status(201).json({
        success: true,
        message: "Offer sent successfully. Waiting for freelancer acceptance.",
        data: result,
    });
};

const shortlistProposalController = async (req, res) => {
    const proposalId = Number(req.params.proposalId);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid proposal ID",
        });
    }

    const proposal = await getProposalById(proposalId);

    if (!proposal) {
        return res.status(404).json({
            success: false,
            message: "Proposal not found",
        });
    }

    if (proposal.job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only manage proposals for your own jobs",
        });
    }

    if (proposal.status !== "PENDING") {
        return res.status(400).json({
            success: false,
            message: "Only pending proposals can be shortlisted",
        });
    }

    const updatedProposal = await shortlistProposal(proposalId);

    return res.status(200).json({
        success: true,
        message: "Proposal shortlisted successfully",
        proposal: updatedProposal,
    });
};

const unshortlistProposalController = async (req, res) => {
    const proposalId = Number(req.params.proposalId);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid proposal ID",
        });
    }

    const proposal = await getProposalById(proposalId);

    if (!proposal) {
        return res.status(404).json({
            success: false,
            message: "Proposal not found",
        });
    }

    if (proposal.job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only manage proposals for your own jobs",
        });
    }

    if (proposal.status !== "SHORTLISTED") {
        return res.status(400).json({
            success: false,
            message: "Only shortlisted proposals can be moved back to pending",
        });
    }

    const updatedProposal = await unshortlistProposal(proposalId);

    return res.status(200).json({
        success: true,
        message: "Proposal moved back to pending successfully",
        proposal: updatedProposal,
    });
};

const rejectProposalController = async (req, res) => {
    const proposalId = Number(req.params.proposalId);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid proposal ID",
        });
    }

    const proposal = await getProposalById(proposalId);

    if (!proposal) {
        return res.status(404).json({
            success: false,
            message: "Proposal not found",
        });
    }

    if (proposal.job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only manage proposals for your own jobs",
        });
    }

    if (!["PENDING", "SHORTLISTED"].includes(proposal.status)) {
        return res.status(400).json({
            success: false,
            message: "This proposal cannot be rejected",
        });
    }

    const updatedProposal = await rejectProposal(proposalId);

      // Notify freelancer about proposal rejection
    try {
        await createNotification({
            recipientId: proposal.freelancerId,
            type: "PROPOSAL_REJECTED",
            title: "Proposal rejected",
            message: `Your proposal for "${proposal.job.title}" was not selected.`,
            relatedId: proposal.id,
            relatedType: "PROPOSAL",
        });
    } catch (error) {
        console.error("Failed to create proposal rejection notification:", error);
    }

    return res.status(200).json({
        success: true,
        message: "Proposal rejected successfully",
        proposal: updatedProposal,
    });
};

const archiveProposalController = async (req, res) => {
    const proposalId = Number(req.params.proposalId);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid proposal ID",
        });
    }

    const proposal = await getProposalById(proposalId);

    if (!proposal) {
        return res.status(404).json({
            success: false,
            message: "Proposal not found",
        });
    }

    if (proposal.job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only manage proposals for your own jobs",
        });
    }

    if (!["PENDING", "SHORTLISTED"].includes(proposal.status)) {
        return res.status(400).json({
            success: false,
            message: "Only pending or shortlisted proposals can be archived",
        });
    }

    const updatedProposal = await archiveProposal(proposalId);

    return res.status(200).json({
        success: true,
        message: "Proposal archived successfully",
        proposal: updatedProposal,
    });
};

const restoreArchivedProposalController = async (req, res) => {
    const proposalId = Number(req.params.proposalId);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid proposal ID",
        });
    }

    const proposal = await getProposalById(proposalId);

    if (!proposal) {
        return res.status(404).json({
            success: false,
            message: "Proposal not found",
        });
    }

    if (proposal.job.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "You can only manage proposals for your own jobs",
        });
    }

    if (proposal.status !== "ARCHIVED") {
        return res.status(400).json({
            success: false,
            message: "Only archived proposals can be restored",
        });
    }

    const updatedProposal = await restoreArchivedProposal(proposalId);

    return res.status(200).json({
        success: true,
        message: "Proposal restored successfully",
        proposal: updatedProposal,
    });
};

module.exports = {
    createProposalController,
    getMyProposalsController,
    getProposalsByJobIdController,
    acceptProposalController,
    shortlistProposalController,
    unshortlistProposalController,
    rejectProposalController,
    archiveProposalController,
    restoreArchivedProposalController,
};