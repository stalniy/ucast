import {
  type CompoundCondition as Compound,
  type FieldCondition as Field,
  type DocumentCondition as Document,
  type Condition,
  type Comparable,
  ITSELF,
} from '@ucast/core';
import type { JsInterpreter as Interpret } from './types.ts';
import {
  includes,
  testValueOrArray,
  isArrayAndNotNumericField,
  getFieldValue,
  type AnyObject,
  hasOwn,
  matches,
  testRegExp,
  likePatternToRegexp,
  arraySome,
} from './utils.ts';
import { getObjectFieldCursor } from './interpreter.ts';

export const or: Interpret<Compound> = (node, object, { interpret }) => {
  return node.value.some(condition => interpret(condition, object));
};

export const nor: typeof or = (node, object, context) => {
  return !or(node, object, context);
};

export const and: Interpret<Compound> = (node, object, { interpret }) => {
  return node.value.every(condition => interpret(condition, object));
};

export const not: Interpret<Compound> = (node, object, { interpret }) => {
  return !interpret(node.value[0], object);
};

export const eq: Interpret<Field> = (node, object, { compare, get, isArray }) => {
  const [item, field] = getObjectFieldCursor<Record<string, unknown>>(object, node.field, get);

  if (node.value === null) {
    const test = (candidate: unknown) => {
      if (field !== ITSELF && (candidate == null || typeof candidate !== 'object')) {
        return false;
      }

      if (field !== ITSELF && candidate && !hasOwn(candidate, field)) {
        return true;
      }

      const fieldValue = get(candidate, field);
      return fieldValue === null || (
        isArray(fieldValue) && includes(fieldValue as unknown[], null, compare)
      );
    };

    return node.field !== ITSELF && isArrayAndNotNumericField(item, field, isArray)
      ? arraySome.call(item, test)
      : test(item);
  }

  const value = getFieldValue(item, field, get);

  if (isArray(value)) {
    return compare(value, node.value) === 0
      || includes(value as unknown[], node.value, compare);
  }

  return matches(value, node.value, compare);
};

export const ne: typeof eq = (node, object, context) => {
  return !eq(node, object, context);
};

export const lte = testValueOrArray<Comparable>((node, value, context) => {
  if (value === undefined || node.value === undefined) return false;
  const result = context.compare(value, node.value);
  return result === 0 || result === -1;
});

export const lt = testValueOrArray<Comparable>((node, value, context) => {
  if (value === undefined || node.value === undefined) return false;
  return context.compare(value, node.value) === -1;
});
export const gt = testValueOrArray<Comparable>((node, value, context) => {
  if (value === undefined || node.value === undefined) return false;
  return context.compare(value, node.value) === 1;
});
export const gte = testValueOrArray<Comparable>((node, value, context) => {
  if (value === undefined || node.value === undefined) return false;
  const result = context.compare(value, node.value);
  return result === 0 || result === 1;
});

export const exists: Interpret<Field<boolean>> = (node, object, { get, isArray }) => {
  if (node.field === ITSELF) {
    const isExist = typeof object !== 'undefined';
    return isExist === node.value;
  }

  const [item, field] = getObjectFieldCursor<{}>(object, node.field, get);
  const test = (value: {}) => {
    return value != null && hasOwn(value, field);
  };

  const isExist = isArrayAndNotNumericField(item, field, isArray)
    ? arraySome.call(item, test)
    : test(item);
  return isExist === node.value;
};

export const mod = testValueOrArray<[number, number], number>((node, value) => {
  return typeof value === 'number' && value % node.value[0] === node.value[1];
});

export const size: Interpret<Field<number>, AnyObject | unknown[]> = (
  node,
  object,
  { get, isArray }
) => {
  const [items, field] = getObjectFieldCursor(object as AnyObject, node.field, get);
  const test = (item: unknown) => {
    const value = getFieldValue(item, field, get);
    return isArray(value) && (value as unknown[]).length === node.value;
  };

  return node.field !== ITSELF && isArrayAndNotNumericField(items, field, isArray)
    ? arraySome.call(items, test)
    : test(items);
};

export const regex = testValueOrArray<RegExp, string>((node, value) => {
  return testRegExp(node.value, value);
});

export const within = testValueOrArray<unknown[], unknown>((node, object, { compare }) => {
  return includes(node.value, object, compare);
});

export const nin: typeof within = (node, object, context) => !within(node, object, context);

export const all: Interpret<Field<unknown[]>> = (node, object, { compare, get, isArray }) => {
  const value = get(object, node.field);
  return isArray(value) && node.value.every(v => includes(value as unknown[], v, compare));
};

export const elemMatch: Interpret<Field<Condition>> = (
  node,
  object,
  { interpret, get, isArray }
) => {
  const value = get(object, node.field);
  return isArray(value) && arraySome.call((value as unknown[]), v => interpret(node.value, v));
};

type WhereFunction = (this: AnyObject) => boolean;
export const where: Interpret<Document<WhereFunction>, AnyObject> = (node, object) => {
  return node.value.call(object);
};

export const like = createLikeInterpreter();
export const ilike = createLikeInterpreter('i');

function createLikeInterpreter(flags: '' | 'i' = ''): Interpret<Field<string>> {
  return (node, object, context) => {
    const pattern = likePatternToRegexp(node.value, flags);
    const value = context.get(object, node.field);

    if (!context.isArray(value)) {
      return typeof value === 'string' && pattern.test(value);
    }

    return arraySome.call(value, (v) => typeof v === 'string' && pattern.test(v));
  };
}
