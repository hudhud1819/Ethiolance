const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const errorMiddleware = require("./src/middleware/error.middleware");
const authRoutes = require("./src/modules/auth/auth.routes");
const userRoutes = require("./src/modules/users/user.routes");
const jobRoutes = require("./src/jobs/job.routes");
const proposalRoutes = require("./src/proposals/proposal.routes");
const contractRoutes = require("./src/contracts/contract.routes");
const milestoneRoutes = require("./src/milestones/milestone.routes");
const paymentRoutes = require("./src/payments/payment.routes");
const profileRoutes = require("./src/profiles/profile.routes");
const submissionRoutes = require("./src/submissions/submission.routes");
const messageRoutes = require("./src/messages/message.routes");
const notificationRoutes = require("./src/notifications/notification.routes");
const reviewRoutes = require("./src/reviews/review.routes");
const adminRoutes = require("./src/admin/admin.routes");
const disputeRoutes = require("./src/disputes/dispute.routes");

const app = express();

const configuredFrontendOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        const isLocalFrontend = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");

        if (!origin || isLocalFrontend || configuredFrontendOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/proposals", proposalRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api/milestones", milestoneRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/disputes", disputeRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to EthioLance API",
    });
});

app.use(errorMiddleware);

module.exports = app;
