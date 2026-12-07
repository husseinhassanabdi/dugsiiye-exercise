-- AlterTable
ALTER TABLE "Product"
ADD COLUMN "manufacturer" TEXT,
ADD COLUMN "purpose" TEXT,
ADD COLUMN "barcode" TEXT;

-- AlterTable
ALTER TABLE "ProductAnalysis"
ADD COLUMN "packagingInfo" TEXT,
ADD COLUMN "uncertaintyNotes" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");
