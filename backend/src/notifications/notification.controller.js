
const {
    getUserNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
} = require("./notification.service");

// Get all notifications
const getNotificationsController = async (req, res) => {
    try {
        const userId = req.user.userId;

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit) || 20)
        );

        const result = await getUserNotifications(userId, page, limit);

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        console.error("Get notifications error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve notifications",
        });
    }
};

// Mark one notification as read
const markNotificationAsReadController = async (req, res) => {
    try {
        const userId = req.user.userId;
        const notificationId = Number(req.params.notificationId);

        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID",
            });
        }

        const updatedCount = await markNotificationAsRead(
            notificationId,
            userId
        );

        if (updatedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found or already read",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
        });
    } catch (error) {
        console.error("Mark notification read error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to mark notification as read",
        });
    }
};

// Mark all notifications as read
const markAllNotificationsAsReadController = async (req, res) => {
    try {
        const updatedCount = await markAllNotificationsAsRead(
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            updatedCount,
        });
    } catch (error) {
        console.error("Mark all notifications read error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to mark notifications as read",
        });
    }
};

// Delete one notification
const deleteNotificationController = async (req, res) => {
    try {
        const userId = req.user.userId;
        const notificationId = Number(req.params.notificationId);

        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID",
            });
        }

        const deletedCount = await deleteNotification(
            notificationId,
            userId
        );

        if (deletedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully",
        });
    } catch (error) {
        console.error("Delete notification error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete notification",
        });
    }
};

module.exports = {
    getNotificationsController,
    markNotificationAsReadController,
    markAllNotificationsAsReadController,
    deleteNotificationController,
};
