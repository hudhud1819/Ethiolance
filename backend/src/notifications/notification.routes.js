
const express = require("express");
const authenticate = require("../middleware/auth.middleware");

const {
    getNotificationsController,
    markNotificationAsReadController,
    markAllNotificationsAsReadController,
    deleteNotificationController,
} = require("./notification.controller");

const router = express.Router();

// Get notifications
router.get(
    "/", 
    authenticate, 
    getNotificationsController
);

// Mark all notifications as read
router.put(
    "/read-all", 
    authenticate, 
    markAllNotificationsAsReadController
);

// Mark one notification as read
router.put(
    "/:notificationId/read", 
    authenticate, 
    markNotificationAsReadController
);

// Delete one notification
router.delete(
    "/:notificationId", 
    authenticate, 
    deleteNotificationController
);

module.exports = router;
