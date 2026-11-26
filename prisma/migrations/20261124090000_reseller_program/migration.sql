-- CreateEnum
CREATE TYPE "ResellerStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymentMethod" VARCHAR(40),
ADD COLUMN     "reseller" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "resellerEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "resellerPriceMinor" INTEGER;

-- CreateTable
CREATE TABLE "ResellerMembership" (
    "userId" TEXT NOT NULL,
    "status" "ResellerStatus" NOT NULL DEFAULT 'ACTIVE',
    "activatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ResellerMembership_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ResellerApplication" (
    "id" TEXT NOT NULL,
    "reference" VARCHAR(40) NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "location" VARCHAR(120) NOT NULL,
    "experience" VARCHAR(2000) NOT NULL,
    "channels" VARCHAR(1000) NOT NULL,
    "volume" VARCHAR(100) NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "termsVersion" CHAR(64) NOT NULL,
    "termsAcceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResellerApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResellerCode" (
    "id" TEXT NOT NULL,
    "hash" CHAR(64) NOT NULL,
    "userId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "redeemedAt" TIMESTAMP(3),
    "redeemedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResellerCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResellerSettings" (
    "id" TEXT NOT NULL DEFAULT 'program',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "applicationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "content" JSONB NOT NULL,
    "whatsapp" VARCHAR(15) NOT NULL DEFAULT '',
    "expiryDays" INTEGER NOT NULL DEFAULT 7,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResellerSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResellerAudit" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "targetId" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResellerAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ResellerApplication_reference_key" ON "ResellerApplication"("reference");

-- CreateIndex
CREATE INDEX "ResellerApplication_userId_createdAt_idx" ON "ResellerApplication"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ResellerApplication_status_createdAt_idx" ON "ResellerApplication"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ResellerCode_hash_key" ON "ResellerCode"("hash");

-- CreateIndex
CREATE INDEX "ResellerCode_userId_idx" ON "ResellerCode"("userId");

-- CreateIndex
CREATE INDEX "ResellerAudit_createdAt_idx" ON "ResellerAudit"("createdAt");

-- AddForeignKey
ALTER TABLE "ResellerMembership" ADD CONSTRAINT "ResellerMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResellerApplication" ADD CONSTRAINT "ResellerApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResellerCode" ADD CONSTRAINT "ResellerCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResellerCode" ADD CONSTRAINT "ResellerCode_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "ResellerApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
