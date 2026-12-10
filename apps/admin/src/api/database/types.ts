export interface DatabaseTool {
  available: boolean;
  path: string;
  version: string;
}

export interface DatabaseConnectionInfo {
  host: string;
  port: string;
  database: string;
  user: string;
  schema: string;
}

export interface DatabaseStatus {
  exports: {
    name: string;
    size: number;
    created: string;
    path: string;
  }[];
  tools: {
    pg_dump: DatabaseTool;
    psql: DatabaseTool;
  };
  toolsPathConfigured: boolean;
  connection: DatabaseConnectionInfo | null;
  exportDir: string;
}

export interface DatabaseExportRequest {
  includeData?: boolean;
  schemaOnly?: boolean;
  dataOnly?: boolean;
  compress?: boolean;
}

export interface DatabaseExportResponse {
  success: boolean;
  exportId: string;
  fileName: string;
  filePath: string;
  size: number;
  format: string;
  message: string;
}
