const {
    getAllUsers,
    getUserById,
    suspendUser,
    unsuspendUser,
    getDashboardStats,
    getAllMessageViolations,
} = require("./admin.service");

const getAllUsersController = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));

        const result = await getAllUsers(page, limit);

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        console.error("Get all users error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve users.",
        });
    }
};

const getUserByIdController = async (req, res) => {
    try {
        const userId = parseInt(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        const user = await getUserById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        return res.status(200).json({
            success: true,
            user,
        });

    } catch (error) {
        console.error("Get user details error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve user details.",
        });
    }
};


const suspendUserController = async (req, res) => {
    try {
        const userId = parseInt(req.params.userId);
        const { reason } = req.body;

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        if (!reason || typeof reason !== "string" || !reason.trim()) {
            return res.status(400).json({
                success: false,
                message: "Suspension reason is required.",
            });
        }

        const user = await suspendUser(userId, reason.trim());

        return res.status(200).json({
            success: true,
            message: "User suspended successfully.",
            user,
        });

    } catch (error) {
        if (error.message === "USER_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        if (error.message === "CANNOT_SUSPEND_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "Admin accounts cannot be suspended through this action.",
            });
        }

        if (error.message === "USER_ALREADY_SUSPENDED") {
            return res.status(409).json({
                success: false,
                message: "User is already suspended.",
            });
        }

        console.error("Suspend user error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to suspend user.",
        });
    }
};


const unsuspendUserController = async (req, res) => {
    try {
        const userId = parseInt(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        const user = await unsuspendUser(userId);

        return res.status(200).json({
            success: true,
            message: "User unsuspended successfully.",
            user,
        });

    } catch (error) {
        if (error.message === "USER_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        if (error.message === "USER_NOT_SUSPENDED") {
            return res.status(409).json({
                success: false,
                message: "User is not currently suspended.",
            });
        }

        console.error("Unsuspend user error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to unsuspend user.",
        });
    }
};

const getDashboardStatsController = async (req, res) => {
    try {
        const stats = await getDashboardStats();

        return res.status(200).json({
            success: true,
            dashboard: stats,
        });

    } catch (error) {
        console.error("Get dashboard statistics error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve dashboard statistics.",
        });
    }
};

const getAllMessageViolationsController = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));

        const result = await getAllMessageViolations(page, limit);

        return res.status(200).json({
            success: true,
            ...result,
        });

    } catch (error) {
        console.error("Get message violations error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve message violations.",
        });
    }
};

module.exports = {
    getAllUsersController,
    getUserByIdController,
    suspendUserController,
    unsuspendUserController,
    getDashboardStatsController,
    getAllMessageViolationsController,
};