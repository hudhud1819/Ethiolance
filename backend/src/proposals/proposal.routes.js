const express = require("express");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");

const { createProposalController, getMyProposalsController, getProposalsByJobIdController, acceptProposalController,
        shortlistProposalController, unshortlistProposalController, rejectProposalController, archiveProposalController, restoreArchivedProposalController, } = require("./proposal.controller");

const router = express.Router();

router.post(
    "/:jobId",
    authenticate,
    authorize("FREELANCER"),
    createProposalController
);

router.get(
    "/my",
    authenticate,
    authorize("FREELANCER"),
    getMyProposalsController
);

router.get(
    "/job/:jobId",
    authenticate,
    authorize("CLIENT"),
    getProposalsByJobIdController
)

router.put(
    "/:proposalId/accept",
    authenticate,
    authorize("CLIENT"),
    acceptProposalController
);

router.put(
    "/:proposalId/shortlist",
    authenticate,
    authorize("CLIENT"),
    shortlistProposalController
);

router.put(
    "/:proposalId/unshortlist",
    authenticate,
    authorize("CLIENT"),
    unshortlistProposalController
);

router.put(
    "/:proposalId/reject",
    authenticate,
    authorize("CLIENT"),
    rejectProposalController
);

router.put(
    "/:proposalId/archive",
    authenticate,
    authorize("CLIENT"),
    archiveProposalController
);

router.put(
    "/:proposalId/restore",
    authenticate,
    authorize("CLIENT"),
    restoreArchivedProposalController
);

module.exports = router;  