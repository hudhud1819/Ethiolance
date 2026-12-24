-- CreateTable
CREATE TABLE "MessageViolation" (
    "id" SERIAL NOT NULL,
    "conversationId" INTEGER NOT NULL,
    "senderId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageViolation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MessageViolation_conversationId_createdAt_idx" ON "MessageViolation"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "MessageViolation_senderId_createdAt_idx" ON "MessageViolation"("senderId", "createdAt");

-- AddForeignKey
ALTER TABLE "MessageViolation" ADD CONSTRAINT "MessageViolation_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageViolation" ADD CONSTRAINT "MessageViolation_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
