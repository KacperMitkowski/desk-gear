-- Opinie produktów (#79, P1): opinia znika razem z użytkownikiem albo produktem (R16).

-- CreateTable
CREATE TABLE "review" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "review_user_id_product_id_key" ON "review"("user_id", "product_id");

-- CreateIndex
CREATE INDEX "review_product_id_created_at_idx" ON "review"("product_id", "created_at");

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CHECK niewyrażalny w schema.prisma: ocena to liczba całkowita 1-5 (R3).
ALTER TABLE "review"
  ADD CONSTRAINT "review_rating_check"
  CHECK ("rating" BETWEEN 1 AND 5);

-- CHECK niewyrażalny w schema.prisma: tekst po obcięciu spacji z obu końców ma 10-2000 znaków (R4).
ALTER TABLE "review"
  ADD CONSTRAINT "review_text_length_check"
  CHECK (char_length(btrim("text")) BETWEEN 10 AND 2000);
