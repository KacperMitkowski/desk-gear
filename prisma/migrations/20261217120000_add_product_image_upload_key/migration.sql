-- Obrazek produktu z UploadThing niesie klucz pliku; obrazki z seeda maja NULL (R7, R12).

-- AlterTable
ALTER TABLE "product_image" ADD COLUMN     "upload_key" TEXT;
