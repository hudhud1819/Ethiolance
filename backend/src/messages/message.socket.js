
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const { sendMessage } = require("./message.service");

let io;

const initializeSocket = (server) => {
    const { Server } = require("socket.io");

    io = new Server(server, {
        cors: {
            origin: process.env.CLIENT_URL || "*",
            methods: ["GET", "POST"],
        },
    });

    // Authenticate every socket connection
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error("Authentication required"));
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const user = await prisma.user.findUnique({
                where: { id: decoded.userId },
                select: {
                    id: true,
                    role: true,
                    tokenVersion: true,
                },
            });

            if (!user || user.tokenVersion !== decoded.tokenVersion) {
                return next(new Error("Invalid or expired token"));
            }

            socket.user = user;

            next();

        } catch (error) {
            next(new Error("Invalid or expired token"));
        }
    });

    io.on("connection", (socket) => {
        console.log(`Authenticated user connected: ${socket.user.id}`);

        // Join a private room belonging to this user
        socket.join(`user:${socket.user.id}`);

        // Join a conversation room
        socket.on("join_conversation", async (conversationId, callback) => {
            const respond = typeof callback === "function"
                ? callback
                : () => {};

            try {
                if (
                    !Number.isInteger(conversationId) ||
                    conversationId <= 0
                ) {
                    return respond({
                        success: false,
                        message: "Invalid conversation ID",
                    });
                }

                const conversation = await prisma.conversation.findUnique({
                    where: { id: conversationId },
                });

                if (!conversation) {
                    return respond({
                        success: false,
                        message: "Conversation not found",
                    });
                }

                if (
                    conversation.clientId !== socket.user.id &&
                    conversation.freelancerId !== socket.user.id
                ) {
                    return respond({
                        success: false,
                        message: "You are not a participant in this conversation",
                    });
                }

                socket.join(`conversation:${conversationId}`);

                return respond({
                    success: true,
                    message: "Joined conversation successfully",
                });

            } catch (error) {
                console.error("Join conversation error:", error);

                return respond({
                    success: false,
                    message: "Unable to join conversation",
                });
            }
        });

        // Send a message through Socket.IO
        socket.on("send_message", async (data, callback) => {
            const respond = typeof callback === "function"
                ? callback
                : () => {};

            try {
                const { conversationId, content } = data || {};

                if (
                    !Number.isInteger(conversationId) ||
                    conversationId <= 0
                ) {
                    return respond({
                        success: false,
                        message: "Invalid conversation ID",
                    });
                }

                if (
                    typeof content !== "string" ||
                    !content.trim() ||
                    content.trim().length > 5000
                ) {
                    return respond({
                        success: false,
                        message: "Message must contain 1–5000 characters",
                    });
                }

                const room = `conversation:${conversationId}`;

                if (!socket.rooms.has(room)) {
                    return respond({
                        success: false,
                        message: "Join the conversation before sending messages",
                    });
                }

                const message = await sendMessage(
                    conversationId,
                    socket.user.id,
                    content.trim()
                );

                // Notify the other participant
                socket.to(room).emit("new_message", message);

                return respond({
                    success: true,
                    message: "Message sent successfully",
                    data: message,
                });

            } catch (error) {
                console.error("Socket message error:", error);

                if (error.message.startsWith("CONTACT_INFO_BLOCKED:")) {
                    return respond({
                        success: false,
                        blocked: true,
                        message: error.message.replace(
                            "CONTACT_INFO_BLOCKED: ",
                            ""
                        ),
                    });
                }

                return respond({
                    success: false,
                    message: error.message || "Unable to send message",
                });
            }
        });

        socket.on("disconnect", () => {
            console.log(`User disconnected: ${socket.user.id}`);
        });
    });

    return io;
};

const getIO = () => {
    if (!io) {
        throw new Error("Socket.IO has not been initialized");
    }

    return io;
};

module.exports = {
    initializeSocket,
    getIO,
};
