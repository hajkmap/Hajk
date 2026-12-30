// Turns the rows of the attribute filter into CQL and back.

export const NULL_VALUE = "[null]";

export const FIELD_KINDS = {
  INTEGER: "integer",
  DECIMAL: "decimal",
  TEXT: "text",
  DATE: "date",
  BOOLEAN: "boolean",
};

export const KIND_LABELS = {
  integer: "Heltal",
  decimal: "Decimaltal",
  text: "Text",
  date: "Datum",
  boolean: "Ja/Nej",
};

const OPERATOR_LABELS = {
  "=": "Lika med",
  "!=": "Skilt från",
  ">": "Större än",
  "<": "Mindre än",
  ">=": "Större än eller lika med",
  "<=": "Mindre än eller lika med",
  ILIKE: "Innehåller",
  STARTS: "Börjar med",
  ENDS: "Slutar med",
  IN: "Är något av",
};

const DATE_OPERATOR_LABELS = {
  ">": "Efter",
  "<": "Före",
  ">=": "Från och med",
  "<=": "Till och med",
};

const NUMBER_OPERATORS = ["=", "!=", ">", "<", ">=", "<=", "IN"];
const TEXT_OPERATORS = ["=", "!=", "ILIKE", "STARTS", "ENDS", "IN"];
const DATE_OPERATORS = ["=", "!=", ">", "<", ">=", "<="];
const BOOLEAN_OPERATORS = ["=", "!="];
const ALL_OPERATORS = Object.keys(OPERATOR_LABELS);

export const TEXT_MATCH_OPERATORS = new Set(["ILIKE", "STARTS", "ENDS"]);

export function operatorsForKind(kind) {
  switch (kind) {
    case FIELD_KINDS.INTEGER:
    case FIELD_KINDS.DECIMAL:
      return NUMBER_OPERATORS;
    case FIELD_KINDS.TEXT:
      return TEXT_OPERATORS;
    case FIELD_KINDS.DATE:
      return DATE_OPERATORS;
    case FIELD_KINDS.BOOLEAN:
      return BOOLEAN_OPERATORS;
    default:
      return ALL_OPERATORS;
  }
}

export function operatorLabel(operator, kind) {
  if (kind === FIELD_KINDS.DATE && DATE_OPERATOR_LABELS[operator]) {
    return DATE_OPERATOR_LABELS[operator];
  }
  return OPERATOR_LABELS[operator] || operator;
}

/**
 * Map a DescribeFeatureType type ("int", "xsd:double", "date-time" …) to one
 * of the FIELD_KINDS.
 */
export function kindFromType(type) {
  const t = String(type || "")
    .split(":")
    .pop()
    .toLowerCase();
  if (/^(int|integer|long|short|byte|unsignedint|unsignedlong)$/.test(t)) {
    return FIELD_KINDS.INTEGER;
  }
  if (/^(double|float|decimal|number|real|numeric)$/.test(t)) {
    return FIELD_KINDS.DECIMAL;
  }
  if (/^(date|datetime|date-time|timestamp|time)$/.test(t)) {
    return FIELD_KINDS.DATE;
  }
  if (/^(boolean|bool)$/.test(t)) return FIELD_KINDS.BOOLEAN;
  return FIELD_KINDS.TEXT;
}

let nextRowId = 0;

export const createRow = (props = {}) => ({
  field: "",
  operator: "=",
  value: "",
  logic: "AND",
  ...props,
  id: (nextRowId += 1),
});

export function cloneRows(rows) {
  return (rows || []).map(({ id: _id, ...row }) => createRow(row));
}

