const express = require("express");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const {
    initiatePaymentController,
    initiateContractPaymentController,
    verifyPaymentController,
    getFreelancerPaymentsController
} = require("./payment.controller");

const router = express.Router();

router.post(
    "/milestone/:milestoneId",
    authenticate,
    authorize("CLIENT"),
    initiatePaymentController
);

router.post(
    "/contract/:contractId",
    authenticate,
    authorize("CLIENT"),
    initiateContractPaymentController
);

router.post(
    "/verify/:paymentId",
    authenticate,
    authorize("CLIENT"),
    verifyPaymentController
);

router.get(
    "/freelancer",
    authenticate,
    authorize("FREELANCER"),
    getFreelancerPaymentsController
);

module.exports = router;