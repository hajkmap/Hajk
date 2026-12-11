-- A map's search and editing layers are those its tools name. The search and
-- editing layers placed on maps directly were no longer read; remove them.
DELETE FROM "LayerInstance"
WHERE "mapId" IS NOT NULL
  AND "displayLayerId" IS NULL;
