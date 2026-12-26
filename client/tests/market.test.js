import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estimateRent, loadMarket } from '../src/components/dashboard/market.js'
const item = { city:'באר שבע', area:'א', rooms:3, type:'apartment', sizeSqm:100 }
const row = (id, price, size = 100) => ({ ad_id:id, price, built_size_m2:size, rooms:3, property_type:'apartment', deal_type:'rent', location:{city:{name:item.city}, neighborhood:{name:item.area}} })
test('median price per m² of three distinct comparable asking rents', () => {
  const estimate = estimateRent(item,[row(1,2000),row(2,3000),row(3,9000),row(3,9000)])
  assert.equal(estimate.amount,3000); assert.equal(estimate.count,3); assert.equal(estimate.method,'comparables')
})
test('insufficient evidence stays unknown', () => assert.equal(estimateRent(item,[row(1,2000),row(2,3000)]),null))
test('queries each city and preserves partial failure', async () => {
  const calls=[]
  const result=await loadMarket(async (_, {params})=>{calls.push(params); if(params.deal_type==='rent') throw Error('unavailable'); return {data:{properties:[{ad_id:params.location, price:1000000}]}}}, ['חיפה','עכו'],new AbortController().signal)
  assert.equal(calls.length,4); assert.equal(result.partial,true)
})
test('every priced listing gets an estimate; similar rentals replace the CBS one', async () => {
  const sale = (id, area) => ({ ad_id:id, deal_type:'sale', price:1500000, rooms:3, property_type:'apartment', built_size_m2:100, location:{city:{name:item.city}, neighborhood:{name:area}} })
  const get = async (_, {params}) => ({ data:{ properties: params.deal_type==='rent' ? [row(1,2000),row(2,3000),row(3,9000)] : [sale('s1','א'), sale('s2','ב')] } })
  const { items } = await loadMarket(get, [item.city], new AbortController().signal)
  const byId = Object.fromEntries(items.map(listing => [listing.id, listing]))
  assert.equal(byId.s1.rent,3000); assert.equal(byId.s1.rentEstimate.method,'comparables'); assert.equal(byId.s1.rentSource,'estimate')
  assert.equal(byId.s2.rent,2774); assert.equal(byId.s2.rentEstimate.method,'cbs')
})
