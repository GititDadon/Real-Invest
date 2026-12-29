import { householdSurplus } from './advisorFit.js'
import { calculateInvestment } from './investmentCalculations.js'
import { decision } from './decision.js'
import money from './formatCurrency.js'
export function advisorAnswer(topic, inputs, target = 4.5) {
  const price = +inputs.purchasePrice
  if (!Number.isFinite(price) || price <= 0) return 'יש להזין מחיר רכישה תקין.'
  const d = decision(inputs, target)
  if (topic === 'equity')
    return `${d?.costs?.equity != null ? `הון נדרש לפי המימון הנוכחי ועלויות ידועות: ${money(d.costs.equity)}. ${d.costs.complete ? '' : 'חסרות עלויות רכישה. '}` : ''}במימון 50% נדרשים ${money(price * 0.5)}, במימון 70% ${money(price * 0.3)}, ובמימון 75% ${money(price * 0.25)} לפני עלויות רכישה. אלו תרחישים בלבד, לא זכאות. ${d?.extraEquity != null ? `לפי הריבית והתקופה שהוזנו, תוספת הון של ${money(d.extraEquity)} נדרשת לאיזון התזרים.` : ''}`
  if (!d)
    return 'אין נתון שכירות מספיק. יש להזין הערכת שכירות מבוססת לפני חישוב תשואה או תזרים.'
  const gross = d.metrics.grossYield.toFixed(2),
    m = d.metrics.full
  if (topic === 'yield')
    return `שכירות שנתית ${money(+inputs.monthlyRent * 12)} חלקי מחיר ${money(price)} = ${gross}%. יעד התשואה שנבחר: ${target}%. לפני הוצאות ומימון.`
  if (!m) return 'יש להשלים הנחות מימון והוצאות תקינות לפני חישוב תזרים.'
  if (topic === 'risk')
    return (
      d.stress.rows
        .map(
          (r) =>
            `${r.name}: ${money(r.cash)} לחודש בממוצע${r.value != null ? `, שווי ${money(r.value)}` : ''}.`,
        )
        .join(' ') + ' אלו תרחישי המחשה, לא תחזית.'
    )
  if (topic === 'improve')
    return `ליעד תשואה ${target}% מחיר הרכישה המרבי הוא ${money(d.targetPrice)} (${money(Math.max(0, price - d.targetPrice))} הפחתה נדרשת). ${d.maxPrice != null ? `לאיזון תזרים בהון עצמי קבוע ובאותם תנאי מימון: מחיר מרבי ${money(d.maxPrice)}. לחלופין תוספת הון ${money(d.extraEquity)}.` : ''} שכירות לאיזון: ${money(Math.ceil(d.breakEven))}. אלו יעדים מתמטיים, לא שווי שוק.`
  return `תשואה ${gross}%. תזרים ${money(m.monthlyCashFlow)} לחודש. ${m.monthlyCashFlow < 0 ? `נדרשת השלמה של ${money(d.annualGap)} בשנה; ההשקעה אינה עומדת ביעד תזרים לא שלילי.` : 'התזרים המחושב אינו שלילי.'} שכירות לאיזון ${money(Math.ceil(d.breakEven))}. אין בכך קביעה שההשקעה כדאית; יש לאמת נתונים ועלויות.`
}

// Preserve the listing estimate and its provenance, even when it is indirect.
export function advisorInputs(inputs, profile, searchEquity) {
  const equity = searchEquity ?? (profile.equity ?? '')
  return {
    ...inputs,
    equity,
    monthlyRent: inputs.monthlyRent ?? '',
  }
}

