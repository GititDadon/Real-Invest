// Deliberately narrow grammar: unrecognized words go to the AI, never silently dropped.
export function localSearch(query) {
  let rest = query.trim().replace(/\s+/g, ' ')
  const f = { places: [], region: null, minRooms: null, maxRooms: null, minPrice: null, maxPrice: null, equity: null, minYield: null, positive: false, myBudget: false, unsupported: false }
  const head = /^(?:דירה|דירות|נכס|נכסים) ב(באר שבע|דימונה|אשקלון|אשדוד|נתיבות|אופקים|רמלה|לוד|חיפה|ירושלים|תל אביב|ראשון לציון|פתח תקווה)(?= |$)/u.exec(rest)
  if (!head) return null
  f.places.push(head[1]); rest = rest.slice(head[0].length).trim()
  const seen = new Set()
  while (rest) {
    rest = rest.replace(/^(?:עם |ו(?=עד |לפחות |תשואה |הון ))/u, '')
    let m, key, value
    if ((m = /^(עד|מעל|לפחות) (\d+(?:\.\d+)?) (אלף|מיליון) שקל(?:ים)?(?= |$)/u.exec(rest))) {
      if (m[1] === 'מעל') return null // strict inequality cannot be represented
      key = m[1] === 'עד' ? 'maxPrice' : 'minPrice'; value = Number(m[2]) * (m[3] === 'אלף' ? 1000 : 1000000)
    } else if ((m = /^(?:תשואה(?: שנתית)? של לפחות|תשואה(?: שנתית)? לפחות) (\d+(?:\.\d+)?) ?(?:אחוז(?:ים)?|%)(?= |$)/u.exec(rest))) {
      key = 'minYield'; value = Number(m[1])
    } else if ((m = /^(?:(עד|לפחות) )?(\d+(?:\.\d+)?) חדרים(?= |$)/u.exec(rest))) {
      key = m[1] === 'עד' ? 'maxRooms' : 'minRooms'; value = Number(m[2]);
      if (!m[1]) { if (seen.has('maxRooms')) return null; f.maxRooms = value; seen.add('maxRooms') }
    } else if ((m = /^הון עצמי (\d+(?:\.\d+)?) (אלף|מיליון) שקל(?:ים)?(?= |$)/u.exec(rest))) {
      key = 'equity'; value = Number(m[1]) * (m[2] === 'אלף' ? 1000 : 1000000)
    } else return null
    if (seen.has(key)) return null
    seen.add(key); f[key] = value; rest = rest.slice(m[0].length).trim()
  }
  return f
}