// Values picked from the list are kept exactly as the server returned them,
// including surrounding spaces, so they keep matching the list and the data.
// Only typed text is split on commas and trimmed.
export function parseValueList(value) {
  const items = Array.isArray(value)
    ? value.map(String).filter((item) => item.trim() !== "")
    : value == null || value === ""
      ? []
      : String(value)
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
  return [...new Set(items)];
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function nextDay(date) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function quote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function formatField(field) {
  return /^[A-Za-z_][\w.:]*$/.test(field)
    ? field
    : `"${String(field).replace(/"/g, '""')}"`;
}

function isNumeric(value) {
  return value !== "" && !isNaN(Number(value));
}

function normalizeNumber(value) {
  return String(value).trim().replace(",", ".");
}

// Returns a CQL literal for one value, or null if the value can't be used for
// the field's data type (so that a half-typed value never breaks the map).
function formatLiteral(value, kind) {
  if (kind === FIELD_KINDS.INTEGER || kind === FIELD_KINDS.DECIMAL) {
    const number = normalizeNumber(value);
    return isNumeric(number) ? number : null;
  }
  if (kind === FIELD_KINDS.BOOLEAN) {
    const lower = String(value).toLowerCase();
    return lower === "true" || lower === "false" ? lower : null;
  }
  if (kind === FIELD_KINDS.TEXT) return quote(value);
  return isNumeric(value) ? String(value) : quote(value);
}

function formatDatePart(field, operator, date) {
  if (!DATE_PATTERN.test(date)) return null;
  const from = quote(date);
  const to = quote(nextDay(date));
  switch (operator) {
    case "=":
      return `(${field} >= ${from} AND ${field} < ${to})`;
    case "!=":
      // A plain comparison never matches NULL, so those rows would vanish.
      return `(${field} < ${from} OR ${field} >= ${to} OR ${field} IS NULL)`;
    case ">":
      return `${field} >= ${to}`;
    case ">=":
      return `${field} >= ${from}`;
    case "<":
      return `${field} < ${from}`;
    case "<=":
      return `${field} < ${to}`;
    default:
      return null;
  }
}

function formatTextMatch(field, operator, value) {
  const escaped = String(value).replace(/'/g, "''");
  if (operator === "STARTS") return `${field} ILIKE '${escaped}%'`;
  if (operator === "ENDS") return `${field} ILIKE '%${escaped}'`;
  return `${field} ILIKE '%${escaped}%'`;
}

/**
 * Build the CQL for a single row. Returns null when the row is incomplete or
 * its value doesn't fit the field's data type.
 */
export function formatRow(row, kind) {
  if (!row.field || !row.operator) return null;
  const field = formatField(row.field);

  if (row.operator === "IN") {
    const values = parseValueList(row.value);
    if (!values.length) return null;
    const literals = values
      .filter((value) => value !== NULL_VALUE)
      .map((value) => formatLiteral(value, kind))
      .filter((literal) => literal !== null);
    const includesNull = values.includes(NULL_VALUE);
    const inClause = literals.length
      ? `${field} IN (${literals.join(", ")})`
      : "";
    if (includesNull && inClause) return `(${inClause} OR ${field} IS NULL)`;
    if (includesNull) return `${field} IS NULL`;
    return inClause || null;
  }

  const value = Array.isArray(row.value) ? row.value[0] : row.value;
  if (value == null || value === "") return null;

  if (value === NULL_VALUE) {
    return row.operator === "!=" ? `${field} IS NOT NULL` : `${field} IS NULL`;
  }
  if (kind === FIELD_KINDS.DATE) {
    return formatDatePart(field, row.operator, value);
  }
  if (TEXT_MATCH_OPERATORS.has(row.operator)) {
    return formatTextMatch(field, row.operator, value);
  }
  const literal = formatLiteral(value, kind);
  if (literal === null) return null;
  // CQL's not-equal operator is <>, and it never matches NULL. Include those
  // rows so "skilt från" means every object except the chosen value.
  if (row.operator === "!=") {
    return `(${field} <> ${literal} OR ${field} IS NULL)`;
  }
  return `${field} ${row.operator} ${literal}`;
}

/**
 * CQL for "values of `field` after `lastValue`" (or all non-null values when
 * `lastValue` is null). Returns null if the value can't be written as a
 * literal for the field's data type.
 */
export function valuesAfterCql(field, lastValue, kind) {
  if (!field) return null;
  const name = formatField(field);
  if (lastValue == null) return `${name} IS NOT NULL`;
  const literal =
    kind === FIELD_KINDS.DATE || kind === undefined
      ? quote(lastValue)
      : formatLiteral(String(lastValue), kind);
  return literal === null ? null : `${name} > ${literal}`;
}

export function isNullCql(field) {
  return `${formatField(field)} IS NULL`;
}

export function buildCql(rows, kindByField = {}) {
  return rows
    .map((row) => ({ row, part: formatRow(row, kindByField[row.field]) }))
    .filter(({ part }) => part)
    .map(({ row, part }, i) => (i > 0 ? `${row.logic || "AND"} ${part}` : part))
    .join(" ");
}

function parseInList(listText) {
  const values = [];
  const re = /'((?:[^']|'')*)'|([^,\s]+)/g;
  let match;
  while ((match = re.exec(listText || "")) !== null) {
    if (match[1] != null) values.push(match[1].replace(/''/g, "'"));
    else if (/^null$/i.test(match[2])) values.push(NULL_VALUE);
    else values.push(match[2]);
  }
  return values.filter((value) => value != null && value !== "");
}