export function localTopic(question) {
  const q = question
    .replace(/[?.,!]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (
    /^(?:מה|מהי|כמה|איך מחושבת) (?:ה)?תשואה(?: ברוטו)?(?: של (?:העסקה|ההשקעה)| על הנכס)?$/.test(
      q,
    )
  )
    return 'yield'
  if (/^(מה|מהם) הסיכונים(?: ב(?:עסקה|השקעה))?$/.test(q)) return 'risk'
  if (/^(?:כמה|איזה) הון עצמי (?:נדרש|צריך|צריך להשקיע)$/.test(q))
    return 'equity'
  if (/^(?:האם )?(?:(?:העסקה|ההשקעה) משתלמת|כדאי להשקיע|מה התזרים(?: החודשי)?)$/.test(q))
    return 'overview'
  if (/^איך (?:אפשר )?לשפר את (?:העסקה|ההשקעה)$/.test(q)) return 'improve'
  return null
}

export function rentConfidence(i) {
  if (i.monthlyRent == null || i.monthlyRent === '') return 'חסר נתון שכירות'
  if (i.rentSource !== 'estimate') return 'סכום שהוזן · לא אומת מול השוק'
  const e = i.rentEstimate
  if (['yield', 'national'].includes(e?.method)) {
    const source = e.method === 'yield' ? 'מחוז ' + e.district : 'ממוצע ארצי'
    return (
      'אמינות נמוכה · השכירות נגזרה מתשואת ' +
      source +
      '. התשואה המוצגת משקפת אותה הנחה. יש לאמת מול חוזה או דירות דומות.'
    )
  }
  if (e?.method === 'comparables')
    return (
      'אמינות בינונית · מחירים מבוקשים ב־' +
      e.count +
      ' מודעות דומות, ללא חוזים חתומים.'
    )
  if (e?.method === 'cbs')
    return 'אמינות מוגבלת · ממוצע הלמ״ס לפי עיר וחדרים, ' + e.period + '.'
  return 'מקור השכירות לא אומת'
}

export function stressAdvice(row, base) {
  const loss = Math.max(0, base - row.cash)
  const reserve = Math.ceil(Math.max(0, -row.cash) * 12)
  if (row.equityAfter != null)
    return row.equityAfter < 0
      ? 'החוב גבוה מהשווי בתרחיש זה. בדקו אפשרות לצמצם את ההלוואה ב־' +
          money(Math.ceil(-row.equityAfter)) +
          ' לפני רכישה.'
      : 'במכירה בתרחיש הזה יישארו ' +
          money(row.equityAfter) +
          ' לפני עלויות מכירה. השוו לסכום שתצטרכו במועד היציאה.'
  return (
    'ירידה של ' +
    money(loss) +
    ' בחודש לעומת הבסיס. ' +
    (reserve
      ? 'בדקו אם תוכלו להקצות ' + money(reserve) + ' לכיסוי הגירעון לשנה.'
      : 'התזרים נשאר מאוזן או חיובי. בדקו גם את מועד התשלומים בפועל.')
  )
}

// Profile information stays local. Household expenses are distinct from property costs.
export function investmentBrief(d, i, profile, target) {
  const price = +i.purchasePrice
  const flow = d.metrics.full?.monthlyCashFlow
  const weak =
    i.rentSource === 'estimate' &&
    ['national', 'yield'].includes(i.rentEstimate?.method)
  const budgetGap = profile.budget != null ? price - profile.budget : null
  const capital =
    i.availableCapital ?? (profile.equity ?? null)
  const capitalGap =
    capital != null && d.costs?.equity != null ? d.costs.equity - capital : null
  const surplus = householdSurplus(profile)
  const after = surplus != null && flow != null ? surplus + flow : null
  const reasons = []
  // Keep standalone answers complete without repeating verdict warnings in the overview.
  const warnings = []
  const highlights = []
  if (budgetGap > 0) warnings.push('חריגה מהתקציב ב־' + money(budgetGap))
  else if (budgetGap != null) highlights.push('המחיר עומד בתקציב של ' + money(profile.budget))
  if (capitalGap > 0)
    warnings.push('חסר הון של לפחות ' + money(Math.ceil(capitalGap)) + ' כולל עלויות ידועות')
  if (after != null) {
    const balance = 'יתרה חודשית משוערת למשק הבית לאחר ההשקעה ' + money(after)
    if (after < 0) warnings.push(balance)
    else highlights.push(balance)
  }
  if (profile.investmentGoal === 'rental_income' && flow > 0)
    highlights.push('נשארת הכנסה חודשית מהנכס')
  if (['value_appreciation', 'both'].includes(profile.investmentGoal))
    highlights.push(
      'יעד עליית הערך דורש בדיקת עסקאות באזור. אין כאן תחזית השבחה',
    )
  if (profile.riskTolerance === 'low')
    highlights.push(
      'בהתאם להעדפת סיכון נמוך, לעמידות בתרחישים ניתן משקל מוגדל',
    )
  if (budgetGap > 0) reasons.push('המחיר גבוה מהתקציב ב־' + money(budgetGap))
  if (capitalGap > 0)
    reasons.push('חסר הון של לפחות ' + money(Math.ceil(capitalGap)))
  if (flow < 0) reasons.push('נדרשת השלמה של ' + money(-flow) + ' בחודש')
  if (after < 0)
    reasons.push('משק הבית יישאר בגירעון של ' + money(-after) + ' בחודש')
  const growthOnly = profile.investmentGoal === 'value_appreciation'
  if (profile.investmentGoal === 'rental_income' && flow === 0 && +i.monthlyRent > 0)
    reasons.push('לא נותרת הכנסה חודשית פנויה מהנכס')
  if (profile.investmentGoal !== 'rental_income' && d.base?.profit < 0)
    reasons.push('בשווי קבוע ההפסד לפי העלויות הידועות הוא ' + money(-d.base.profit))
  if (!growthOnly && +i.monthlyRent === 0)
    reasons.push('ללא שכירות הנכס אינו מספק הכנסה שוטפת')
  else if (!growthOnly && d.metrics.grossYield < target)
    reasons.push('התשואה נמוכה מהיעד שהונח בסימולציה, ' + target + '%')
  if (d.stress && d.stress.passed < d.stress.rows.length) {
    reasons.push('הנכס עמד ב־' + d.stress.passed + ' מתוך ' + d.stress.rows.length + ' תרחישים ללא תמיכה ממשק הבית')
  }
  const profileNotes = [...warnings, ...highlights]
  const headline = profile.investmentGoal === 'rental_income' && flow != null && flow <= 0
    ? 'ההשקעה אינה מספקת הכנסה חודשית פנויה'
    : growthOnly && d.base?.profit < 0
      ? 'נדרשת עליית ערך כדי להגיע לאיזון'
      : profile.investmentGoal === 'both' && d.base?.profit < 0
        ? 'השכירות לבדה אינה מכסה את עלות ההשקעה'
        : reasons.length
    ? 'כדאי לבחון מחדש את תנאי ההשקעה'
    : flow == null
      ? 'נדרשים נתוני מימון להחלטה'
      : weak
        ? 'יש לאמת את השכירות לפני החלטה'
        : 'יש בסיס להמשך בדיקה'
  const ceiling = Math.floor(d.targetPrice)
  const reduction = Math.max(0, price - ceiling)
  const actions = [
    ceiling <= 0
      ? 'נדרשת שכירות חיובית כדי להגיע ליעד.'
      : reduction > 0
        ? 'כדי לעמוד ביעד, נדרשת הפחתה של ' +
          money(reduction) +
          ' (' +
          ((reduction / price) * 100).toFixed(1) +
          '%) מהמחיר המבוקש.'
        : 'המחיר המבוקש עומד ביעד. הפחתה נדרשת: 0%.',
    'במחיר המבוקש היעד דורש שכירות של ' +
      money(Math.ceil((price * target) / 1200)) +
      ' בחודש. בדקו אם היא נתמכת בשוק.',
  ]
  if (flow < 0)
    actions.push(
      'לאיזון התזרים נדרשת שכירות של ' +
        money(Math.ceil(d.breakEven)) +
        (d.extraEquity > 0
          ? ' בחודש או תוספת הון של ' +
            money(Math.ceil(d.extraEquity)) +
            ' באותם תנאי מימון.'
          : ' בחודש.'),
    )
  const insights = reasons.length ? reasons : [
    flow == null
      ? 'יש להשלים הוצאות ומימון לפני הערכת הרווחיות'
      : growthOnly ? 'התזרים אינו שלילי. יש לבחון את מחיר המכירה הנדרש לאיזון' : 'התזרים אינו שלילי ויעד התשואה מתקיים לפי ההנחות',
  ]
  return {
    headline,
    insights,
    reason: insights.join('. '),
    ceiling,
    actions,
    weak,
    highlights: highlights.join('. '),
    fit: profileNotes.length
      ? profileNotes.join('. ') + '.'
      : 'חסרים נתוני פרופיל להערכת התאמה אישית.',
  }
}

export function flowComparison(deal, current, full) {
  const baseline =
    deal.monthlyRent !== '' &&
    deal.monthlyRent != null &&
    Number.isFinite(deal.equity) &&
    +deal.equity <= +deal.purchasePrice
      ? calculateInvestment(deal).monthlyCashFlow
      : null
  if (!full) {
    if (current.equity === '' && deal.equity == null)
      return 'חסר הון עצמי. הזינו סכום בהנחות המימון או בפרופיל כדי לחשב תזרים.'
    return 'אין מספיק נתוני שכירות ומימון להשוואת תזרים.'
  }
  if (baseline == null)
    return 'התזרים חושב לאחר השלמת הנתונים.'
  const changes = [
    ['monthlyRent', 'שכירות'],
    ['equity', 'הון עצמי'],
    ['interestRate', 'ריבית'],
    ['mortgageYears', 'תקופת הלוואה'],
    ['monthlyExpenses', 'הוצאות הנכס'],
  ]
    .filter(([key]) => +deal[key] !== +current[key])
    .map(([, label]) => label)
  const delta = Math.round(full.monthlyCashFlow) - Math.round(baseline)
  if (!delta)
    return 'התזרים לא השתנה. הוא משקף את השכירות בניכוי החזר המשכנתה והוצאות הנכס.'
  return (
    'לפני השינוי התזרים היה ' +
    money(baseline) +
    ' לחודש. כעת הוא ' +
    (delta > 0 ? 'גבוה' : 'נמוך') +
    ' ב־' +
    money(Math.abs(delta)) +
    ' בעקבות שינוי בהנחות (' +
    changes.join(', ') +
    ').'
  )
}

export function missingProfile(profile) {
  return [
    ['budget', 'תקציב'],
    ['equity', 'הון עצמי'],
    ['monthlyIncome', 'הכנסה'],
    ['monthlyExpenses', 'הוצאות משק הבית'],
    ['investmentGoal', 'מטרת השקעה'],
    ['riskTolerance', 'רמת סיכון'],
    ['investmentYears', 'טווח השקעה'],
  ]
    .filter(([key]) => profile[key] == null || profile[key] === '')
    .map(([, label]) => label)
}
