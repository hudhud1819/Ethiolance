
const express = require("express");
const router = express.Router();

const disputeController = require("./dispute.controller");
const authenticate = require("../middleware/auth.middleware");
const authorizeAdmin = require("../middleware/admin.middleware");

// All dispute routes require authentication
router.use(authenticate);

// Client and freelancer routes
router.post("/", disputeController.createDisputeController);
router.get("/my", disputeController.getMyDisputesController);
router.get("/:disputeId", disputeController.getDisputeByIdController);

// Admin-only routes
router.get(
    "/",
    authorizeAdmin,
    disputeController.getAllDisputesController
);

router.patch(
    "/:disputeId/status",
    authorizeAdmin,
    disputeController.updateDisputeStatusController
);

router.patch(
    "/:disputeId/resolve",
    authorizeAdmin,
    disputeController.resolveDisputeController
);

module.exports = router;
