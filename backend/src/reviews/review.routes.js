const express = require("express");
const authenticate = require("../middleware/auth.middleware");
const {
    createReviewController,
    getUserReviewsController,
} = require("./review.controller");

const router = express.Router();

router.post(
    "/", 
    authenticate, 
    createReviewController
);

router.get(
    "/user/:userId", 
    getUserReviewsController
);

module.exports = router;