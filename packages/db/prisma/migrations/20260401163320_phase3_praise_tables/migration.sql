-- AlterTable
ALTER TABLE "groups" ADD COLUMN     "customEmoji" TEXT,
ADD COLUMN     "minSummaryThreshold" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "praiseWindowMinutes" INTEGER NOT NULL DEFAULT 240,
ADD COLUMN     "summaryChannelConversationId" TEXT,
ADD COLUMN     "summaryTime" TEXT;

-- CreateTable
CREATE TABLE "praise_messages" (
    "id" TEXT NOT NULL,
    "teamsMessageId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "initiatorId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "reason" TEXT,
    "channelConversationId" TEXT NOT NULL,
    "windowClosesAt" TIMESTAMP(3) NOT NULL,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "praise_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "praise_reactions" (
    "id" TEXT NOT NULL,
    "praiseId" TEXT NOT NULL,
    "reactorId" TEXT NOT NULL,
    "credited" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "praise_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "summary_logs" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "totalBriqs" INTEGER NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "summary_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "praise_messages_teamsMessageId_key" ON "praise_messages"("teamsMessageId");

-- CreateIndex
CREATE INDEX "praise_messages_windowClosesAt_settledAt_idx" ON "praise_messages"("windowClosesAt", "settledAt");

-- CreateIndex
CREATE UNIQUE INDEX "praise_reactions_praiseId_reactorId_key" ON "praise_reactions"("praiseId", "reactorId");

-- CreateIndex
CREATE INDEX "summary_logs_groupId_postedAt_idx" ON "summary_logs"("groupId", "postedAt");

-- AddForeignKey
ALTER TABLE "praise_messages" ADD CONSTRAINT "praise_messages_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "praise_reactions" ADD CONSTRAINT "praise_reactions_praiseId_fkey" FOREIGN KEY ("praiseId") REFERENCES "praise_messages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summary_logs" ADD CONSTRAINT "summary_logs_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
