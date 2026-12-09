import { type Condition } from './Condition.ts';
import { type Parse } from './types.ts';
import { type AnyInterpreter } from './interpreter.ts';

type Bound<T> = T extends (first: Condition, ...args: infer A) => any
  ? { (...args: A): ReturnType<T>, ast: Condition; }
  : never;

export function createTranslatorFactory<Lang, Interpreter extends AnyInterpreter>(
  parse: Parse<Lang>,
  interpret: Interpreter
) {
  return (query: Lang, ...args: unknown[]): Bound<Interpreter> => {
    const ast = parse(query, ...args);
    const translate = (interpret as any).bind(null, ast);
    Object.defineProperty(translate, 'ast', {
      value: ast
    });
    return translate;
  };
}
