const prisma = require("../config/prisma");
const { getIO } = require("../messages/message.socket");

// Create a notification
const createNotification = async ({
    recipientId,
    type,
    title,
    message,
    relatedId = null,
    relatedType = null,
}) => {
    // Save notification in PostgreSQL
    const notification = await prisma.notification.create({
        data: {
            recipientId,
            type,
            title,
            message,
            relatedId,
            relatedType,
        },
    });

    // Send notification instantly to recipient
    try {
        const io = getIO();

        io.to(`user:${recipientId}`).emit(
            "new_notification",
            notification
        );
    } catch (error) {
        console.error("Notification socket delivery error:", error.message);
    }

    return notification;
};


// Get user's notifications
const getUserNotifications = async (userId, page = 1, limit = 20) => {
    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
        prisma.notification.findMany({
            where: { recipientId: userId },
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
        }),
        prisma.notification.count({
            where: { recipientId: userId },
        }),
        prisma.notification.count({
            where: {
                recipientId: userId,
                isRead: false,
            },
        }),
    ]);

    return {
        notifications,
        total,
        unreadCount,
        page,
        totalPages: Math.ceil(total / limit),
    };
};

// Mark one notification as read
const markNotificationAsRead = async (notificationId, userId) => {
    const result = await prisma.notification.updateMany({
        where: {
            id: notificationId,
            recipientId: userId,
            isRead: false,
        },
        data: { isRead: true },
    });

    return result.count;
};

// Mark all notifications as read
const markAllNotificationsAsRead = async (userId) => {
    const result = await prisma.notification.updateMany({
        where: {
            recipientId: userId,
            isRead: false,
        },
        data: { isRead: true },
    });

    return result.count;
};

// Delete one notification
const deleteNotification = async (notificationId, userId) => {
    const result = await prisma.notification.deleteMany({
        where: {
            id: notificationId,
            recipientId: userId,
        },
    });

    return result.count;
};

module.exports = {
    createNotification,
    getUserNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
};
