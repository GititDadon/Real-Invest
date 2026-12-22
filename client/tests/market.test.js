import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estimateRent, loadMarket } from '../src/components/dashboard/market.js'
const item = { city:'באר שבע', area:'א', rooms:3, type:'apartment' }
const row = (id, price) => ({ ad_id:id, price, rooms:3, property_type:'apartment', deal_type:'rent', location:{city:{name:item.city}, neighborhood:{name:item.area}} })
test('median of three distinct comparable asking rents', () => {
  assert.deepEqual(estimateRent(item,[row(1,2000),row(2,3000),row(3,9000),row(3,9000)]),{rent:3000,rentSamples:3})
})
test('insufficient evidence stays unknown', () => assert.equal(estimateRent(item,[row(1,2000),row(2,3000)]),null))
test('queries each city and preserves partial failure', async () => {
  const calls=[]
  const result=await loadMarket(async (_, {params})=>{calls.push(params); if(params.deal_type==='rent') throw Error('unavailable'); return {data:{properties:[]}}}, ['א','ב'],new AbortController().signal)
  assert.equal(calls.length,4); assert.equal(result.partial,true)
})
