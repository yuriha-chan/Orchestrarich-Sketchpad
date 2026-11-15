import type {
  BlockSnapshot,
  BlockStartResult,
} from "../core/execution/timeline-runner.ts";
import type {
  BlockDefinitionSpec,
  TextPanelField,
} from "./block-definition";
import { stringOutput, valueInput } from "./block-inputs";
import {
  ExecutionInstance,
  type ExecutionContext,
} from "../core/blocks/runtime.ts";
import type { Placement } from "../core/blocks/placement.ts";
import {
  parseFormat,
  type FormatParseSuccess,
} from "../core/syntax/format.ts";

export interface FormatData {
  format: string;
  arguments: Record<string, number | string>;
}

const ARGUMENT_PREFIX = "arg:";
const OUTPUT_KEY = "@out";

function argumentKey(identifier: string): string {
  return `${ARGUMENT_PREFIX}${identifier}`;
}

function formatError(format: string): string | null {
  const result = parseFormat(format);
  return result.ok
    ? null
    : `Invalid format: ${result.error.message} at position ${result.error.position}`;
}

function reconcile(data: FormatData, format: string): FormatData {
  const argumentsRecord: Record<string, number | string> = {};
  for (const identifier of parseFormat(format).variables) {
    const key = argumentKey(identifier);
    argumentsRecord[key] = Object.hasOwn(data.arguments, key)
      ? data.arguments[key]
      : "";
  }
  return { format, arguments: argumentsRecord };
}

function argumentField(identifier: string) {
  const key = argumentKey(identifier);
  return valueInput<FormatData>({
    kind: "value",
    section: "input",
    key,
    label: identifier,
    slot: true,
    value: (data) => data.arguments[key],
    commit: (data, value) => ({
      ...data,
      arguments: { ...data.arguments, [key]: value },
    }),
  });
}

function successfulParse(format: string): FormatParseSuccess {
  const result = parseFormat(format);
  if (!result.ok) {
    throw new SyntaxError(result.error.message);
  }
  return result;
}

const formatField: TextPanelField<FormatData> = {
  kind: "text",
  section: "block",
  key: "format",
  label: "Format",
  value: (data) => data.format,
  commit: (data, format) => reconcile(data, format),
  error: (data) => formatError(data.format),
};

const output = stringOutput<FormatData>({
  kind: "output",
  section: "output",
  key: OUTPUT_KEY,
  label: "Output",
});

class FormatExecution extends ExecutionInstance {
  private readonly result: string;

  constructor(
    block: Placement<FormatData>,
    context: ExecutionContext,
  ) {
    super(block);
    const parsed = successfulParse(block.data.format);
    const values: Record<string, number | string> = Object.create(null);
    for (const identifier of parsed.variables) {
      values[identifier] = argumentField(identifier).resolve(
        block,
        context.readSlot,
      );
    }
    this.result = parsed.render(values);
  }

  startPhase(_block: BlockSnapshot): BlockStartResult {
    return { execution: Promise.resolve(output.emit(this.result)) };
  }

  terminatePhase(_block: BlockSnapshot): void {}

  terminate(): void {}
}

const format: BlockDefinitionSpec<FormatData> = {
  kind: "format",
  label: "Format",
  color: "#db2777",
  icon: "Braces",
  fields: [formatField, output],
  dynamicFields: (data) =>
    parseFormat(data.format).variables.map(argumentField),
  validate: (data) => formatError(data.format),
  createData: () => ({ format: "", arguments: {} }),
  convertFrom: () => ({ format: "", arguments: {} }),
  createExecution: (context, block) => new FormatExecution(block, context),
};

export default format;
