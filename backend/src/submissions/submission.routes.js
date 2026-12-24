const express = require("express");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");

const {
    createSubmissionController,
    requestRevisionController,
    approveSubmissionController,
    getSubmissionController,
} = require("./submission.controller");

const router = express.Router();

// Freelancer submits work
router.post(
    "/:contractId",
    authenticate,
    authorize("FREELANCER"),
    createSubmissionController
);

// Client requests revisions
router.put(
    "/:submissionId/revision",
    authenticate,
    authorize("CLIENT"),
    requestRevisionController
);

// Client approves work
router.put(
    "/:submissionId/approve",
    authenticate,
    authorize("CLIENT"),
    approveSubmissionController
);

// Client or assigned freelancer views submission and feedback
router.get(
    "/:submissionId",
    authenticate,
    getSubmissionController
);

module.exports = router;