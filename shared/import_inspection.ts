import currentSchema from './flowlens.schema.json';
import legacySchema from './legacy-v2.schema.json';
import type { Investigation, InvestigationNode, SourceReference } from './inspection';

type Schema = {
  $ref?: string;
  oneOf?: Schema[];
  allOf?: Schema[];
  if?: Schema;
  then?: Schema;
  type?: string;
  const?: unknown;
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, Schema | undefined>;
  additionalProperties?: boolean;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minimum?: number;
};

type AnalysisSchema = Schema & { $defs: Record<string, Schema> };

/**
 * Validate imported data using the same JSON Schema that the AI receives.
 * Only the keywords used by the versioned FlowLens schema are implemented.
 * Keep this validator aligned with the versioned schema when its keywords change.
 */
function validate(value: unknown, rule: Schema, path: string, schema: AnalysisSchema): string | undefined {
  if (rule.$ref) {
    const name = rule.$ref.replace('#/$defs/', '');
    const target = schema.$defs[name];
    return target ? validate(value, target, path, schema) : `Unknown schema reference at ${path}`;
  }
  for (const part of rule.allOf ?? []) {
    const error = validate(value, part, path, schema);
    if (error) return error;
  }
  if (rule.if && rule.then && !validate(value, rule.if, path, schema)) {
    const error = validate(value, rule.then, path, schema);
    if (error) return error;
  }
  if (rule.oneOf) {
    const kind = (value as { kind?: unknown } | null | undefined)?.kind;
    const matching = rule.oneOf.find(option => option.properties?.kind?.const === kind && kind !== undefined);
    if (matching) {
      const error = validate(value, matching, path, schema);
      if (error) return error;
    }
    const valid = matching ? [matching] : rule.oneOf.filter(option => !validate(value, option, path, schema));
    if (valid.length !== 1) return `${path} must match exactly one allowed shape`;
  }
  if (rule.const !== undefined && value !== rule.const) return `${path} must equal ${String(rule.const)}`;
  if (rule.enum && !rule.enum.includes(value)) return `${path} has an unsupported value`;

  if (rule.type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return `${path} must be an object`;
    const record = value as Record<string, unknown>;
    for (const key of rule.required ?? []) {
      if (!Object.hasOwn(record, key)) return `${path}.${key} is required`;
    }
    for (const [key, item] of Object.entries(record)) {
      const property = rule.properties && Object.hasOwn(rule.properties, key)
        ? rule.properties[key] : undefined;
      if (!property) {
        if (rule.additionalProperties === false) return `${path}.${key} is not allowed`;
      } else {
        const error = validate(item, property, `${path}.${key}`, schema);
        if (error) return error;
      }
    }
  } else if (rule.type === 'array') {
    if (!Array.isArray(value)) return `${path} must be an array`;
    if (rule.minItems !== undefined && value.length < rule.minItems) return `${path} has too few items`;
    if (rule.maxItems !== undefined && value.length > rule.maxItems) return `${path} has too many items`;
    for (let index = 0; index < value.length; index++) {
      const itemRule = rule.items;
      if (itemRule) {
        const error = validate(value[index], itemRule, `${path}[${index}]`, schema);
        if (error) return error;
      }
    }
  } else if (rule.type === 'string') {
    if (typeof value !== 'string') return `${path} must be a string`;
    if (rule.minLength !== undefined && value.length < rule.minLength) return `${path} is too short`;
    if (rule.maxLength !== undefined && value.length > rule.maxLength) return `${path} is too long`;
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) return `${path} has an invalid format`;
  } else if (rule.type === 'integer') {
    if (!Number.isInteger(value)) return `${path} must be an integer`;
    if (rule.minimum !== undefined && (value as number) < rule.minimum) return `${path} is below the minimum`;
  }
  return undefined;
}

function checkSource(source: SourceReference | undefined, path: string) {
  if (source?.endLine !== undefined &&
    (source.startLine === undefined || source.endLine < source.startLine)) {
    throw new Error(`Invalid FlowLens investigation: ${path}.endLine must have a startLine and be at least that line.`);
  }
}

const relationshipKinds = {
  influence: ['influencing', 'primary'],
  knowledge: ['knowledge', 'primary'],
  implementation: ['influencing', 'influencing'],
  relatedKnowledge: ['influencing', 'knowledge'],
} as const;

