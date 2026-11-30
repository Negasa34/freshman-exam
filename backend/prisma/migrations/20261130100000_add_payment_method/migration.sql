CREATE TYPE "PaymentMethod" AS ENUM ('TELEBIRR', 'CBE');

ALTER TABLE "Payment"
ADD COLUMN "paymentMethod" "PaymentMethod";
