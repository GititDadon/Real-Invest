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
const saleRow = id => ({ ad_id:id, deal_type:'sale', price:1500000, rooms:3, property_type:'apartment', built_size_m2:100, location:{city:{name:'א'}} })
test('a failed rent search still shows its city', async () => {
  const calls=[]
  const result=await loadMarket(async (_, {params})=>{calls.push(params); if(params.deal_type==='rent') throw Error('unavailable'); return {data:{properties:[saleRow(params.location)]}}}, ['א','ב'],new AbortController().signal)
  assert.equal(calls.length,4); assert.deepEqual(result.shownPlaces,['א','ב']); assert.equal(result.allPlacesShown,true)
})
test('names only the cities with properties when one fails or has none', async () => {
  const get = async (_, {params}) => {
    if (params.deal_type==='rent') return {data:{properties:[]}}
    if (params.location==='ב') throw Error('unavailable')
    return {data:{properties: params.location==='ג' ? [] : [saleRow(params.location)]}}
  }
  const result = await loadMarket(get, ['א','ב','ג','ד'], new AbortController().signal)
  assert.deepEqual(result.shownPlaces,['א','ד']); assert.equal(result.allPlacesShown,false)
})
test('at most 4 places are asked for (no extra requests)', async () => {
  const asked=new Set()
  const result=await loadMarket(async (_, {params})=>{asked.add(params.location); return {data:{properties:[saleRow(params.location)]}}}, ['א','ב','ג','ד','ה'],new AbortController().signal)
  assert.deepEqual([...asked],['א','ב','ג','ד']); assert.deepEqual(result.shownPlaces,['א','ב','ג','ד']); assert.equal(result.allPlacesShown,false)
})
test('region 1 (no places) names no cities', async () => {
  const result=await loadMarket(async ()=>({data:{properties:[saleRow('x')]}}), [],new AbortController().signal)
  assert.deepEqual(result.shownPlaces,[]); assert.equal(result.allPlacesShown,true)
})
test('every priced listing gets an estimate; similar rentals replace the CBS one', async () => {
  const sale = (id, area) => ({ ad_id:id, deal_type:'sale', price:1500000, rooms:3, property_type:'apartment', built_size_m2:100, location:{city:{name:item.city}, neighborhood:{name:area}} })
  const get = async (_, {params}) => ({ data:{ properties: params.deal_type==='rent' ? [row(1,2000),row(2,3000),row(3,9000)] : [sale('s1','א'), sale('s2','ב')] } })
  const { items } = await loadMarket(get, [item.city], new AbortController().signal)
  const byId = Object.fromEntries(items.map(listing => [listing.id, listing]))
  assert.equal(byId.s1.rent,3000); assert.equal(byId.s1.rentEstimate.method,'comparables'); assert.equal(byId.s1.rentSource,'estimate')
  assert.equal(byId.s2.rent,2774); assert.equal(byId.s2.rentEstimate.method,'cbs')
})
test('a plot on the dashboard gets no rent (no yield or cash flow)', async () => {
  const plot = { ad_id:'p1', deal_type:'sale', price:2000000, property_type:'מגרשים', size_m2:500, location:{city:{name:item.city}, neighborhood:{name:item.area}} }
  const get = async (_, {params}) => ({ data:{ properties: params.deal_type==='rent' ? [row(1,2000),row(2,3000),row(3,9000)] : [plot] } })
  const { items: [listing] } = await loadMarket(get, [item.city], new AbortController().signal)
  assert.equal(listing.rent,0); assert.equal(listing.rentEstimate,null); assert.equal(listing.rentSource,null)
})
