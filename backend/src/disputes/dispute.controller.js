
const disputeService = require("./dispute.service");

// Client or freelancer: create a dispute
const createDisputeController = async (req, res) => {
    try {
        const dispute = await disputeService.createDispute(
            req.user.userId,
            req.body
        );

        return res.status(201).json({
            success: true,
            message: "Dispute created successfully.",
            dispute,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

// Client or freelancer: view their disputes
const getMyDisputesController = async (req, res) => {
    try {
        const disputes = await disputeService.getMyDisputes(
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            disputes,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// Client or freelancer: view one dispute
const getDisputeByIdController = async (req, res) => {
    try {
        const dispute = await disputeService.getDisputeById(
            req.user.userId,
            req.params.disputeId
        );

        return res.status(200).json({
            success: true,
            dispute,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

// Admin: view all disputes
const getAllDisputesController = async (req, res) => {
    try {
        const { page, limit, status } = req.query;

        const result = await disputeService.getAllDisputes(
            page,
            limit,
            status
        );

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// Admin: update dispute status
const updateDisputeStatusController = async (req, res) => {
    try {
        const { status } = req.body;

        const dispute = await disputeService.updateDisputeStatus(
            req.params.disputeId,
            status
        );

        return res.status(200).json({
            success: true,
            message: "Dispute status updated successfully.",
            dispute,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

// Admin: resolve dispute
const resolveDisputeController = async (req, res) => {
    try {
        const { resolution, adminNote } = req.body;

        const dispute = await disputeService.resolveDispute(
            req.user.userId,
            req.params.disputeId,
            resolution,
            adminNote
        );

        return res.status(200).json({
            success: true,
            message: "Dispute resolved successfully.",
            dispute,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    createDisputeController,
    getMyDisputesController,
    getDisputeByIdController,
    getAllDisputesController,
    updateDisputeStatusController,
    resolveDisputeController,
};
