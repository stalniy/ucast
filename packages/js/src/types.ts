import { type Condition, type ITSELF, type InterpretationContext } from '@ucast/core';

export type IsArray = (value: unknown) => boolean;

export interface JsInterpretationOptions {
  get(object: any, field: string | typeof ITSELF): any
  compare<T>(a: T, b: T): 1 | -1 | 0 | null
  isArray(value: unknown): boolean
}

export type JsInterpreter<N extends Condition, Value = any> = (
  node: N,
  value: Value,
  context: InterpretationContext<JsInterpreter<N, Value>> & JsInterpretationOptions
) => boolean;
