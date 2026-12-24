const {
    createReview,
    getUserReviews,
    getUserRatingSummary,
} = require("./review.service");

// Submit a review
const createReviewController = async (req, res) => {
    try {
        const contractId = Number(req.body.contractId);
        const rating = Number(req.body.rating);
        const comment = req.body.comment?.trim() || null;
        const reviewerId = req.user.userId;

        if (!Number.isInteger(contractId) || contractId <= 0) {
            return res.status(400).json({
                message: "A valid contract ID is required.",
            });
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                message: "Rating must be an integer between 1 and 5.",
            });
        }

        if (comment !== null && typeof comment !== "string") {
            return res.status(400).json({
                message: "Comment must be text.",
            });
        }

        if (comment && comment.length > 2000) {
            return res.status(400).json({
                message: "Comment cannot exceed 2000 characters.",
            });
        }

        const review = await createReview({
            contractId,
            reviewerId,
            rating,
            comment,
        });

        return res.status(201).json({
            message: "Review submitted successfully.",
            review,
        });
    } catch (error) {
        const errors = {
            CONTRACT_NOT_FOUND: [404, "Contract not found."],
            CONTRACT_NOT_COMPLETED: [400, "You can only review completed contracts."],
            NOT_CONTRACT_PARTICIPANT: [403, "You are not a participant in this contract."],
            INVALID_RATING: [400, "Rating must be between 1 and 5."],
        };

        if (errors[error.message]) {
            const [status, message] = errors[error.message];
            return res.status(status).json({ message });
        }

        if (error.code === "P2002") {
            return res.status(409).json({
                message: "You have already reviewed this contract.",
            });
        }

        console.error("Create review error:", error);

        return res.status(500).json({
            message: "Failed to submit review.",
        });
    }
};

// Get reviews received by a user
const getUserReviewsController = async (req, res) => {
    try {
        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "Invalid user ID.",
            });
        }

        const reviews = await getUserReviews(userId);
        const summary = await getUserRatingSummary(userId);

        return res.status(200).json({
            summary,
            totalReviews: reviews.length,
            reviews,
        });
    } catch (error) {
        console.error("Get user reviews error:", error);

        return res.status(500).json({
            message: "Failed to retrieve reviews.",
        });
    }
};

module.exports = {
    createReviewController,
    getUserReviewsController,
};