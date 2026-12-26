import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addedMessage } from '../src/utils/compareMessages.js'

test('a property added to the comparison is named by its city', () => {
  assert.equal(addedMessage({ city: 'תל אביב' }), 'הנכס בתל אביב נוסף להשוואה.')
})

test('a replacement says what was added and in place of what', () => {
  assert.equal(
    addedMessage({ city: 'ירושלים' }, { city: 'חיפה' }),
    'הנכס בירושלים נוסף במקום הנכס בחיפה.'
  )
})

test('a property without a known city is "הנכס"', () => {
  assert.equal(addedMessage({ city: 'עיר לא ידועה' }), 'הנכס נוסף להשוואה.')
  assert.equal(addedMessage({ city: '  ' }), 'הנכס נוסף להשוואה.')
  assert.equal(addedMessage({}), 'הנכס נוסף להשוואה.')
  assert.equal(
    addedMessage({ city: 'חיפה' }, { city: 'עיר לא ידועה' }),
    'הנכס בחיפה נוסף במקום הנכס שהוחלף.'
  )
})
