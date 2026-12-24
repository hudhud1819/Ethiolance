const express = require("express");

const requireAdmin = (req, res, next) => {
    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            success: false,
            message: "Admin access required",
        });
    }

    next();
};

const authenticate = require("../middleware/auth.middleware");

const {
    createConversationController,
    getUserConversationsController,
    sendMessageController,
    getConversationMessagesController,
    markMessagesAsReadController,
    getMessageViolationsController,
} = require("./message.controller");

const router = express.Router();

// Create a conversation
router.post(
    "/conversations",
    authenticate,
    createConversationController
);

// Get logged-in user's conversations
router.get(
    "/conversations",
    authenticate,
    getUserConversationsController
);

// Send a message
router.post(
    "/conversations/:conversationId/messages",
    authenticate,
    sendMessageController
);

// Get all messages in a conversation
router.get(
    "/conversations/:conversationId/messages",
    authenticate,
    getConversationMessagesController
);

// Mark messages as read
router.put(
    "/conversations/:conversationId/read",
    authenticate,
    markMessagesAsReadController
);

router.get(
    "/violations",
    authenticate,
    requireAdmin,
    getMessageViolationsController
);

module.exports = router;