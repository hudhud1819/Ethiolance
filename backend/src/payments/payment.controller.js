const prisma = require("../config/prisma");

const {
    getMilestoneForPayment,
    initializeChapaPayment,
    getContractForPayment,
    initializeChapaContractPayment,
    verifyChapaPayment,
} = require("./payment.service");
const { createNotification } = require("../notifications/notification.service");

const initiatePaymentController = async (req, res) => {
    const milestoneId = Number(req.params.milestoneId);

    if (!Number.isInteger(milestoneId) || milestoneId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid milestone ID",
        });
    }

    const milestone = await getMilestoneForPayment(milestoneId);

    if (!milestone) {
        return res.status(404).json({
            success: false,
            message: "Milestone not found",
        });
    }

    if (milestone.contract.clientId !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: "Only the contract owner can initiate payment",
        });
    }

    const activeDispute = await prisma.dispute.findFirst({
        where: {
            milestoneId,
            status: {
                in: ["OPEN", "UNDER_REVIEW"],
            },
        },
    });
    
    if (activeDispute) {
        return res.status(409).json({
            success: false,
            message: "Payment cannot be initiated while this milestone has an active dispute.",
        });
    }

    if (milestone.status !== "APPROVED") {
        return res.status(400).json({
            success: false,
            message: "Only approved milestones can be paid",
        });
    }

    if (milestone.payment?.status === "COMPLETED") {
        return res.status(409).json({
            success: false,
            message: "This milestone has already been paid",
        });
    }

    if (
        milestone.payment?.status === "INITIATED" &&
        milestone.payment.txRef
    ) {
        return res.status(409).json({
            success: false,
            message:
                "A Chapa transaction already exists. Verify it before retrying.",
        });
    }

    const { payment, checkoutUrl } =
        await initializeChapaPayment(milestone);

    return res.status(200).json({
        success: true,
        message: "Chapa checkout initialized successfully",
        payment,
        checkoutUrl,
    });
};


const initiateContractPaymentController = async (req, res, next) => {
    try {
        const contractId = Number(req.params.contractId);

        if (!Number.isInteger(contractId) || contractId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid contract ID",
            });
        }

        const contract = await getContractForPayment(contractId);

        if (!contract) {
            return res.status(404).json({
                success: false,
                message: "Contract not found",
            });
        }

        if (contract.clientId !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: "Only the contract client can initiate payment",
            });
        }

        if (contract.paymentStructure !== "SINGLE") {
            return res.status(400).json({
                success: false,
                message: "This endpoint is only for SINGLE payment contracts",
            });
        }

        if (contract.status !== "COMPLETED") {
            return res.status(400).json({
                success: false,
                message: "Work must be approved before payment",
            });
        }

        if (contract.payment?.status === "COMPLETED") {
            return res.status(409).json({
                success: false,
                message: "This contract has already been paid",
            });
        }

        if (contract.payment?.status === "INITIATED" && contract.payment.txRef) {
            return res.status(409).json({
                success: false,
                message: "A transaction already exists. Verify it before retrying.",
            });
        }

        const { payment, checkoutUrl } =
            await initializeChapaContractPayment(contract);

        return res.status(200).json({
            success: true,
            message: "Contract payment initialized successfully",
            payment,
            checkoutUrl,
        });

    } catch (error) {
        return next(error);
    }
};

