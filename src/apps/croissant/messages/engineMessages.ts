import type { EngineMessage } from '../engine/engineMessage';
import { plural } from '../../../shared/i18n/locale';

/** One sentence per code; a language that misses one does not typecheck. */
export type EngineMessages = {
  [C in EngineMessage['code']]: (m: Extract<EngineMessage, { code: C }>) => string;
};

/** Cortex codes people meet while typing. The rest share one sentence. */
const syntaxErrors: Record<string, string> = {
  missing: 'Missing required argument',
  'incompatible-type': 'Incompatible type or missing structure',
  'unexpected-operator': 'An operator is missing a value beside it',
  'unexpected-argument': 'Too many arguments',
  'unexpected-delimiter': 'Unexpected delimiter',
  'unexpected-closing-delimiter': 'Unexpected closing delimiter',
  'expected-closing-delimiter': 'Expected closing delimiter',
  'unexpected-command': 'Unknown command',
  'unexpected-superscript': 'Unexpected superscript',
};

export const engineMessagesEn: EngineMessages = {
  'unbalanced-brackets': () => 'Unbalanced or missing closing brackets',
  incomplete: () => 'Incomplete expression or missing argument',
  'empty-function': ({ name }) => `Empty function: ${name} needs an argument`,
  'unknown-symbols': ({ names }) =>
    `${plural('en', names.length, { one: 'Unknown constant', other: 'Unknown constants' })} ${names.join(', ')} (x, y, π, e, τ only for now)`,
  inequality: () => 'Inequalities (≠) are not drawn',
  unsupported: ({ name }) => `${name} is not supported`,
  'matrix-not-constant': () => 'A transformation matrix cannot use x or y',
  'matrix-not-real': () => 'Every matrix entry must be a real number',
  'expression-uses-y': () => 'An expression with y needs an equals sign, as in y^2 - 1 = 0',
  syntax: ({ cortex }) =>
    Object.hasOwn(syntaxErrors, cortex) ? syntaxErrors[cortex] : `This expression could not be read (${cortex})`,
  other: ({ detail }) => detail || 'Unknown error',
  'not-evaluated': ({ what }) => `Display only: ${what} are not evaluated yet`,
  'vector-size': ({ size }) => `Display only: ${size}D vectors are not drawn (2D only)`,
  'matrix-size': ({ rows, cols }) => `Display only: ${rows}×${cols} matrices are not drawn (2×2 only)`,
  'no-webgl': () => 'Cannot draw: WebGL is unavailable in this browser',
  gpu: ({ detail }) => `Cannot draw on the GPU: ${detail || 'shader error'}`,
};

export function describeEngineMessage(message: EngineMessage, messages: EngineMessages = engineMessagesEn): string {
  // The code picks the entry written for this very message, which TypeScript cannot follow.
  return (messages[message.code] as (m: EngineMessage) => string)(message);
}
