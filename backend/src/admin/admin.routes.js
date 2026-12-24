
const express = require("express");
const authenticate = require("../middleware/auth.middleware");
const authorizeAdmin = require("../middleware/admin.middleware");

const {
    getAllUsersController,
    getUserByIdController,
    suspendUserController,
    unsuspendUserController,
    getDashboardStatsController,
    getAllMessageViolationsController,
} = require("./admin.controller");

const router = express.Router();

// All routes require authentication and ADMIN role
router.use(
    authenticate, 
    authorizeAdmin
);

// Get all users
router.get(
    "/users", 
    getAllUsersController
);

// Get individual user details
router.get(
    "/users/:userId", 
    getUserByIdController
);

// Suspend a user
router.put(
    "/users/:userId/suspend", 
    suspendUserController
);

// Unsuspend a user
router.put(
    "/users/:userId/unsuspend", 
    unsuspendUserController
);

// Admin dashboard statistics
router.get(
    "/dashboard", 
    getDashboardStatsController
);

// View all message violations
router.get(
    "/message-violations", 
    getAllMessageViolationsController
);

module.exports = router;