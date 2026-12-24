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
  return `תשואה ${gross}%. תזרים ${money(m.monthlyCashFlow)} לחודש. ${m.monthlyCashFlow < 0 ? `נדרשת השלמה של ${money(d.annualGap)} בשנה; העסקה אינה עומדת ביעד תזרים לא שלילי.` : 'התזרים המחושב אינו שלילי.'} שכירות לאיזון ${money(Math.ceil(d.breakEven))}. אין בכך קביעה שהעסקה כדאית; יש לאמת נתונים ועלויות.`
}

// Preserve the listing estimate and its provenance, even when it is indirect.
export function advisorInputs(inputs, profile, searchEquity) {
  const equity = searchEquity ?? (profile.equity > 0 ? profile.equity : '')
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
    /^(?:מה|מהי|כמה|איך מחושבת) (?:ה)?תשואה(?: ברוטו)?(?: של העסקה| על הנכס)?$/.test(
      q,
    )
  )
    return 'yield'
  if (/^(מה|מהם) הסיכונים(?: בעסקה)?$/.test(q)) return 'risk'
  if (/^(?:כמה|איזה) הון עצמי (?:נדרש|צריך|צריך להשקיע)$/.test(q))
    return 'equity'
  if (/^(?:האם )?(?:העסקה משתלמת|כדאי להשקיע|מה התזרים(?: החודשי)?)$/.test(q))
    return 'overview'
  if (/^איך (?:אפשר )?לשפר את העסקה$/.test(q)) return 'improve'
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
  const budgetGap = profile.budget > 0 ? price - profile.budget : null
  const capital =
    i.availableCapital ?? (profile.equity > 0 ? profile.equity : null)
  const capitalGap =
    capital != null && d.costs?.equity != null ? d.costs.equity - capital : null
  const surplus =
    profile.monthlyIncome > 0 && profile.monthlyExpenses > 0
      ? profile.monthlyIncome - profile.monthlyExpenses
      : null
  const after = surplus != null && flow != null ? surplus + flow : null
  const reasons = []
  const profileNotes = []
  if (budgetGap != null)
    profileNotes.push(
      budgetGap > 0
        ? 'חריגה מהתקציב ב־' + money(budgetGap)
        : 'המחיר עומד בתקציב של ' + money(profile.budget),
    )
  if (capitalGap > 0)
    profileNotes.push(
      'חסר הון של לפחות ' + money(capitalGap) + ' כולל עלויות ידועות',
    )
  if (after != null)
    profileNotes.push('יתרה חודשית משוערת למשק הבית לאחר העסקה ' + money(after))
  if (profile.investmentGoal === 'rental_income')
    profileNotes.push(
      flow == null
        ? 'חסרים נתוני מימון לבדיקת יעד הכנסה שוטפת'
        : flow > 0
          ? 'נשארת הכנסה חודשית מהנכס'
          : 'הנכס אינו מספק הכנסה חודשית פנויה',
    )
  if (['value_appreciation', 'both'].includes(profile.investmentGoal))
    profileNotes.push(
      'יעד עליית הערך דורש בדיקת עסקאות באזור. אין כאן תחזית השבחה',
    )
  if (profile.riskTolerance === 'low')
    profileNotes.push(
      'בהתאם להעדפת סיכון נמוך, לעמידות בתרחישים ניתן משקל מוגדל',
    )
  if (budgetGap > 0) reasons.push('המחיר גבוה מהתקציב ב־' + money(budgetGap))
  if (capitalGap > 0)
    reasons.push('חסר הון של לפחות ' + money(Math.ceil(capitalGap)))
  if (flow < 0) reasons.push('נדרשת השלמה של ' + money(-flow) + ' בחודש')
  if (after < 0)
    reasons.push('משק הבית יישאר בגירעון של ' + money(-after) + ' בחודש')
  if (d.metrics.grossYield < target)
    reasons.push('התשואה נמוכה מיעד הסימולציה של ' + target + '%')
  if (d.stress && d.stress.passed < 4)
    reasons.push(
      d.stress.passed === 0
        ? 'בכל ארבעת התרחישים נוצר גירעון או הון שלילי'
        : d.stress.passed + ' מתוך 4 תרחישים עומדים במבחן',
    )
  const headline = reasons.length
    ? 'כדאי לבחון מחדש את תנאי העסקה'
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
  return {
    headline,
    reason:
      reasons.join('. ') ||
      (flow == null
        ? 'ניתן לבחון את התשואה בלבד'
        : 'התזרים אינו שלילי ויעד התשואה מתקיים לפי ההנחות'),
    ceiling,
    actions,
    weak,
    fit: profileNotes.length
      ? profileNotes.join('. ') + '.'
      : 'חסרים נתוני פרופיל להערכת התאמה אישית.',
  }
}

export function flowComparison(deal, current, full) {
  const baseline =
    deal.monthlyRent !== '' &&
    deal.monthlyRent != null &&
    +deal.equity <= +deal.purchasePrice
      ? calculateInvestment(deal).monthlyCashFlow
      : null
  if (!full) {
    if (current.equity === '' && +deal.equity === 0 && baseline != null)
      return (
        'בדשבורד חושב תזרים של ' +
        money(baseline) +
        ' בהנחת הון עצמי אפס. ביועץ נדרש אישור הסכום בהנחות המימון.'
      )
    return 'אין מספיק נתוני שכירות ומימון להשוואת תזרים.'
  }
  if (baseline == null)
    return 'הדשבורד לא הציג תזרים. כאן החישוב מבוסס על הנתונים שהושלמו ביועץ.'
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
    return 'התזרים זהה לדשבורד. משכר הדירה מנוכים החזר המשכנתה והוצאות הנכס בלבד.'
  return (
    'בדשבורד ' +
    money(baseline) +
    ' לחודש. ביועץ התזרים ' +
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
  ]
    .filter(([key]) => !profile[key])
    .map(([, label]) => label)
}
