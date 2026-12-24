const {
    createConversation,
    getUserConversations,
    sendMessage,
    getConversationMessages,
    markMessagesAsRead,
    getMessageViolations,
} = require("./message.service");
const { getIO } = require("./message.socket");
const { createNotification } = require("../notifications/notification.service");
const prisma = require("../config/prisma");

const createConversationController = async (req, res, next) => {
    try {
        const { freelancerId, jobId } = req.body;

        if (
            !Number.isInteger(freelancerId) ||
            freelancerId <= 0 ||
            !Number.isInteger(jobId) ||
            jobId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid freelancerId and jobId are required",
            });
        }

        const conversation = await createConversation(
            req.user.userId,
            freelancerId,
            jobId
        );

        return res.status(201).json({
            success: true,
            message: "Conversation created successfully",
            conversation,
        });

    } catch (error) {
        if (error.message === "Job not found" ||
            error.message === "Freelancer not found") {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        if (error.message === "Only the job owner can start this conversation") {
            return res.status(403).json({
                success: false,
                message: error.message,
            });
        }

        return next(error);
    }
};


const getUserConversationsController = async (req, res, next) => {
    try {
        const conversations = await getUserConversations(req.user.userId);

        return res.status(200).json({
            success: true,
            conversations,
        });

    } catch (error) {
        return next(error);
    }
};


const sendMessageController = async (req, res, next) => {
    try {
        const conversationId = Number(req.params.conversationId);
        const { content } = req.body;

        if (!Number.isInteger(conversationId) || conversationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        if (typeof content !== "string" || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message content is required",
            });
        }

        const conversation = await prisma.conversation.findUnique({
            where: { id: conversationId },
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const senderId = req.user.userId;

        const recipientId =
            conversation.clientId === senderId
                ? conversation.freelancerId
                : conversation.clientId;

        const message = await sendMessage(
            conversationId,
            senderId,
            content.trim()
        );

        getIO()
            .to(`conversation:${conversationId}`)
            .emit("new_message", message);

        // Notify the other participant
        try {
            await createNotification({
                recipientId,
                type: "NEW_MESSAGE",
                title: "New message",
                message: "You have received a new message.",
                relatedId: conversationId,
                relatedType: "CONVERSATION",
            });
        } catch (error) {
            console.error("Failed to create message notification:", error);
        }

        return res.status(201).json({
            success: true,
            message: "Message sent successfully",
            data: message,
        });

    } catch (error) {
        if (error.message === "Conversation not found") {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        if (error.message === "You are not a participant in this conversation") {
            return res.status(403).json({
                success: false,
                message: error.message,
            });
        }

        if (error.message.startsWith("CONTACT_INFO_BLOCKED:")) {
            return res.status(400).json({
                success: false,
                message: error.message.replace("CONTACT_INFO_BLOCKED: ", ""),
                blocked: true,
            });
        }

        return next(error);
    }
};

const getConversationMessagesController = async (req, res, next) => {
    try {
        const conversationId = Number(req.params.conversationId);

        if (!Number.isInteger(conversationId) || conversationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const messages = await getConversationMessages(
            conversationId,
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            messages,
        });

    } catch (error) {
        if (error.message === "Conversation not found") {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        if (error.message === "You are not a participant in this conversation") {
            return res.status(403).json({
                success: false,
                message: error.message,
            });
        }

        return next(error);
    }
};

const markMessagesAsReadController = async (req, res, next) => {
    try {
        const conversationId = Number(req.params.conversationId);

        if (!Number.isInteger(conversationId) || conversationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const result = await markMessagesAsRead(
            conversationId,
            req.user.userId
        );

        getIO()
            .to(`conversation:${conversationId}`)
            .emit("messages_read", {
                conversationId,
                readerId: req.user.userId,
                updatedCount: result.count,
            });

        return res.status(200).json({
            success: true,
            message: "Messages marked as read",
            updatedCount: result.count,
        });

    } catch (error) {
        if (error.message === "Conversation not found") {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        if (error.message === "You are not a participant in this conversation") {
            return res.status(403).json({
                success: false,
                message: error.message,
            });
        }

        return next(error);
    }
};

const getMessageViolationsController = async (req, res, next) => {
    try {
        const violations = await getMessageViolations();

        return res.status(200).json({
            success: true,
            count: violations.length,
            violations,
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    createConversationController,
    getUserConversationsController,
    sendMessageController,
    getConversationMessagesController,
    markMessagesAsReadController,
    getMessageViolationsController,
};