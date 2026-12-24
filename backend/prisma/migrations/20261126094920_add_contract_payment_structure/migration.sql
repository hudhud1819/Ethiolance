-- CreateEnum
CREATE TYPE "PaymentStructure" AS ENUM ('SINGLE', 'MILESTONE');

-- AlterTable
ALTER TABLE "Contract" ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "paymentStructure" "PaymentStructure" NOT NULL DEFAULT 'MILESTONE';
