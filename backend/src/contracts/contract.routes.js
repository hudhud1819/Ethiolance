const express = require("express");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");

const { acceptContractController, getContractDetailsController, declineContractController } = require("./contract.controller");

const router = express.Router();

router.get("/:contractId", authenticate, getContractDetailsController);

router.put(
    "/:contractId/accept",
    authenticate,
    authorize("FREELANCER"),
    acceptContractController
);

router.put(
    "/:contractId/decline",
    authenticate,
    authorize("FREELANCER"),
    declineContractController
);

module.exports = router;
