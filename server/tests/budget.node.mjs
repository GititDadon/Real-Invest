import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localSearch } from '../services/localSearch.js'
import { dailyBudget, memoRequests } from '../services/requestBudget.js'
test('local price, rooms and yield', () => {
  assert.equal(localSearch('דירה בבאר שבע עד 300 אלף שקל').maxPrice, 300000)
  assert.equal(localSearch('דירה בדימונה עם 8 חדרים').maxRooms, 8)
  assert.equal(localSearch('דירה בבאר שבע עם תשואה שנתית של לפחות 15 אחוז').minYield, 15)
  assert.equal(localSearch('דירה בבאר שבע עם מעלית'), null)
})
test('deduplicates concurrent calls and caches successful result', async () => {
  let count = 0; const memo = memoRequests(1000); const work = () => ++count
  assert.deepEqual(await Promise.all([memo('a',work),memo('a',work)]), [1,1]); assert.equal(await memo('a',work),1)
})
test('budget blocks extra calls', () => { const reserve = dailyBudget('TEST_RV_BUDGET',1); reserve(); assert.throws(reserve, {status:429}) })
