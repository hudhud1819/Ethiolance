require("dotenv").config();

const readline = require("readline");
const prisma = require("../src/config/prisma");
const { hashPassword } = require("../src/modules/auth/auth.service");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});

const ask = (question) =>
    new Promise((resolve) => rl.question(question, resolve));

const createAdmin = async () => {
    try {
        const firstName = (await ask("First name: ")).trim();
        const lastName = (await ask("Last name: ")).trim();
        const email = (await ask("Email: ")).trim().toLowerCase();
        const password = await ask("Password: ");

        if (!firstName || !lastName || !email || password.length < 8) {
            console.log("Please provide valid details. Password must be at least 8 characters.");
            return;
        }

        const existingAdmin = await prisma.user.findFirst({
            where: { role: "ADMIN" },
        });

        if (existingAdmin) {
            console.log("An admin account already exists.");
            return;
        }

        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            console.log("This email is already registered.");
            return;
        }

        const hashedPassword = await hashPassword(password);

        const admin = await prisma.user.create({
            data: {
                firstName,
                lastName,
                email,
                password: hashedPassword,
                role: "ADMIN",
                isVerified: true,
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
            },
        });

        console.log("\nAdmin account created successfully!");
        console.log(admin);

    } catch (error) {
        console.error("Admin creation failed:", error);
    } finally {
        rl.close();
        await prisma.$disconnect();
    }
};

createAdmin();