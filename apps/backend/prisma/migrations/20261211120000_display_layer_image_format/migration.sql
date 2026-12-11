-- A layer's image format belongs to the layer, not to its service: layers of
-- one service may use different formats. Existing layers keep their
-- service's format.
ALTER TABLE "DisplayLayer" ADD COLUMN "imageFormat" TEXT NOT NULL DEFAULT 'image/png';

UPDATE "DisplayLayer" AS layer
SET "imageFormat" = service."imageFormat"
FROM "Service" AS service
WHERE layer."serviceId" = service."id";

ALTER TABLE "Service" DROP COLUMN "imageFormat";

-- MapServer and ArcGIS servers.
ALTER TYPE "ServerType" ADD VALUE 'MAPSERVER';
ALTER TYPE "ServerType" ADD VALUE 'ARCGIS';
