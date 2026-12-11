-- A display layer's id in a v2 layers.json. Links, bookmarks and documents
-- made before v3 name layers by it; Client translates it to the layer's id.
ALTER TABLE "DisplayLayer" ADD COLUMN "legacyId" TEXT;
CREATE UNIQUE INDEX "DisplayLayer_legacyId_key" ON "DisplayLayer"("legacyId");