const verifyPaymentController = async (req, res, next) => {
    try {
        const paymentId = Number(req.params.paymentId);

        if (!Number.isInteger(paymentId) || paymentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID",
            });
        }

        const payment = await prisma.payment.findUnique({
            where: { id: paymentId },
            include: {
                milestone: {
                    include: {
                        contract: {
                            include: {
                                proposal: {
                                    select: { jobId: true },
                                },
                            },
                        },
                    },
                },
                contract: true,
            },
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found",
            });
        }

        const isMilestonePayment = Boolean(payment.milestone);
        const isContractPayment = Boolean(payment.contract);

        if (isMilestonePayment === isContractPayment) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment target",
            });
        }

        const contract = isMilestonePayment
            ? payment.milestone.contract
            : payment.contract;

        if (contract.clientId !== req.user.userId) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to verify this payment",
            });
        }

        if (payment.status === "COMPLETED") {
            return res.status(200).json({
                success: true,
                message: "Payment already completed",
                payment,
            });
        }

        if (!payment.txRef) {
            return res.status(400).json({
                success: false,
                message: "Transaction reference is missing",
            });
        }

        if (isMilestonePayment) {
            const activeDispute = await prisma.dispute.findFirst({
                where: {
                    milestoneId: payment.milestoneId,
                    status: {
                        in: ["OPEN", "UNDER_REVIEW"],
                    },
                },
            });
        
            if (activeDispute) {
                return res.status(409).json({
                    success: false,
                    message: "Payment verification is blocked while this milestone has an active dispute.",
                });
            }
        }

        if (isMilestonePayment) {
            if (payment.milestone.status !== "APPROVED") {
                return res.status(400).json({
                    success: false,
                    message: "Milestone must be approved before payment verification",
                });
            }
        } else {
            if (
                contract.paymentStructure !== "SINGLE" ||
                contract.status !== "COMPLETED"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Contract must be completed before payment verification",
                });
            }
        }

        const chapaData = await verifyChapaPayment(payment.txRef);

        if (
            chapaData.status !== "success" ||
            chapaData.tx_ref !== payment.txRef ||
            Number(chapaData.amount) !== Number(payment.amount) ||
            chapaData.currency !== "ETB"
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment verification failed",
            });
        }

        const result = await prisma.$transaction(async (tx) => {
            const updatedPayment = await tx.payment.update({
                where: { id: payment.id },
                data: { status: "COMPLETED" },
            });

            let contractCompleted = false;

            if (isMilestonePayment) {
                await tx.milestone.update({
                    where: { id: payment.milestoneId },
                    data: { status: "PAID" },
                });

                // Check whether any unpaid milestones remain
                const unpaidMilestone = await tx.milestone.findFirst({
                    where: {
                        contractId: contract.id,
                        status: { not: "PAID" },
                    },
                });

                // Complete contract and job when all milestones are paid
                if (!unpaidMilestone) {
                    await tx.contract.update({
                        where: { id: contract.id },
                        data: { status: "COMPLETED" },
                    });

                    await tx.job.update({
                        where: {
                            id: contract.proposal.jobId,
                        },
                        data: { status: "COMPLETED" },
                    });

                    contractCompleted = true;
                }
            }

            return {
                payment: updatedPayment,
                contractCompleted,
            };
        });

        // Notify both client and freelancer about completed payment
        const notificationRecipients = [
            {
                recipientId: contract.clientId,
                message: `Your payment of ${payment.amount} ETB has been successfully completed.`,
            },
            {
                recipientId: contract.freelancerId,
                message: `A payment of ${payment.amount} ETB has been successfully completed for your work.`,
            },
        ];

        for (const recipient of notificationRecipients) {
            try {
                await createNotification({
                    recipientId: recipient.recipientId,
                    type: "PAYMENT_COMPLETED",
                    title: "Payment completed",
                    message: recipient.message,
                    relatedId: payment.id,
                    relatedType: "PAYMENT",
                });
            } catch (error) {
                console.error(
                    "Failed to create payment notification:",
                    error
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Payment verified successfully",
            payment: result.payment,
            contractCompleted: result.contractCompleted,
        });

    } catch (error) {
        return next(error);
    }
};

const getFreelancerPaymentsController = async (req, res, next) => {
    try {
        const freelancerId = req.user.userId;

        const payments = await prisma.payment.findMany({
            where: {
                OR: [
                    {
                        milestone: {
                            contract: {
                                freelancerId: freelancerId,
                            },
                        },
                    },
                    {
                        contract: {
                            freelancerId: freelancerId,
                        },
                    },
                ],
            },
            include: {
                milestone: {
                    select: {
                        id: true,
                        title: true,
                        contractId: true,
                    },
                },
                contract: {
                    select: {
                        id: true,
                        paymentStructure: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        const totalEarnings = payments
            .filter(payment => payment.status === "COMPLETED")
            .reduce((total, payment) => total + payment.amount, 0);

        return res.status(200).json({
            success: true,
            totalEarnings,
            currency: "ETB",
            payments,
        });

    } catch (error) {
        return next(error);
    }
};

module.exports = {
    initiatePaymentController,
    initiateContractPaymentController,
    verifyPaymentController,
    getFreelancerPaymentsController,
};