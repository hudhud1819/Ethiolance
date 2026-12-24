
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

const authenticate = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authentication Token is required",
        });
    }

    const token = authHeader.split(" ")[1];

    let decoded;

    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        const message = error.name === "TokenExpiredError"
            ? "Login session expired. Please sign in again."
            : "Login token is invalid. Please sign in again.";

        return res.status(401).json({
            success: false,
            message,
        });
    }

    try {
        const user = await prisma.user.findUnique({
            where: {
                id: decoded.userId,
            },
            select: {
                id: true,
                role: true,
                tokenVersion: true,
                isSuspended: true,
            },
        });

        if (!user || decoded.tokenVersion !== user.tokenVersion) {
            return res.status(401).json({
                success: false,
                message: "Session expired. Please log in again.",
            });
        }

        if (user.isSuspended) {
            return res.status(403).json({
                success: false,
                message: "Your account has been suspended. Please contact support.",
            });
        }

        req.user = {
            ...decoded,
            role: user.role,
        };

        next();
    } catch (error) {
        next(error);
    }
};

module.exports = authenticate;
