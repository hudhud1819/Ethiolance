const prisma = require("../config/prisma");

const createConversation = async (clientId, freelancerId, jobId) => {
    const job = await prisma.job.findUnique({
        where: { id: jobId },
    });

    if (!job) {
        throw new Error("Job not found");
    }

    if (job.clientId !== clientId) {
        throw new Error("Only the job owner can start this conversation");
    }

    const freelancer = await prisma.user.findUnique({
        where: { id: freelancerId },
    });

    if (!freelancer || freelancer.role !== "FREELANCER") {
        throw new Error("Freelancer not found");
    }

    const existingConversation = await prisma.conversation.findUnique({
        where: {
            jobId_freelancerId: {
                jobId,
                freelancerId,
            },
        },
    });

    if (existingConversation) {
        return existingConversation;
    }

    return prisma.conversation.create({
        data: {
            clientId,
            freelancerId,
            jobId,
        },
    });
};


const getUserConversations = async (userId) => {
    return prisma.conversation.findMany({
        where: {
            OR: [
                { clientId: userId },
                { freelancerId: userId },
            ],
        },
        include: {
            client: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
            freelancer: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
            job: {
                select: {
                    id: true,
                    title: true,
                },
            },
            messages: {
                orderBy: {
                    createdAt: "desc",
                },
                take: 1,
            },
        },
        orderBy: {
            updatedAt: "desc",
        },
    });
};

const detectContactInformation = (content) => {
    const text = content.toLowerCase();

    if (/\b[A-Z0-9._%+-]+\s*@\s*[A-Z0-9.-]+\s*\.\s*[A-Z]{2,}\b/i.test(content)) {
        return {
            type: "EMAIL",
            message: "Email addresses cannot be shared before a contract is active."
        };
    }

    if (/(?:\+?\d[\d\s().-]{7,}\d)/.test(content)) {
        return {
            type: "PHONE_NUMBER",
            message: "Phone numbers cannot be shared before a contract is active."
        };
    }

    if (/\b(?:https?:\/\/|www\.)\S+/i.test(content) ||
        /\b[a-z0-9-]+\.(?:com|net|org|io|co|me)\b/i.test(content)) {
        return {
            type: "EXTERNAL_LINK",
            message: "External links cannot be shared before a contract is active."
        };
    }

    const platforms = [
        "whatsapp", "telegram", "instagram",
        "facebook", "snapchat", "viber",
        "signal", "skype"
    ];

    if (platforms.some(platform => text.includes(platform))) {
        return {
            type: "MESSAGING_PLATFORM",
            message: "Sharing social media or messaging contacts is not allowed before a contract is active."
        };
    }

    if (/@[a-z0-9_.]{2,}/i.test(content)) {
        return {
            type: "SOCIAL_HANDLE",
            message: "Social media usernames cannot be shared before a contract is active."
        };
    }

    if (/\b(call me|text me|contact me|dm me|message me outside|reach me outside)\b/i.test(content)) {
        return {
            type: "OFF_PLATFORM_REQUEST",
            message: "Taking conversations outside EthioLance is not allowed before a contract is active."
        };
    }

    return null;
};

const sendMessage = async (conversationId, senderId, content) => {
    const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
    });

    if (!conversation) {
        throw new Error("Conversation not found");
    }

    if (
        conversation.clientId !== senderId &&
        conversation.freelancerId !== senderId
    ) {
        throw new Error("You are not a participant in this conversation");
    }

    // Check whether this conversation has an activated contract
    const activatedContract = await prisma.contract.findFirst({
        where: {
            clientId: conversation.clientId,
            freelancerId: conversation.freelancerId,
            proposal: {
                jobId: conversation.jobId,
            },
            status: {
                in: ["ACTIVE", "COMPLETED"],
            },
        },
    });

    if (!activatedContract) {
        const violation = detectContactInformation(content);
    
        if (violation) {
            await prisma.messageViolation.create({
                data: {
                    conversationId,
                    senderId,
                    type: violation.type,
                },
            });
    
            throw new Error(
                `CONTACT_INFO_BLOCKED: ${violation.message}`
            );
        }
    }

    const message = await prisma.message.create({
        data: {
            conversationId,
            senderId,
            content,
        },
    });

    await prisma.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
    });

    return message;
};

const getConversationMessages = async (conversationId, userId) => {
    const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
    });

    if (!conversation) {
        throw new Error("Conversation not found");
    }

    if (
        conversation.clientId !== userId &&
        conversation.freelancerId !== userId
    ) {
        throw new Error("You are not a participant in this conversation");
    }

    return prisma.message.findMany({
        where: { conversationId },
        include: {
            sender: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
        },
        orderBy: { createdAt: "asc" },
    });
};

const markMessagesAsRead = async (conversationId, userId) => {
    const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
    });

    if (!conversation) {
        throw new Error("Conversation not found");
    }

    if (
        conversation.clientId !== userId &&
        conversation.freelancerId !== userId
    ) {
        throw new Error("You are not a participant in this conversation");
    }

    return prisma.message.updateMany({
        where: {
            conversationId,
            senderId: { not: userId },
            isRead: false,
        },
        data: {
            isRead: true,
        },
    });
};

const getMessageViolations = async () => {
    return prisma.messageViolation.findMany({
        include: {
            sender: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
            conversation: {
                select: {
                    id: true,
                    jobId: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });
};

module.exports = {
    createConversation,
    getUserConversations,
    sendMessage,
    getConversationMessages,
    markMessagesAsRead,
    getMessageViolations,
};