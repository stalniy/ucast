import { createJsInterpreter } from './interpreter.ts';
import * as interpreters from './interpreters.ts';

export const allInterpreters = {
  ...interpreters,
  in: interpreters.within,
};
export const interpret = createJsInterpreter(allInterpreters);
