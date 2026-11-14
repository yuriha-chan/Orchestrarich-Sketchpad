import type {
  BlockSnapshot,
  BlockStartResult,
} from "../core/execution/timeline-runner.ts";
import type {
  BlockDefinitionSpec,
  NumberPanelField,
  TextPanelField,
} from "./block-definition";
import { numberOutput } from "./block-inputs";
import {
  ExecutionInstance,
  type ExecutionContext,
} from "../core/blocks/runtime.ts";
import type { Placement } from "../core/blocks/placement.ts";
import {
  evaluateExpression,
  parseExpression,
} from "../core/syntax/expression.ts";

export interface CalculateData {
  expression: string;
  arguments: Record<string, number>;
}

const ARGUMENT_PREFIX = "arg:";
const OUTPUT_KEY = "@out";

function argumentKey(identifier: string): string {
  return `${ARGUMENT_PREFIX}${identifier}`;
}

function identifiersOf(expression: string): readonly string[] {
  return parseExpression(expression).identifiers;
}

function expressionError(expression: string): string | null {
  const result = parseExpression(expression);
  return result.ok
    ? null
    : `Invalid expression: ${result.error.message} at position ${result.error.position}`;
}

function reconcile(
  data: CalculateData,
  expression: string,
): CalculateData {
  const argumentsRecord: Record<string, number> = {};
  for (const identifier of identifiersOf(expression)) {
    const key = argumentKey(identifier);
    argumentsRecord[key] = Object.hasOwn(data.arguments, key)
      ? data.arguments[key]
      : 0;
  }
  return { expression, arguments: argumentsRecord };
}

function argumentField(
  identifier: string,
): NumberPanelField<CalculateData> {
  return {
    kind: "number",
    section: "input",
    key: argumentKey(identifier),
    label: identifier,
    slot: true,
    min: -1000000,
    max: 1000000,
    value: (data) => data.arguments[argumentKey(identifier)],
    commit: (data, value) =>
      Number.isFinite(value)
        ? {
            ...data,
            arguments: {
              ...data.arguments,
              [argumentKey(identifier)]: value,
            },
          }
        : data,
  };
}

const expressionField: TextPanelField<CalculateData> = {
  kind: "text",
  section: "block",
  key: "expression",
  label: "Expression",
  value: (data) => data.expression,
  commit: (data, expression) => reconcile(data, expression),
  error: (data) => expressionError(data.expression),
};

const output = numberOutput<CalculateData>({
  kind: "output",
  section: "output",
  key: OUTPUT_KEY,
  label: "Output",
});

class CalculateExecution extends ExecutionInstance {
  private readonly value: number;

  constructor(
    block: Placement<CalculateData>,
    context: ExecutionContext,
  ) {
    super(block);
    const values: Record<string, number> = Object.create(null);
    for (const identifier of identifiersOf(block.data.expression)) {
      const slotId = block.slotBindings?.[argumentKey(identifier)];
      if (slotId === undefined) {
        values[identifier] = block.data.arguments[argumentKey(identifier)];
      } else {
        const value = context.readSlot(slotId);
        if (typeof value !== "number") {
          throw new Error(`Slot "${slotId}" does not hold a numeric value`);
        }
        values[identifier] = value;
      }
    }
    this.value = evaluateExpression(block.data.expression, values);
  }

  startPhase(_block: BlockSnapshot): BlockStartResult {
    return { execution: Promise.resolve(output.emit(this.value)) };
  }

  terminatePhase(_block: BlockSnapshot): void {}

  terminate(): void {}
}

const calculate: BlockDefinitionSpec<CalculateData> = {
  kind: "calculate",
  label: "Calculate",
  color: "#ca8a04",
  icon: "Calculator",
  fields: [expressionField, output],
  dynamicFields: (data) =>
    identifiersOf(data.expression).map(argumentField),
  validate: (data) => expressionError(data.expression),
  createData: () => ({ expression: "0", arguments: {} }),
  convertFrom: () => ({ expression: "0", arguments: {} }),
  createExecution: (context, block) => new CalculateExecution(block, context),
};

export default calculate;
