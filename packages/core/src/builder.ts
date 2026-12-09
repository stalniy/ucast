import { type Condition } from './Condition.ts';
import { optimizedCompoundCondition } from './utils.ts';

export const buildAnd = (conditions: Condition[]) => optimizedCompoundCondition('and', conditions);
export const buildOr = (conditions: Condition[]) => optimizedCompoundCondition('or', conditions);
