-- CreateTable
CREATE TABLE "pending_messages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pending_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pending_messages_userId_createdAt_idx" ON "pending_messages"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "pending_messages" ADD CONSTRAINT "pending_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
