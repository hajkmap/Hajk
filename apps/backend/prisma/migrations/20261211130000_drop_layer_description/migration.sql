-- A layer's own description was never shown: Client reads the description
-- of the layer's metadata (Metadata.description).
ALTER TABLE "DisplayLayer" DROP COLUMN "description";
ALTER TABLE "SearchLayer" DROP COLUMN "description";
ALTER TABLE "EditingLayer" DROP COLUMN "description";
