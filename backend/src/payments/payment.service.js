const prisma = require("../config/prisma");

const createChapaError = (message, statusCode = 502) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const getMilestoneForPayment = async (milestoneId) => {
    return await prisma.milestone.findUnique({
        where: {
            id: milestoneId,
        },
        include: {
            contract: {
                include: {
                    client: {
                        select: {
                            id: true,
                            email: true,
                            firstName: true,
                            lastName: true,
                        },
                    },
                },
            },
            payment: true,
        },
    });
};


const getContractForPayment = async (contractId) => {
    return await prisma.contract.findUnique({
        where: { id: contractId },
        include: {
            client: {
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                },
            },
            payment: true,
        },
    });
};

const initializeChapaContractPayment = async (contract) => {
    const secretKey = process.env.CHAPA_SECRET_KEY;

    if (!secretKey || secretKey.includes("•")) {
        throw createChapaError("Chapa configuration is missing or invalid", 500);
    }

    if (contract.payment?.status === "COMPLETED") {
        throw new Error("This contract has already been paid");
    }

    if (contract.payment?.status === "INITIATED" && contract.payment.txRef) {
        throw new Error("A transaction already exists. Verify it before retrying.");
    }

    const txRef = `EL-C-${contract.id}-${Date.now()}`;

    const payment = contract.payment
        ? await prisma.payment.update({
            where: { id: contract.payment.id },
            data: {
                amount: contract.totalAmount,
                txRef,
                status: "INITIATED",
            },
        })
        : await prisma.payment.create({
            data: {
                amount: contract.totalAmount,
                method: "CHAPA",
                txRef,
                status: "INITIATED",
                contract: {
                    connect: { id: contract.id },
                },
            },
        });

    const client = contract.client;

    const payload = {
        amount: String(contract.totalAmount),
        currency: "ETB",
        email: client.email,
        first_name: client.firstName,
        last_name: client.lastName,
        tx_ref: txRef,
        customization: {
            title: "EthioLance",
            description: `Payment for contract ${contract.id}`,
        },
    };

    let response;

    try {
        response = await fetch(
            "https://api.chapa.co/v1/transaction/initialize",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${secretKey}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            }
        );
    } catch (error) {
        throw createChapaError(
            "Could not connect to Chapa. Verify this transaction before retrying."
        );
    }

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.status !== "success" || !result?.data?.checkout_url) {
        await prisma.payment.update({
            where: { id: payment.id },
            data: { status: "FAILED" },
        });
    
        const chapaMessage =
            typeof result?.message === "string"
                ? result.message
                : typeof result?.message === "object" && result.message !== null
                    ? JSON.stringify(result.message)
                    : "Chapa initialization failed";
    
        console.error("Chapa initialization response:", result);
    
        throw createChapaError(chapaMessage);
    }

    return {
        payment,
        checkoutUrl: result.data.checkout_url,
    };
};

const initializeChapaPayment = async (milestone) => {
    const secretKey = process.env.CHAPA_SECRET_KEY;

    if (!secretKey || secretKey.includes("•")) {
        throw createChapaError(
            "Chapa configuration is missing or invalid",
            500
        );
    }

    const existingPayment = milestone.payment;

    if (existingPayment?.status === "COMPLETED") {
        throw new Error("This milestone has already been paid");
    }

    if (existingPayment?.status === "INITIATED" && existingPayment.txRef) {
        throw new Error("A transaction reference already exists. Verify that transaction before retrying.");
    }

    const txRef = `EL-M-${milestone.id}-${Date.now()}`;

    const payment = existingPayment ? await prisma.payment.update({
              where: {
                  id: existingPayment.id,
              },
              data: {
                  amount: milestone.amount,
                  method: "CHAPA",
                  txRef,
                  status: "INITIATED",
              },
          })
        : await prisma.payment.create({
              data: {
                  amount: milestone.amount,
                  method: "CHAPA",
                  txRef,
                  status: "INITIATED",
                  milestone: {
                      connect: {
                          id: milestone.id,
                      },
                  },
              },
          });

    const client = milestone.contract.client;

    const payload = {
        amount: String(milestone.amount),
        currency: "ETB",
        email: client.email,
        first_name: client.firstName,
        last_name: client.lastName,
        tx_ref: txRef,
        customization: {
            title: "EthioLance",
            description: `Payment for milestone ${milestone.id}`,
        },
    };

    let response;

    try {
        response = await fetch(
            "https://api.chapa.co/v1/transaction/initialize",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${secretKey}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            }
        );
    } catch (error) {
        throw createChapaError(
            "Could not connect to Chapa. Verify this transaction before retrying."
        );
    }

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.status !== "success" || !result?.data?.checkout_url) {
        await prisma.payment.update({
            where: {
                id: payment.id,
            },
            data: {
                status: "FAILED",
            },
        });

        throw createChapaError(
            result?.message ||
            `Chapa initialization failed with HTTP ${response.status}`
        );
    }

    return {
        payment,
        checkoutUrl: result.data.checkout_url,
    };
};

const verifyChapaPayment = async (txRef) => {
    const secretKey = process.env.CHAPA_SECRET_KEY;

    if (!secretKey || secretKey.includes("•")) {
        throw createChapaError(
            "Chapa configuration is missing or invalid",
            500
        );
    }

    let response;

    try {
        response = await fetch(
            `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${secretKey}`,
                    "Content-Type": "application/json",
                },
            }
        );
    } catch (error) {
        throw createChapaError(
            "Could not connect to Chapa verification service"
        );
    }

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.status !== "success" || !result?.data) {
        throw createChapaError(
            typeof result?.message === "string"
                ? result.message
                : "Chapa could not verify this transaction"
        );
    }

    return result.data;
};

module.exports = {
    getMilestoneForPayment,
    initializeChapaPayment,
    verifyChapaPayment,
    getContractForPayment,
    initializeChapaContractPayment,
};
