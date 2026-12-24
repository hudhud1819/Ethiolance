const prisma = require("../config/prisma");

// Create a review
const createReview = async ({
    contractId,
    reviewerId,
    rating,
    comment,
}) => {
    const contract = await prisma.contract.findUnique({
        where: { id: contractId },
    });

    if (!contract) {
        throw new Error("CONTRACT_NOT_FOUND");
    }

    if (contract.status !== "COMPLETED") {
        throw new Error("CONTRACT_NOT_COMPLETED");
    }

    let revieweeId;

    if (contract.clientId === reviewerId) {
        revieweeId = contract.freelancerId;
    } else if (contract.freelancerId === reviewerId) {
        revieweeId = contract.clientId;
    } else {
        throw new Error("NOT_CONTRACT_PARTICIPANT");
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new Error("INVALID_RATING");
    }

    return prisma.review.create({
        data: {
            contractId,
            reviewerId,
            revieweeId,
            rating,
            comment,
        },
    });
};

// Get reviews received by a user
const getUserReviews = async (userId) => {
    return prisma.review.findMany({
        where: { revieweeId: userId },
        include: {
            reviewer: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                },
            },
            contract: {
                select: {
                    id: true,
                },
            },
        },
        orderBy: { createdAt: "desc" },
    });
};

// Get rating summary for a user
const getUserRatingSummary = async (userId) => {
    const result = await prisma.review.aggregate({
        where: { revieweeId: userId },
        _avg: { rating: true },
        _count: { rating: true },
    });

    return {
        averageRating: result._avg.rating
            ? Number(result._avg.rating.toFixed(1))
            : 0,
        totalReviews: result._count.rating,
    };
};

module.exports = {
    createReview,
    getUserReviews,
    getUserRatingSummary,
};