-- AlterTable
ALTER TABLE "review" ADD COLUMN     "hidden_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "review_hidden_at_created_at_idx" ON "review"("hidden_at", "created_at" DESC);