/** Check the shared contract before a report is used for storage or display. */
export function validateInspection(value: unknown, expectedIssueKey?: string): asserts value is Investigation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid FlowLens investigation: $ must be an object.');
  }
  if ((value as { version?: unknown }).version !== currentSchema.properties.version.const) {
    throw new Error('Unsupported FlowLens investigation version. Use version 3.');
  }

  const error = validate(value, currentSchema, '$', currentSchema);
  if (error) throw new Error('Invalid FlowLens investigation: ' + error);

  const report = value as Investigation;
  if (expectedIssueKey && report.issue.key !== expectedIssueKey) {
    throw new Error('This investigation belongs to ' + report.issue.key + ', not ' + expectedIssueKey + '.');
  }

  const blockIds = new Set<string>();
  const ids = new Map<string, InvestigationNode['kind']>();
  for (const [index, node] of report.nodes.entries()) {
    const path = '$.nodes[' + index + ']';
    if (ids.has(node.id)) throw new Error(path + '.id duplicates node "' + node.id + '".');
    ids.set(node.id, node.kind);
    if (node.kind !== 'knowledge') {
      node.sources?.forEach((source, i) => checkSource(source, path + '.sources[' + i + ']'));
    }
    node.content?.forEach((block, i) => {
      if (blockIds.has(block.id)) throw new Error(path + '.content[' + i + '].id duplicates finding ID.');
      blockIds.add(block.id);
      checkSource(block.source, path + '.content[' + i + '].source');
    });
  }
  if (![...ids.values()].includes('primary')) throw new Error('$.nodes needs at least one primary node.');

  const linkedToPrimary = new Set<string>();
  const links = new Set<string>();
  for (const [index, relationship] of report.relationships.entries()) {
    const path = '$.relationships[' + index + ']';
    const source = ids.get(relationship.source);
    const target = ids.get(relationship.target);
    if (!source) throw new Error(path + '.source refers to missing node "' + relationship.source + '".');
    if (!target) throw new Error(path + '.target refers to missing node "' + relationship.target + '".');
    const [expectedSource, expectedTarget] = relationshipKinds[relationship.kind];
    if (source !== expectedSource || target !== expectedTarget) {
      throw new Error(path + ' requires a ' + expectedSource + ' source and a ' + expectedTarget + ' target.');
    }
    if (relationship.source === relationship.target) throw new Error(path + ' must connect distinct nodes.');
    const key = JSON.stringify([relationship.kind, relationship.source, relationship.target]);
    if (links.has(key)) throw new Error(path + ' duplicates a relationship.');
    links.add(key);
    if (relationship.kind === 'influence' || relationship.kind === 'knowledge') linkedToPrimary.add(relationship.source);
  }

  for (const [index, node] of report.nodes.entries()) {
    const path = '$.nodes[' + index + ']';
    if (node.kind !== 'primary' && !linkedToPrimary.has(node.id)) {
      throw new Error(path + ' needs a direct relationship to a primary node.');
    }
    if (node.kind !== 'knowledge') {
      node.impacts?.forEach(({ nodeId }, i) => {
        if (!ids.has(nodeId)) throw new Error(path + '.impacts[' + i + '].nodeId refers to missing node "' + nodeId + '".');
      });
    }
  }
  report.diagnostics?.forEach((diagnostic, i) => {
    diagnostic.nodeIds?.forEach((id, j) => {
      if (!ids.has(id)) throw new Error('$.diagnostics[' + i + '].nodeIds[' + j + '] refers to missing node "' + id + '".');
    });
  });
}

/** Parse uploaded report text and apply the same checks used for saved reports. */
export function parseInspection(text: string, expectedIssueKey?: string): Investigation {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  return normalizeInspection(value, expectedIssueKey);
}

/** Name a validated import without changing its strategy, nodes or relationships. */
export function nameImportedReport(report: Investigation, requestedName: string): Investigation {
  const name = requestedName.trim();
  if (!name) throw new Error('Enter a report name.');
  return { ...report, investigation: { ...report.investigation, name } };
}

/** Convert valid legacy reports deterministically. Old task completion is not human approval. */
export function normalizeInspection(value: unknown, expectedIssueKey?: string): Investigation {
  if (value && typeof value === 'object' && (value as { version?: unknown }).version === 2) {
    const error = validate(value, legacySchema, '$', legacySchema);
    if (error) throw new Error('Invalid legacy FlowLens investigation: ' + error);
    const legacy = structuredClone(value) as Investigation & { version: number };
    const migrated = { ...legacy, version: 3 as const, nodes: legacy.nodes.map((node, n) => ({
      ...node, ...(node.content && { content: node.content.map((item, i) => {
        const { actionStatus, ...block } = item as typeof item & { actionStatus?: string };
        return { ...block, id: 'legacy-' + n + '-' + i,
          ...(block.type === 'action' && { type: 'recommendation',
            text: block.text + (actionStatus && actionStatus !== 'pending' ? '\n\nLegacy task status: ' + actionStatus + '.' : '') }) };
      }) }),
    })) };
    validateInspection(migrated, expectedIssueKey);
    return migrated;
  }
  validateInspection(value, expectedIssueKey);
  return value;
}
