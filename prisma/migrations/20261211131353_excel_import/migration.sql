-- CreateTable
CREATE TABLE "ExcelImport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fileHash" TEXT NOT NULL,
    "fileMtime" DATETIME NOT NULL,
    "changes" INTEGER NOT NULL,
    "payloadEnc" TEXT NOT NULL
);

-- CreateIndex
CREATE INDEX "ExcelImport_importedAt_idx" ON "ExcelImport"("importedAt");
