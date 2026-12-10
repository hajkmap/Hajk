import type { DatabaseConnectionInfo } from "../../../api/database/types";

export type GuideContent = "includeData" | "schemaOnly" | "dataOnly";

export interface GuideOptions {
  content: GuideContent;
  compress: boolean;
  clean: boolean;
}

export interface GuideCommands {
  exportCommand: string;
  backupCommand: string;
  createDbCommand: string | null;
  importCommand: string;
  fileName: string;
  schema: string;
}

const PLACEHOLDER_CONNECTION: DatabaseConnectionInfo = {
  host: "DB_HOST",
  port: "5432",
  database: "DB_NAME",
  user: "DB_USER",
  schema: "public",
};

const quote = (value: string) =>
  /^[\w.\-@:/]+$/.test(value) ? value : `"${value}"`;

export function buildGuideCommands(
  options: GuideOptions,
  connection: DatabaseConnectionInfo | null,
): GuideCommands {
  const { host, port, database, user, schema } =
    connection ?? PLACEHOLDER_CONNECTION;
  const server = `-h ${quote(host)} -p ${quote(port)} -U ${quote(user)}`;
  const db = quote(database);
  const fileName = options.compress ? "hajk-backup.sql.gz" : "hajk-backup.sql";
  const dumpBase = `pg_dump ${server} -d ${db} --schema=${quote(schema)} --format=plain --no-owner --no-privileges`;

  const exportArgs = [dumpBase, "--column-inserts"];
  if (options.content === "schemaOnly") exportArgs.push("--schema-only");
  if (options.content === "dataOnly") exportArgs.push("--data-only");
  if (options.clean && options.content !== "dataOnly") {
    exportArgs.push("--clean --if-exists");
  }
  if (options.compress) exportArgs.push("--compress=9");
  exportArgs.push(`--file ${fileName}`);

  const psql = `psql ${server} -d ${db} -v ON_ERROR_STOP=1 --single-transaction`;
  const importCommand = options.compress
    ? `gunzip -c ${fileName} | ${psql}`
    : `${psql} --file ${fileName}`;

  return {
    exportCommand: exportArgs.join(" "),
    backupCommand: `${dumpBase} --clean --if-exists --file hajk-before-import.sql`,
    createDbCommand:
      options.content === "dataOnly" ? null : `createdb ${server} ${db}`,
    importCommand,
    fileName,
    schema,
  };
}