function textMatchFromPattern(value) {
  const starts = value.startsWith("%");
  const ends = value.endsWith("%");
  if (starts && ends && value.length > 1) {
    return { operator: "ILIKE", value: value.slice(1, -1) };
  }
  if (ends) return { operator: "STARTS", value: value.slice(0, -1) };
  if (starts) return { operator: "ENDS", value: value.slice(1) };
  return { operator: "ILIKE", value };
}

/**
 * Best-effort parser for CQL that wasn't built by this filter (shared links,
 * hand-written filters). Unsupported parts are skipped.
 */
export function parseCql(cql) {
  if (!cql || !cql.trim()) return [];
  const normalized = cql
    .replace(
      /\((\w+)\s+IN\s*\(([^)]*)\)\s+OR\s+\1\s+IS\s+NULL\)/gi,
      (_, field, items) => `${field} IN (${items}, NULL)`
    )
    .replace(
      /\((\w+)\s*<>\s*('[^']*'|-?[0-9.]+|true|false)\s+OR\s+\1\s+IS\s+NULL\)/gi,
      (_, field, literal) => `${field} <> ${literal}`
    );
  const regex =
    /\(|\)|\bAND\b|\bOR\b|\w+\s+IS\s+(?:NOT\s+)?NULL|(\w+)\s+IN\s*\(([^)]*)\)|(\w+)\s*(=|!=|<>|>=|<=|>|<|ILIKE|LIKE)\s*('([^']*)'|-?[0-9.]+|true|false)/gi;

  const parsed = [];
  let lastLogic = "AND";
  const logic = () => (parsed.length === 0 ? "AND" : lastLogic);

  [...normalized.matchAll(regex)].forEach((t) => {
    const token = t[0].trim();
    const upper = token.toUpperCase();
    if (upper === "AND" || upper === "OR") {
      lastLogic = upper;
      return;
    }
    const nullMatch = token.match(/^(\w+)\s+IS\s+(NOT\s+)?NULL$/i);
    if (nullMatch) {
      parsed.push(
        createRow({
          field: nullMatch[1],
          operator: nullMatch[2] ? "!=" : "=",
          value: NULL_VALUE,
          logic: logic(),
        })
      );
      return;
    }
    if (t[1] && t[2] != null) {
      parsed.push(
        createRow({
          field: t[1],
          operator: "IN",
          value: parseInList(t[2]),
          logic: logic(),
        })
      );
      return;
    }
    if (!t[3]) return;
    const operator = t[4].toUpperCase() === "<>" ? "!=" : t[4].toUpperCase();
    const value = t[6] ?? t[5];
    if (operator === "LIKE" || operator === "ILIKE") {
      parsed.push(
        createRow({
          field: t[3],
          ...textMatchFromPattern(value),
          logic: logic(),
        })
      );
      return;
    }
    parsed.push(createRow({ field: t[3], operator, value, logic: logic() }));
  });

  return parsed;
}
