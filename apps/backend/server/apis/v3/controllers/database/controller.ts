import type { Request, Response } from "express";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import log4js from "log4js";
import { assertSafeSegment, resolvePathUnder } from "../../utils/safe-path.ts";

const logger = log4js.getLogger("database.controller");

const TOOL_NAMES = ["pg_dump", "psql"] as const;
type ToolName = (typeof TOOL_NAMES)[number];

interface ToolInfo {
  available: boolean;
  path: string;
  version: string;
}

type Tools = Record<ToolName, ToolInfo>;

interface DatabaseExportRequest {
  includeData?: boolean;
  schemaOnly?: boolean;
  dataOnly?: boolean;
  compress?: boolean;
}

export class DatabaseController {
  private exportDir = path.join(process.cwd(), "exports");

  constructor() {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  /**
   * Health check endpoint for tool availability.
   * Only pg_dump is required by the backend, psql is reported for information.
   */
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const tools = await this.detectPostgreSQLTools();
      const healthy = tools.pg_dump.available;

      res.status(healthy ? 200 : 503).json({
        status: healthy ? "healthy" : "unhealthy",
        timestamp: new Date().toISOString(),
        tools: {
          pg_dump: tools.pg_dump.available,
          psql: tools.psql.available,
        },
        message: healthy
          ? "pg_dump is available"
          : "pg_dump is missing, database export will not work",
      });
    } catch (error) {
      logger.error("Error in health check:", error);
      res.status(500).json({
        status: "error",
        timestamp: new Date().toISOString(),
        error: "Health check failed",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  /**
   * Get tool availability, available exports and the (password-less)
   * connection details that the admin UI uses to build the terminal guide.
   */
  async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const exports = await this.getAvailableExports();
      const tools = await this.detectPostgreSQLTools();

      res.json({
        success: true,
        status: {
          exports,
          tools,
          toolsPathConfigured: Boolean(process.env.PG_TOOLS_PATH),
          connection: this.getConnectionInfo(process.env.PG_CONNECTION_STRING),
          exportDir: this.exportDir,
        },
      });
    } catch (error) {
      logger.error("Error getting database status:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get database status",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  /**
   * Export database as plain SQL using pg_dump
   */
  async exportDatabase(req: Request, res: Response): Promise<void> {
    try {
      const {
        includeData = true,
        schemaOnly = false,
        dataOnly = false,
        compress = false,
      }: DatabaseExportRequest = req.body ?? {};

      const tools = await this.detectPostgreSQLTools();
      if (!tools.pg_dump.available) {
        res.status(400).json({
          success: false,
          error: "pg_dump not available on this system",
        });
        return;
      }

      const connectionString = process.env.PG_CONNECTION_STRING;
      if (!connectionString) {
        res.status(500).json({
          success: false,
          error: "Database connection string not configured",
        });
        return;
      }

      const exportId = randomUUID();
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const fileExtension = compress ? ".sql.gz" : ".sql";
      const fileName = `hajk-export-${timestamp}-${exportId}${fileExtension}`;
      const filePath = path.join(this.exportDir, fileName);

      const { dbname, env } = this.toPgConnection(connectionString);
      const schema = this.getConnectionInfo(connectionString)?.schema ?? "public";
      const args = this.buildPgDumpArgs(dbname, schema, filePath, {
        includeData,
        schemaOnly,
        dataOnly,
        compress,
      });

      logger.info(
        `Database export to ${fileName} started by ${this.userOf(res)}`
      );

      const result = await this.executeCommand(tools.pg_dump.path, args, {
        env,
      });

      if (result.success) {
        const fileStats = fs.statSync(filePath);
        res.json({
          success: true,
          exportId,
          fileName,
          filePath,
          size: fileStats.size,
          format: "sql",
          message: "Database exported successfully",
        });
      } else {
        res.status(500).json({
          success: false,
          error: "Database export failed",
          details: result.error,
        });
      }
    } catch (error) {
      logger.error("Error exporting database:", error);
      res.status(500).json({
        success: false,
        error: "Failed to export database",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  /**
   * Download an export file
   */
  async downloadExport(req: Request, res: Response): Promise<void> {
    const filePath = this.resolveExportPath(req.params.fileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ success: false, error: "Export not found" });
      return;
    }
    logger.info(
      `Database export ${path.basename(filePath)} downloaded by ${this.userOf(res)}`
    );
    res.download(filePath);
  }

  /**
   * Delete an export file
   */
  async deleteExport(req: Request, res: Response): Promise<void> {
    const filePath = this.resolveExportPath(req.params.fileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ success: false, error: "Export not found" });
      return;
    }
    await fs.promises.unlink(filePath);
    logger.info(
      `Database export ${path.basename(filePath)} deleted by ${this.userOf(res)}`
    );
    res.json({ success: true });
  }

  private resolveExportPath(fileName: unknown): string {
    return resolvePathUnder(this.exportDir, assertSafeSegment(fileName));
  }

  private userOf(res: Response): string {
    return (res.locals.authUser as string | undefined) || "unknown user";
  }

  /**
   * Connection details without the password. Used to pre-fill the
   * terminal commands shown in the admin UI.
   */
  private getConnectionInfo(connectionString: string | undefined) {
    if (!connectionString) return null;
    try {
      const url = new URL(connectionString);
      return {
        host: url.hostname,
        port: url.port || "5432",
        database: decodeURIComponent(url.pathname.replace(/^\//, "")),
        user: decodeURIComponent(url.username),
        // Same default as Prisma when no schema is given
        schema: url.searchParams.get("schema") || "public",
      };
    } catch {
      return null;
    }
  }

  /**
   * Detect PostgreSQL tools on the system. If PG_TOOLS_PATH is set, only
   * that directory is used, otherwise common install paths and PATH are searched.
   */
  private async detectPostgreSQLTools(): Promise<Tools> {
    const tools = {} as Tools;
    const configuredDir = this.getConfiguredToolsDir();

    for (const toolName of TOOL_NAMES) {
      try {
        tools[toolName] =
          configuredDir !== undefined
            ? await this.probeExecutable(configuredDir, toolName)
            : await this.findExecutable(toolName);
      } catch (err) {
        logger.warn(`Failed to detect ${toolName}:`, err);
        tools[toolName] = { available: false, path: "", version: "" };
      }
    }

    return tools;
  }

  /**
   * Returns the directory from PG_TOOLS_PATH, null if it's set but invalid
   * (so that nothing is found) and undefined if it's not set at all.
   */
  private getConfiguredToolsDir(): string | null | undefined {
    const dir = process.env.PG_TOOLS_PATH?.trim();
    if (!dir) return undefined;

    if (!path.isAbsolute(dir)) {
      logger.warn(`PG_TOOLS_PATH must be an absolute path, got "${dir}"`);
      return null;
    }
    try {
      if (!fs.statSync(dir).isDirectory()) {
        logger.warn(`PG_TOOLS_PATH "${dir}" is not a directory`);
        return null;
      }
    } catch {
      logger.warn(`PG_TOOLS_PATH "${dir}" does not exist`);
      return null;
    }
    return dir;
  }

  private async probeExecutable(
    dir: string | null,
    toolName: ToolName
  ): Promise<ToolInfo> {
    if (dir === null) return { available: false, path: "", version: "" };

    const exeName = process.platform === "win32" ? `${toolName}.exe` : toolName;
    const candidate = path.join(dir, exeName);
    if (!fs.existsSync(candidate)) {
      return { available: false, path: "", version: "" };
    }

    const result = await this.executeCommand(candidate, ["--version"], {
      silent: true,
    });
    return result.success
      ? { available: true, path: candidate, version: result.stdout.trim() }
      : { available: false, path: "", version: "" };
  }

  /**
   * Find executable in common locations or PATH
   */
  private async findExecutable(toolName: ToolName): Promise<ToolInfo> {
    for (const commonPath of this.getCommonPostgreSQLPaths()) {
      const tool = await this.probeExecutable(commonPath, toolName);
      if (tool.available) return tool;
    }

    const result = await this.executeCommand(toolName, ["--version"], {
      silent: true,
    });
    if (result.success) {
      return { available: true, path: toolName, version: result.stdout.trim() };
    }

    return { available: false, path: "", version: "" };
  }

  /**
   * Get common PostgreSQL installation paths for different platforms
   */
  private getCommonPostgreSQLPaths(): string[] {
    const platform = process.platform;
    const paths: string[] = [];

    const addVersionedBins = (basePath: string, versionPattern: RegExp) => {
      try {
        if (!fs.existsSync(basePath)) return;
        fs.readdirSync(basePath, { withFileTypes: true })
          .filter((d) => d.isDirectory() && versionPattern.test(d.name))
          .map((d) => d.name)
          .sort((a, b) => parseFloat(b) - parseFloat(a))
          .forEach((version) => paths.push(path.join(basePath, version, "bin")));
      } catch (error) {
        logger.debug(`Error scanning ${basePath}`, error);
      }
    };

    if (platform === "win32") {
      addVersionedBins("C:\\Program Files\\PostgreSQL", /^\d+$/);
      addVersionedBins("C:\\Program Files (x86)\\PostgreSQL", /^\d+$/);
    } else if (platform === "darwin") {
      [
        "/usr/local/opt/postgresql",
        "/opt/homebrew/opt/postgresql",
        "/usr/local/Cellar/postgresql",
        "/opt/homebrew/Cellar/postgresql",
      ].forEach((p) => addVersionedBins(p, /^\d+/));
      paths.push("/usr/local/bin", "/opt/homebrew/bin");
    } else {
      addVersionedBins("/usr/lib/postgresql", /^\d+$/);
      addVersionedBins("/opt/postgresql", /^\d+$/);
      paths.push("/usr/bin", "/usr/local/bin");
    }

    return paths;
  }

  /**
   * Turns the connection string into something pg_dump accepts. The password
   * is moved to PGPASSWORD so that it doesn't end up in the process list.
   */
  private toPgConnection(connectionString: string): {
    dbname: string;
    env: NodeJS.ProcessEnv;
  } {
    const env = { ...process.env };
    try {
      const url = new URL(connectionString);

      // Prisma specific parameters that pg_dump doesn't understand
      [
        "schema",
        "search_path",
        "sslmode",
        "sslcert",
        "sslkey",
        "sslrootcert",
      ].forEach((param) => url.searchParams.delete(param));

      if (url.password) {
        env.PGPASSWORD = decodeURIComponent(url.password);
        url.password = "";
      }

      return { dbname: url.toString(), env };
    } catch (error) {
      logger.warn("Could not parse connection string as URL:", error);
      return { dbname: connectionString, env };
    }
  }

  /**
   * Build pg_dump command arguments for a plain SQL export
   */
  private buildPgDumpArgs(
    dbname: string,
    schema: string,
    outputPath: string,
    options: {
      includeData: boolean;
      schemaOnly: boolean;
      dataOnly: boolean;
      compress: boolean;
    }
  ): string[] {
    const args = [
      "--format=plain",
      "--no-owner",
      "--no-privileges",
      `--schema="${schema.replace(/"/g, '""')}"`,
      "--column-inserts",
    ];

    if (options.schemaOnly || (!options.includeData && !options.dataOnly)) {
      args.push("--schema-only");
    } else if (options.dataOnly) {
      args.push("--data-only");
    }

    // For plain format this gzips the whole file
    if (options.compress) {
      args.push("--compress=9");
    }

    args.push("--file", outputPath, "--dbname", dbname);

    return args;
  }

  /**
   * Execute a command and return the result. No shell is used, so arguments
   * (e.g. the connection string) are never interpreted by a shell.
   */
  private async executeCommand(
    command: string,
    args: string[],
    options: { silent?: boolean; env?: NodeJS.ProcessEnv } = {}
  ): Promise<{
    success: boolean;
    stdout: string;
    stderr: string;
    error?: string;
  }> {
    return new Promise((resolve) => {
      const child = spawn(command, args, {
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
        env: options.env ?? process.env,
      });

      let stdout = "";
      let stderr = "";

      child.stdout?.on("data", (data) => {
        stdout += data.toString();
      });

      child.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      child.on("close", (code) => {
        if (code !== 0 && !options.silent) {
          logger.error(`Command failed: ${command} (exit code ${code})`);
          logger.error(`stderr: ${stderr}`);
        }

        resolve({
          success: code === 0,
          stdout,
          stderr,
          error:
            code !== 0
              ? `Command failed with exit code ${code}. stderr: ${stderr}`
              : undefined,
        });
      });

      child.on("error", (error) => {
        if (!options.silent) {
          logger.error(`Command error: ${command}`, error);
        }
        resolve({
          success: false,
          stdout,
          stderr,
          error: error.message,
        });
      });
    });
  }

  /**
   * Get list of available exports
   */
  private async getAvailableExports(): Promise<
    {
      name: string;
      size: number;
      created: Date;
      path: string;
    }[]
  > {
    try {
      const files = await fs.promises.readdir(this.exportDir);
      const exports = [];

      for (const file of files) {
        const filePath = path.join(this.exportDir, file);
        const stats = await fs.promises.stat(filePath);

        if (stats.isFile()) {
          exports.push({
            name: file,
            size: stats.size,
            created: stats.birthtime,
            path: filePath,
          });
        }
      }

      return exports.sort((a, b) => b.created.getTime() - a.created.getTime());
    } catch (error) {
      logger.error("Error getting available exports:", error);
      return [];
    }
  }
}
