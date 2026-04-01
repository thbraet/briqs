-- AlterTable
ALTER TABLE "group_memberships" ADD COLUMN     "hasReceivedFirstBriq" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nudgeSentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "user_conversations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_conversations_userId_key" ON "user_conversations"("userId");

-- AddForeignKey
ALTER TABLE "user_conversations" ADD CONSTRAINT "user_conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
