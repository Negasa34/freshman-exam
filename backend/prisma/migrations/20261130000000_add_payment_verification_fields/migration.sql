ALTER TABLE "Payment"
ADD COLUMN "transactionId" TEXT,
ADD COLUMN "senderPhone" TEXT,
ADD COLUMN "receiptImageUrl" TEXT,
ADD COLUMN "adminNote" TEXT;

CREATE UNIQUE INDEX "Payment_transactionId_key" ON "Payment"("transactionId");