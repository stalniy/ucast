import { describe, it } from 'node:test'
import { FieldCondition as Field, ITSELF, DocumentCondition, CompoundCondition } from '@ucast/core'
import { expect, spy } from './specHelper.ts'
import {
  eq,
  ne,
  lte,
  lt,
  gt,
  gte,
  exists,
  mod,
  size,
  regex,
  like,
  ilike,
  where,
  within,
  nin,
  all,
  elemMatch,
  and,
  or,
  nor,
  not,
  createJsInterpreter,
  compare as defaultCompare,
} from '../src/index.ts'
import {
  includeExamplesForFieldCondition,
  includeExamplesForEqualityInterpreter,
} from './fieldConditionInterpreter.behavior.ts'
import { includeExamplesForLikeInterpreter } from './likeOperator.behavior.ts'

describe('Condition Interpreter', () => {
  describe('eq', () => {
    const interpret = createJsInterpreter({ eq })

    includeExamplesForFieldCondition('eq')
    includeExamplesForEqualityInterpreter('eq')

    it('returns true if condition value is equal to field value of an object', () => {
      const condition = new Field('eq', 'name', 'test')
      expect(interpret(condition, { name: 'test' })).to.be.true
      expect(interpret(condition, { name: 'test2' })).to.be.false
    })

    it('returns true if condition value is equal to value itself', () => {
      const condition = new Field('eq', ITSELF, 'test')
      expect(interpret(condition, 'test')).to.be.true
      expect(interpret(condition, 'test2')).to.be.false

      const anotherCondition = new Field('eq', ITSELF, null)
      expect(interpret(anotherCondition, 'test')).to.be.false
      expect(interpret(anotherCondition, null)).to.be.true
    })

    it('matches a number directly inside the input array but not inside a nested array', () => {
      const condition = new Field('eq', ITSELF, 1)

      expect(interpret(condition, [1])).to.be.true
      expect(interpret(condition, [[1]])).to.be.false

      const anotherCondition = new Field('eq', ITSELF, null)

      expect(interpret(anotherCondition, [null])).to.be.true
      expect(interpret(anotherCondition, [[null]])).to.be.false
    })

    it('returns true if value is inside array if object field is an array', () => {
      const condition = new Field('eq', 'items', 'test')
      expect(interpret(condition, { items: ['test', 'test3'] })).to.be.true
      expect(interpret(condition, { items: ['test2', 'test3'] })).to.be.false
    })

    it('compares arrays by reference', () => {
      const condition = new Field('eq', 'value', ['test'])
      expect(interpret(condition, { value: condition.value })).to.be.true
      expect(interpret(condition, { value: ['test'] })).to.be.false
    })

    it('matches array values inside array fields using configured comparison', () => {
      const value = ['test']
      const condition = new Field('eq', 'values', value)

      expect(interpret(condition, { values: [value] })).to.be.true
      expect(interpret(condition, { values: [['test']] })).to.be.false
    })

    it('compares objects by reference', () => {
      const condition = new Field('eq', 'value', { name: 'test' })
      expect(interpret(condition, { value: condition.value })).to.be.true
      expect(interpret(condition, { value: { name: 'test' } })).to.be.false
    })

    it('can get value from object using dot notation (e.g., "address.street")', () => {
      const condition = new Field('eq', 'address.street', 'test')
      const object = { address: { street: 'test' } }

      expect(interpret(condition, object)).to.be.true
    })

    it('returns false when nested field parent is missing or primitive', () => {
      const condition = new Field('eq', 'foo.bar', 22)

      expect(interpret(condition, { baz: 22 })).to.be.false
      expect(interpret(condition, { foo: 22 })).to.be.false
    })

    it('skips null and missing array elements when matching a dotted field', () => {
      const condition = new Field('eq', 'items.a', 2)

      expect(interpret(condition, { items: [null, undefined, {}, { a: 2 }] })).to.be.true
      expect(interpret(condition, { items: [{ a: 2 }, null, undefined, {}] })).to.be.true
      expect(interpret(condition, { items: [null, undefined, {}, { a: 1 }] })).to.be.false
      expect(interpret(condition, { items: [null, undefined, {}] })).to.be.false
    })

    it('skips null and missing array elements at intermediate path segments', () => {
      const condition = new Field('eq', 'groups.items.a', 2)
      const object = { groups: [null, undefined, {}, { items: [null, undefined, {}, { a: 2 }] }] }

      expect(interpret(condition, object)).to.be.true
    })

    it('returns true if condition value is null and field value is null', () => {
      const condition = new Field('eq', 'value', null)

      expect(interpret(condition, {})).to.be.true
      expect(interpret(condition, { value: null })).to.be.true
      expect(interpret(condition, [{}])).to.be.true
    })

    it('does not match null against an explicitly undefined property', () => {
      const condition = new Field('eq', 'value', null)

      expect(interpret(condition, { value: undefined })).to.be.false
      expect(interpret(condition, [{ value: undefined }])).to.be.false
      expect(interpret(new Field('eq', 'items.value', null), { items: [{ value: undefined }] })).to.be.false
    })

    it('does not treat primitive inputs or undefined array elements as null properties', () => {
      const condition = new Field('eq', 'value', null)

      expect(interpret(condition, 1)).to.be.false
      expect(interpret(condition, undefined)).to.be.false
      expect(interpret(condition, { value: [undefined]})).to.be.false
      expect(interpret(new Field('eq', ITSELF, null), undefined)).to.be.false
    })

    it('returns true if condition value is null and array field contains null', () => {
      const condition = new Field('eq', 'value', null)

      expect(interpret(condition, { value: [1, null, 3] })).to.be.true
      expect(interpret(condition, { value: [1, 2, 3] })).to.be.false
    })

    it('returns true if condition value is null and projected array field contains null', () => {
      const condition = new Field('eq', 'items.value', null)

      expect(interpret(condition, { items: [{ value: 1 }, { value: null }] })).to.be.true
      expect(interpret(condition, { items: [{ value: 1 }, { value: 2 }] })).to.be.false
    })

    it('uses custom "isArray" function for array-like field traversal', () => {
      const condition = new Field('eq', 'items.value', 2)
      const object = {
        items: {
          0: { value: 1 },
          1: { value: 2 },
          length: 2,
        },
      }
      const isArraySpy = spy((value: unknown) => {
        return !!value && typeof value === 'object' && 'length' in value
      })
      const customInterpret = createJsInterpreter({ eq }, { isArray: isArraySpy })

      expect(customInterpret(condition, object)).to.be.true
      expect(isArraySpy).to.have.been.called()
    })
  })

  describe('ne', () => {
    const interpret = createJsInterpreter({ ne })

    includeExamplesForFieldCondition('ne')
    includeExamplesForEqualityInterpreter('ne')

    it('negates null equality for absent and explicitly undefined properties', () => {
      const condition = new Field('ne', 'value', null)

      expect(interpret(condition, {})).to.be.false
      expect(interpret(condition, { value: undefined })).to.be.true
      expect(interpret(condition, { value: null })).to.be.false
      expect(interpret(condition, { value: 0 })).to.be.true
      expect(interpret(new Field('ne', 'items.value', null), { items: [{ value: undefined }] })).to.be.true
      expect(interpret(new Field('ne', ITSELF, null), undefined)).to.be.true
    })

    it('returns true if condition value is NOT equal to field value of an object', () => {
      const condition = new Field('ne', 'name', 'test')
      expect(interpret(condition, { name: 'test' })).to.be.false
      expect(interpret(condition, { name: 'test2' })).to.be.true
    })

    it('can get value from object using dot notation (e.g., "address.street")', () => {
      const condition = new Field('ne', 'address.street', 'test')
      const object = { address: { street: 'another' } }

      expect(interpret(condition, object)).to.be.true
    })
  })

  describe('comparison type bracketing', () => {
    const interpret = createJsInterpreter({ lt, lte, gt, gte })

    for (const operator of ['lt', 'lte', 'gt', 'gte']) {
      it(`${operator} rejects missing fields and incompatible types`, () => {
        const numeric = new Field(operator, 'a', 0)
        for (const subject of [{}, ...[undefined, null, false, '', '0', '1', {}, new Date(0), [null, false, '0', [0]]].map(a => ({ a }))]) {
          expect(interpret(numeric, subject)).to.be.false
        }
        expect(interpret(new Field(operator, 'a', '0'), { a: 0 })).to.be.false
        expect(interpret(new Field(operator, ITSELF, 0), undefined as any)).to.be.false
        expect(interpret(new Field(operator, 'items.a', 0), { items: [{}, { a: '0' }] })).to.be.false
      })

      it(`${operator} matches compatible scalar and projected array elements`, () => {
        const matching = operator === 'lt' || operator === 'lte' ? -1 : 1
        const condition = new Field(operator, 'a', 0)
        expect(interpret(condition, { a: matching })).to.be.true
        expect(interpret(condition, { a: [null, '0', matching] })).to.be.true
        expect(interpret(new Field(operator, 'items.a', 0), { items: [{}, { a: '0' }, { a: matching }] })).to.be.true
        expect(interpret(condition, { a: 0 })).to.equal(operator === 'lte' || operator === 'gte')
        expect(interpret(new Field(operator, 'a', 'm'), { a: matching < 0 ? 'a' : 'z' })).to.be.true
        expect(interpret(new Field(operator, 'a', new Date(1000)), { a: new Date(1000 + matching) })).to.be.true
      })
    }

    it('allows custom comparators to normalize values before checking types', () => {
      const normalize = (value: unknown) => value instanceof Date ? value.getTime() : value
      const compare = spy((a: unknown, b: unknown) =>
        defaultCompare(normalize(a), normalize(b)))
      const custom = createJsInterpreter({ lt }, { compare })

      const date = new Date(1000)
      expect(custom(new Field('lt', 'a', date), { a: 999 })).to.be.true
      expect(compare).to.have.been.called.with(999, date)
      expect(custom(new Field('lt', 'a', 0), { a: '0' })).to.be.false
    })
  })

  describe('lte', () => {
    const interpret = createJsInterpreter({ lte })

    includeExamplesForFieldCondition('lte')

    it('checks that object value is less or equal to condition value', () => {
      const condition = new Field('lte', 'age', 10)

      expect(interpret(condition, { age: 9 })).to.be.true
      expect(interpret(condition, { age: 10 })).to.be.true
      expect(interpret(condition, { age: 11 })).to.be.false
    })

    it('can get value from object using dot notation (e.g., "address.building")', () => {
      const condition = new Field('lte', 'address.building', 10)
      const object = (building: number) => ({ address: { building } })

      expect(interpret(condition, object(9))).to.be.true
      expect(interpret(condition, object(10))).to.be.true
      expect(interpret(condition, object(11))).to.be.false
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('lte', 'items', 10)

      expect(interpret(condition, { items: [11] })).to.be.false
      expect(interpret(condition, { items: [11, 10] })).to.be.true
      expect(interpret(condition, { items: [1, 2, 10] })).to.be.true
    })
  })

  describe('lt', () => {
    const interpret = createJsInterpreter({ lt })

    includeExamplesForFieldCondition('lt')

    it('checks that object value is less than condition value', () => {
      const condition = new Field('lt', 'age', 10)

      expect(interpret(condition, { age: 9 })).to.be.true
      expect(interpret(condition, { age: 10 })).to.be.false
    })

    it('can get value from object using dot notation (e.g., "address.building")', () => {
      const condition = new Field('lt', 'address.building', 10)
      const object = (building: number) => ({ address: { building } })

      expect(interpret(condition, object(9))).to.be.true
      expect(interpret(condition, object(10))).to.be.false
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('lt', 'items', 10)

      expect(interpret(condition, { items: [11, 10] })).to.be.false
      expect(interpret(condition, { items: [1, 2, 10] })).to.be.true
    })
  })

  describe('gt', () => {
    const interpret = createJsInterpreter({ gt })

    includeExamplesForFieldCondition('gt')

    it('checks that object value is greater than condition value', () => {
      const condition = new Field('gt', 'age', 10)

      expect(interpret(condition, { age: 11 })).to.be.true
      expect(interpret(condition, { age: 10 })).to.be.false
    })

    it('can get value from object using dot notation (e.g., "address.building")', () => {
      const condition = new Field('gt', 'address.building', 10)
      const object = (building: number) => ({ address: { building } })

      expect(interpret(condition, object(11))).to.be.true
      expect(interpret(condition, object(10))).to.be.false
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('gt', 'items', 10)

      expect(interpret(condition, { items: [10, 10, 11] })).to.be.true
      expect(interpret(condition, { items: [1, 2, 10] })).to.be.false
    })
  })

  describe('gte', () => {
    const interpret = createJsInterpreter({ gte })

    includeExamplesForFieldCondition('gte')

    it('checks that object value is greater than condition value', () => {
      const condition = new Field('gte', 'age', 10)

      expect(interpret(condition, { age: 11 })).to.be.true
      expect(interpret(condition, { age: 10 })).to.be.true
      expect(interpret(condition, { age: 9 })).to.be.false
    })

    it('can get value from object using dot notation (e.g., "address.building")', () => {
      const condition = new Field('gte', 'address.building', 10)
      const object = (building: number) => ({ address: { building } })

      expect(interpret(condition, object(11))).to.be.true
      expect(interpret(condition, object(10))).to.be.true
      expect(interpret(condition, object(9))).to.be.false
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('gte', 'items', 10)

      expect(interpret(condition, { items: [10, 10, 11] })).to.be.true
      expect(interpret(condition, { items: [1, 2] })).to.be.false
    })
  })

  describe('exists', () => {
    const interpret = createJsInterpreter({ exists })

    it('can check whether object has own property', () => {
      const condition = new Field('exists', 'address', true)

      expect(interpret(condition, {})).to.be.false
      expect(interpret(condition, { address: 1 })).to.be.true
      expect(interpret(condition, Object.create({ address: 1 }))).to.be.false
    })

    it('checks whether value is undefined in case it needs to check that value exist', () => {
      const condition = new Field('exists', ITSELF, true)

      expect(interpret(condition, {})).to.be.true
      expect(interpret(condition, null)).to.be.true
      expect(interpret(condition, undefined)).to.be.false
    })

    it('checks whether value is undefined in case it needs to check that value does not exist', () => {
      const condition = new Field('exists', ITSELF, false)

      expect(interpret(condition, {})).to.be.false
      expect(interpret(condition, null)).to.be.false
      expect(interpret(condition, undefined)).to.be.true
    })

    it('can check existence of field specified using dot notation (e.g., "address.building")', () => {
      const condition = new Field('exists', 'address.building', true)

      expect(interpret(condition, {})).to.be.false
      expect(interpret(condition, { address: {} })).to.be.false
      expect(interpret(condition, { address: null })).to.be.false
      expect(interpret(condition, { address: { building: 1 } })).to.be.true
    })

    it('can check that nested property does not exist', () => {
      const condition = new Field('exists', 'group.objectId', false)

      expect(interpret(condition, {})).to.be.true
      expect(interpret(condition, { group: {} })).to.be.true
      expect(interpret(condition, { group: null })).to.be.true
      expect(interpret(condition, { group: { objectId: 1 } })).to.be.false
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('exists', 'items.age', true)

      expect(interpret(condition, { items: [] })).to.be.false
      expect(interpret(condition, { items: [{ age: 1 }] })).to.be.true
      expect(interpret(condition, { items: [{ name: 'test' }, { age: 1 }] })).to.be.true
    })

    it('can check that element item exists', () => {
      const condition = new Field('exists', 'items.0', false)

      expect(interpret(condition, { items: [] })).to.be.true
      expect(interpret(condition, { items: [1] })).to.be.false
    })

    it('requires every projected item to lack the field when checking nonexistence', () => {
      const condition = new Field('exists', 'items.age', false)

      expect(interpret(condition, { items: [{ age: 1 }, {}] })).to.be.false
      expect(interpret(condition, { items: [{}, { age: 1 }] })).to.be.false
      expect(interpret(condition, { items: [{ age: null }] })).to.be.false
      expect(interpret(condition, { items: [{ age: undefined }] })).to.be.false
      expect(interpret(condition, { items: [{}, { name: 'test' }] })).to.be.true
      expect(interpret(condition, { items: [] })).to.be.true
      expect(interpret(condition, { items: [null, {}] })).to.be.true
    })

    it('checks nonexistence after projecting a nested array path', () => {
      const condition = new Field('exists', 'groups.items.age', false)

      const object = { groups: [{ items: [{ age: 1 }] }, { items: [{}] }] }

      expect(interpret(condition, object)).to.be.false
      expect(interpret(condition, { groups: [{ items: [] }, { items: [{}] }] })).to.be.true
    })
  })

  describe('mod', () => {
    const interpret = createJsInterpreter({ mod })

    includeExamplesForFieldCondition('mod')

    it('check that value of a field divided by a divisor has the specified remainder', () => {
      const condition = new Field('mod', 'qty', [4, 0])

      expect(interpret(condition, { qty: 12 })).to.be.true
      expect(interpret(condition, { qty: 4 })).to.be.true
      expect(interpret(condition, { qty: 13 })).to.be.false
    })

    it('can get value from object using dot notation (e.g., "address.building")', () => {
      const condition = new Field('mod', 'item.qty', [3, 1])
      const object = (qty: number) => ({ item: { qty } })

      expect(interpret(condition, object(7))).to.be.true
      expect(interpret(condition, object(6))).to.be.false
    })

    it('can check value itself', () => {
      const condition = new Field('mod', ITSELF, [3, 1])

      expect(interpret(condition, 4)).to.be.true
      expect(interpret(condition, 5)).to.be.false
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('mod', 'items', [3, 1])

      expect(interpret(condition, { items: [2, 3] })).to.be.false
      expect(interpret(condition, { items: [5, 4] })).to.be.true
    })
  })

  describe('size', () => {
    const interpret = createJsInterpreter({ size })

    includeExamplesForFieldCondition('size')

    it('checks array length', () => {
      const condition = new Field('size', 'items', 2)

      expect(interpret(condition, { items: [1, 2] })).to.be.true
      expect(interpret(condition, { items: [] })).to.be.false
    })

    it('can check size of value itself', () => {
      const condition = new Field('size', ITSELF, 2)

      expect(interpret(condition, [1, 2])).to.be.true
      expect(interpret(condition, [])).to.be.false
    })

    it('can check size of nested field', () => {
      const condition = new Field('size', 'some.items', 2)
      const item = (items: unknown[]) => ({ some: { items } })

      expect(interpret(condition, item([1, 2]))).to.be.true
      expect(interpret(condition, item([]))).to.be.false
    })

    it('checks that at least one item from projected array satisfies condition', () => {
      const condition = new Field('size', 'items.a', 2)

      expect(interpret(condition, { items: [{ a: [2, 3] }, { a: [] }, {}] })).to.be.true
      expect(interpret(condition, { items: [{ a: [2, 3] }, { a: [4] }, { a: [2] }] })).to.be.true
      expect(interpret(condition, { items: [5, 4] })).to.be.false
      expect(interpret(condition, { items: { a: [2, 3] } })).to.be.true
    })

    it('uses custom "isArray" function for array-like values', () => {
      const condition = new Field('size', 'value', 2)
      const object = {
        value: {
          0: 'test',
          1: 'another',
          length: 2,
        },
      }
      const isArraySpy = spy((value: unknown) => {
        return !!value && typeof value === 'object' && 'length' in value
      })
      const customInterpret = createJsInterpreter({ size }, { isArray: isArraySpy })

      expect(customInterpret(condition, object)).to.be.true
      expect(isArraySpy).to.have.been.called.with(object.value)
    })
  })

  describe('regex', () => {
    const interpret = createJsInterpreter({ regex })

    includeExamplesForFieldCondition('regex', /@/)

    it('checks value using regular expression', () => {
      const condition = new Field('regex', 'email', /@/)

      expect(interpret(condition, { email: '@' })).to.be.true
      expect(interpret(condition, { email: 'some text' })).to.be.false
    })

    it('can check value itself', () => {
      const condition = new Field('regex', ITSELF, /@/)

      expect(interpret(condition, '@')).to.be.true
      expect(interpret(condition, 'some text')).to.be.false
    })

    it('can check value of nested field', () => {
      const condition = new Field('regex', 'some.email', /@/)
      const item = (email: string) => ({ some: { email } })

      expect(interpret(condition, item('ucast@github.com'))).to.be.true
      expect(interpret(condition, item('some text'))).to.be.false
    })

    it('return false if key is `undefined` or `null`', () => {
      const condition = new Field('regex', 'email', /i/)

      expect(interpret(condition, { email: 'ucast@github.com', })).to.be.true
      expect(interpret(condition, { email: undefined, })).to.be.false
      expect(interpret(condition, { email: null, })).to.be.false
      expect(interpret(condition, {})).to.be.false
    })

    it('resets regexp state between checks', () => {
      const condition = new Field('regex', 'email', /@/g)

      expect(interpret(condition, { email: 'ucast@github.com' })).to.be.true
      expect(interpret(condition, { email: 'ucast@github.com' })).to.be.true
    })
  })

  describe('like', () => {
    const interpret = createJsInterpreter({ like })

    includeExamplesForLikeInterpreter('like')

    it('matches with case sensitivity', () => {
      const condition = new Field('like', 'value', 'Te_t%')

      expect(interpret(condition, { value: 'Test value' })).to.be.true
      expect(interpret(condition, { value: 'test value' })).to.be.false
      expect(interpret(condition, { value: 'TEST VALUE' })).to.be.false
    })

    it('compares Unicode text without case folding or normalization', () => {
      expect(interpret(new Field('like', 'value', 'é'), { value: 'É' }))
        .to.be.false
      expect(interpret(new Field('like', 'value', 'é'), { value: 'e\u0301' })).to.be.false
      expect(interpret(new Field('like', 'value', 'ß'), { value: 'SS' })).to.be.false
    })
  })

  describe('ilike', () => {
    const interpret = createJsInterpreter({ ilike })

    includeExamplesForLikeInterpreter('ilike')

    it('matches without case sensitivity', () => {
      const condition = new Field('ilike', 'value', 'Te_t%')

      expect(interpret(condition, { value: 'Test value' })).to.be.true
      expect(interpret(condition, { value: 'test value' })).to.be.true
      expect(interpret(condition, { value: 'TEST VALUE' })).to.be.true
    })

    it('uses Unicode case folding without normalizing text', () => {
      expect(interpret(new Field('ilike', 'value', 'é'), { value: 'É' }))
        .to.be.true
      expect(interpret(new Field('ilike', 'value', 'é'), { value: 'e\u0301' })).to.be.false
      expect(interpret(new Field('ilike', 'value', 'ß'), { value: 'SS' })).to.be.false
    })
  })

  describe('where', () => {
    const interpret = createJsInterpreter({ where })

    it('returns true if corresponding function returns true', () => {
      const condition = new DocumentCondition('where', () => true)

      expect(interpret(condition, {})).to.be.true
      expect(interpret(condition, null as unknown as Record<PropertyKey, unknown>)).to.be.true
    })

    it('binds passed in object as "this"', () => {
      const object = {}
      const test = spy(function matches(this: unknown) {
        return this === object
      })
      const condition = new DocumentCondition('where', test)

      expect(interpret(condition, object)).to.be.true
      expect(interpret(condition, {})).to.be.false
    })
  })

  describe('within (alias to `in`)', () => {
    const interpret = createJsInterpreter({ within })

    includeExamplesForFieldCondition('within', [])

    it('checks if value is in specified array', () => {
      const condition = new Field('within', 'age', [1, 2])

      expect(interpret(condition, { age: 1 })).to.be.true
      expect(interpret(condition, { age: 2 })).to.be.true
      expect(interpret(condition, { age: 3 })).to.be.false
    })

    it('checks string values using regular expressions from specified array', () => {
      const condition = new Field('within', 'name', [/^ucast/, 'test'])

      expect(interpret(condition, { name: 'ucast-mongo' })).to.be.true
      expect(interpret(condition, { name: 'test' })).to.be.true
      expect(interpret(condition, { name: 'mongo' })).to.be.false
    })

    it('checks that arrays intersects if field value is an array', () => {
      const condition = new Field('within', 'items', [1, 2])

      expect(interpret(condition, { items: [1, 3] })).to.be.true
      expect(interpret(condition, { items: [2, 4] })).to.be.true
      expect(interpret(condition, { items: [3, 5] })).to.be.false
    })

    it('checks array fields using regular expressions from specified array', () => {
      const condition = new Field('within', 'items', [/^ucast/])

      expect(interpret(condition, { items: ['mongo', 'ucast-js'] })).to.be.true
      expect(interpret(condition, { items: ['mongo', 'js'] })).to.be.false
    })

    it('can check value of nested property', () => {
      const condition = new Field('within', 'some.age', [1, 2])
      const item = (age: number) => ({ some: { age } })

      expect(interpret(condition, item(1))).to.be.true
      expect(interpret(condition, item(2))).to.be.true
      expect(interpret(condition, item(3))).to.be.false
    })

    it('can check value itself', () => {
      const condition = new Field('within', ITSELF, [1, 2])

      expect(interpret(condition, 1)).to.be.true
      expect(interpret(condition, 2)).to.be.true
      expect(interpret(condition, 3)).to.be.false
    })

    it('uses "compare" function from context to check equality of values', () => {
      const condition = new Field('within', 'value', [1, 2])
      const compare = spy(defaultCompare)
      const object = { value: condition.value }
      const test = createJsInterpreter({ within }, { compare })
      test(condition, object)

      expect(compare).to.have.been.called.with(1, 1)
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('within', 'items.specs.age', [1])

      expect(interpret(condition, { items: [] })).to.be.false
      expect(interpret(condition, { items: [{ specs: [{ age: 2 }] }] })).to.be.false
      expect(interpret(condition, { items: [{ specs: [{ age: 1 }] }] })).to.be.true
      expect(interpret(condition, { items: [{ specs: 'test' }, { specs: [{ age: 1 }] }] })).to.be.true
    })
  })

  describe('nin', () => {
    const interpret = createJsInterpreter({ nin })

    includeExamplesForFieldCondition('nin', [])

    it('returns true if value is not in specified array', () => {
      const condition = new Field('nin', 'age', [1, 2])

      expect(interpret(condition, { age: 1 })).to.be.false
      expect(interpret(condition, { age: 2 })).to.be.false
      expect(interpret(condition, { age: 3 })).to.be.true
    })

    it('returns false if string value matches regular expression from specified array', () => {
      const condition = new Field('nin', 'name', [/^ucast/])

      expect(interpret(condition, { name: 'ucast-js' })).to.be.false
      expect(interpret(condition, { name: 'mongo' })).to.be.true
    })
  })

  describe('all', () => {
    const interpret = createJsInterpreter({ all })

    includeExamplesForFieldCondition('all', [])

    it('checks that all items from condition value are present at object field value', () => {
      const condition = new Field('all', 'items', [1, 2])

      expect(interpret(condition, { items: [1] })).to.be.false
      expect(interpret(condition, { items: [1, 2] })).to.be.true
      expect(interpret(condition, { items: [2, 1, 3] })).to.be.true
    })

    it('returns false if object field is not an array', () => {
      const condition = new Field('all', 'items', [1, 2])
      expect(interpret(condition, { items: 1 })).to.be.false
    })

    it('can check value of nested property', () => {
      const condition = new Field('all', 'some.prices', [1, 2])
      const item = (prices: number[]) => ({ some: { prices } })

      expect(interpret(condition, item([2, 1]))).to.be.true
      expect(interpret(condition, item([3, 1]))).to.be.false
    })

    it('uses "compare" function from context to check equality of values', () => {
      const condition = new Field('all', 'value', [1, 2])
      const compare = spy(defaultCompare)
      const object = { value: condition.value }
      const test = createJsInterpreter({ all }, { compare })
      test(condition, object)

      expect(compare).to.have.been.called.with(1, 1)
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field('all', 'items.prices', [1, 2, 3])

      expect(interpret(condition, { items: [] })).to.be.false
      expect(interpret(condition, { items: [{ prices: [1, 2] }] })).to.be.false
      expect(interpret(condition, { items: [{ prices: condition.value }] })).to.be.true
      expect(interpret(condition, { items: [{ names: ['test'] }, { prices: condition.value }] }))
        .to.be.true
    })
  })

  describe('elemMatch', () => {
    const interpret = createJsInterpreter({ elemMatch, and, eq })

    includeExamplesForFieldCondition('elemMatch', { a: 1 })

    it('returns false if object field is not an array', () => {
      const condition = new Field('elemMatch', 'items', new Field('eq', 'age', 1))
      expect(interpret(condition, { items: { age: 1 } })).to.be.false
    })

    it('checks that field value item matches all conditions', () => {
      const condition = new Field(
        'elemMatch',
        'items',
        new CompoundCondition('and', [new Field('eq', 'age', 1), new Field('eq', 'active', true)])
      )
      const item = (items: object[]) => ({ items })

      expect(interpret(condition, item([{ age: 1 }]))).to.be.false
      expect(interpret(condition, item([]))).to.be.false
      expect(interpret(condition, item([{ age: 1 }, { active: true }]))).to.be.false
      expect(interpret(condition, item([{ age: 1 }, { age: 1, active: true }]))).to.be.true
    })

    it('checks that at least one item from array satisfies condition', () => {
      const condition = new Field(
        'elemMatch',
        'items.subItems',
        new CompoundCondition('and', [new Field('eq', 'age', 1), new Field('eq', 'active', true)])
      )
      const item = (subItems: object[]) => ({ items: [{ subItems }] })

      expect(interpret(condition, item([{ age: 1 }]))).to.be.false
      expect(interpret(condition, item([]))).to.be.false
      expect(interpret(condition, item([{ age: 1, active: true }]))).to.be.true
      expect(interpret(condition, item([{ age: 1 }, { age: 1, active: true }]))).to.be.true
    })
  })

  describe('not', () => {
    const interpret = createJsInterpreter({ not, eq })

    it('inverts nested condition', () => {
      const condition = new CompoundCondition('not', [new Field('eq', 'age', 12)])

      expect(interpret(condition, { age: 12 })).to.be.false
      expect(interpret(condition, { age: 13 })).to.be.true
    })
  })

  describe('and', () => {
    const interpret = createJsInterpreter({ and, eq })

    it('combines conditions using logical "and"', () => {
      const condition = new CompoundCondition('and', [
        new Field('eq', 'age', 1),
        new Field('eq', 'active', true),
      ])

      expect(interpret(condition, { age: 1, active: true })).to.be.true
      expect(interpret(condition, { age: 1, active: false })).to.be.false
    })
  })

  describe('or', () => {
    const interpret = createJsInterpreter({ or, eq })

    it('combines conditions using logical "or"', () => {
      const condition = new CompoundCondition('or', [
        new Field('eq', 'age', 1),
        new Field('eq', 'active', true),
      ])

      expect(interpret(condition, { age: 1, active: true })).to.be.true
      expect(interpret(condition, { age: 1, active: false })).to.be.true
      expect(interpret(condition, { age: 10, active: true })).to.be.true
      expect(interpret(condition, { age: 2, active: false })).to.be.false
    })
  })

  describe('nor', () => {
    const interpret = createJsInterpreter({ nor, eq })

    it('combines conditions using logical "not or"', () => {
      const condition = new CompoundCondition('nor', [
        new Field('eq', 'age', 1),
        new Field('eq', 'active', true),
      ])

      expect(interpret(condition, { age: 1, active: true })).to.be.false
      expect(interpret(condition, { age: 1, active: false })).to.be.false
      expect(interpret(condition, { age: 10, active: true })).to.be.false
      expect(interpret(condition, { age: 2, active: false })).to.be.true
    })
  })
})
