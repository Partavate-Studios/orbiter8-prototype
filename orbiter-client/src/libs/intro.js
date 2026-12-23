// The intro: a new pilot's last night on Earth (docs/backstory.md, "Joining the game"; the approved mockup
// in docs/mockups/intro/). Where it starts from the player's state, the corporation the player subscribes
// to before the job is accepted, and its words. Every line here is a draft in the right voice: the copy is
// on Koda's list. Minerva's screens (components/intro/) are drawn from the data here: a new letter, film,
// registration step or line of a corporation's offer is added here, not in a component.

/**
 * Where the intro picks up, from the chain alone, so a reload lands in the right place:
 * - 'dark': no name filed: the power is off, only the ID scanner is lit;
 * - 'filing': the name was sent and is waiting to be mined;
 * - 'lit': the name is on file, the lights are on, the room is yours to explore;
 * - 'escort': the job was accepted and the ship is waiting to be mined;
 * - 'done': the pilot has a ship (the intro is over).
 * @param {{ haveAvatar: boolean, haveShip: boolean, pending: 'callsign' | 'ship' | null }} input
 */
export function introStart({ haveAvatar, haveShip, pending }) {
  if (haveShip) return 'done'
  if (pending === 'ship') return 'escort'
  if (haveAvatar) return 'lit'
  if (pending === 'callsign') return 'filing'
  return 'dark'
}

// ---------------------------------------------------------------- the corporation subscribed to
// Subscribing happens on the housing computer's first boot; the chain records it only when the job is
// accepted (Pilots.acceptJob). Until then it lives here, per network and account, so it survives a reload.
const subscriptionKey = (chainId, account) => `o8.intro.subscription.${chainId}.${String(account).toLowerCase()}`

/** The corporation id (1-based) the player subscribed to, or null. */
export function loadSubscription(chainId, account, storage = globalThis.localStorage) {
  try {
    const value = Number(storage?.getItem(subscriptionKey(chainId, account)))
    return value >= 1 ? value : null
  } catch {
    return null
  }
}
/**
 * Forgets the corporation. A local chain starts over on every run with the same chain id and accounts,
 * so a pick saved in an earlier run would come back for a new pilot with the same account.
 */
export function clearSubscription(chainId, account, storage = globalThis.localStorage) {
  try {
    storage?.removeItem(subscriptionKey(chainId, account))
  } catch {
    // storage blocked: nothing was saved
  }
}
export function saveSubscription(chainId, account, corporation, storage = globalThis.localStorage) {
  try {
    storage?.setItem(subscriptionKey(chainId, account), String(corporation))
  } catch {
    // Private windows can refuse storage: the subscription then lasts only this visit.
  }
}

// ---------------------------------------------------------------- the three corporations' looks and voices
// The chain names them (Corp X, Y and Z for now, renameable); their character is decided (backstory.md,
// Society): 1 the shareholder corporation, 2 the family conglomerate, 3 the space-born upstart. Colors are
// muted identity hues for their ads and the console's band: never yellow or pink.
const SERIF = "Georgia, 'Times New Roman', serif"
const MONO = "'Ubuntu Mono', ui-monospace, monospace"
export const CORP_LOOKS = [
  {
    key: 'X',
    kind: 'Shareholder corporation · Old Earth',
    character: 'Contracts, lawyers, quarterly results. Your rights, in writing.',
    feels: '“Your rights are protected by contract.”',
    color: '#8395c4',
    band: '#181c2c',
    font: SERIF,
    greeting: 'Account summary. Terms and conditions apply.',
    curfew:
      'Curfew, 22:00–05:00. Violent incidents in Block 7 exceed contract thresholds, and security response after hours is not guaranteed. Leaving voids your coverage under clause 14(c).',
    ad: ['Read the contract.', 'Then sign it.', 'Your rights, in writing.'],
    // its "we need pilots" advert (the sponsor screen, and the scene's adverts)
    pilots: {
      head: 'Pilots wanted.',
      lines: [
        'One contract. Forty-one pages. Every right you will ever have, itemized.',
        'Fly for us, and citizenship vests the day you are processed. Clause 2(a).'
      ],
      sign: 'Read it. Then sign it.'
    },
    // what sponsorship comes with, in its words: the same rows for each, to compare
    offer: [
      ['Housing', 'Unit 7-2216, under the Standard Occupancy Agreement.'],
      ['Stipend', '600¢ per cycle, less itemized deductions.'],
      ['Citizenship', 'By contract: the pilot program. It vests on processing.']
    ],
    welcome: (name) => ({
      from: `${name} Member Services`,
      subject: 'Notice of sponsorship: Unit 7-2216',
      body: [
        'Dear Occupant 7-2216,',
        `This notice confirms your enrolment in ${name} Sponsored Housing. Through the gratitude and grace of ${name} and its shareholders, you have been adopted as one of our sponsored, effective tonight.`,
        'Sponsored status entitles you to a unit, a stipend and the utilities you are now using. It is not citizenship. You are, however, cordially invited onto the path to citizenship, subject to its terms.',
        'As a first step, open the job database on this terminal and find your purpose. Positions are listed by eligibility.',
        'This message constitutes a binding welcome.'
      ]
    })
  },
  {
    key: 'Y',
    kind: 'Family conglomerate · Old Earth',
    character: 'Plans in generations. Loyalty for life. The group first.',
    feels: '“You’re taken care of, as long as you belong.”',
    color: '#86b09f',
    band: '#141d1a',
    font: null,
    greeting: 'Welcome home. We look after our own.',
    curfew:
      'Please stay inside until 05:00. There has been violence in the block tonight, and our guards can’t reach Block 7 in time. We worry when you don’t.',
    ad: ['We plan', 'in centuries.', 'Belong, and be looked after.'],
    pilots: {
      head: 'The family needs pilots.',
      lines: [
        'Our grandchildren will live among the stars. Someone has to go first.',
        'Fly for us, and you are one of ours for life. We would be honoured.'
      ],
      sign: 'Belong, and be looked after.'
    },
    offer: [
      ['Housing', 'A home in Block 7, among family.'],
      ['Stipend', '600¢ a cycle, and something extra on feast days.'],
      ['Citizenship', 'Fly for the family, and you’re one of us on arrival.']
    ],
    welcome: (name) => ({
      from: `The ${name} family`,
      subject: 'Welcome home',
      body: [
        'Dear one,',
        `Tonight the family took you in. Through the gratitude and grace of ${name}, you are now one of our sponsored: housed, fed and thought of.`,
        'Sponsored is where everyone begins. We would love to see you walk the path to citizenship, and one day sit at the table with us.',
        'The first step is a small one. Open the job database on your terminal and find your purpose. The family always has work for those who look.',
        'We are so glad you are here.'
      ]
    })
  },
  {
    key: 'Z',
    kind: 'Space-born upstart · The colonies',
    character: 'New money, new science, moving fast. Sometimes too fast.',
    feels: '“Get out there. We’ll figure out the rest.”',
    color: '#7fb5c2',
    accent: '#c49a78',
    band: '#121d21',
    font: MONO,
    greeting: 'hey. let’s get your numbers up.',
    curfew:
      'Stay in till 05:00. Block 7 gets rough after dark, and security out here is thin. Hang tight: we’ll get you off-world soon.',
    ad: ['Born out there.', 'Built fast.', 'Tomorrow ships today.'],
    pilots: {
      head: 'we need pilots. like, now.',
      lines: [
        'the ships are built. the stars are right there. we’re short on people who’ll go.',
        'fly for us: citizen on day one. we’ll figure out the rest on the way.'
      ],
      sign: 'tomorrow ships today.'
    },
    offer: [
      ['Housing', 'a unit. it has a door. power’s on us.'],
      ['Stipend', '600¢ a cycle. same as the others; we checked.'],
      ['Citizenship', 'fly. that’s it. that’s the path.']
    ],
    welcome: (name) => ({
      from: `${name} onboarding`,
      subject: 'you’re in (sponsored tier)',
      body: [
        'hey,',
        `good news: you’re sponsored. through the gratitude and grace of ${name} (legal makes us say that) you’ve got corporate sponsored housing, power and a stipend.`,
        'sponsored isn’t citizen. yet. we’d love to get you on the path to citizenship, and fast.',
        'step one: open the job database on your terminal and find your purpose. there’s one opening that fits. it’s a good one.',
        'more soon. probably.'
      ]
    })
  }
]
/** A corporation's look and name (id 1-based; names from the chain, or Corp X/Y/Z). */
export function corporation(id, names = []) {
  const look = CORP_LOOKS[(id - 1) % CORP_LOOKS.length] ?? CORP_LOOKS[0]
  return { id, ...look, name: names[id - 1] ?? `Corp ${look.key}` }
}

// ---------------------------------------------------------------- the night's facts and words (drafts)
export const UNIT = '7-2216'
export const BLOCK = 'Block 7'
export const CURFEW_WHY = 'violence high, security response limited'
export const TICKER = `MINERVA PUBLIC NOTICE · Curfew 22:00–05:00 · ${BLOCK}: ${CURFEW_WHY} · Pilot program hiring`
export const BALANCE = -45
export const CYCLE = [
  ['Stipend, through Minerva', '+600'],
  ['Unit fee', '−420'],
  ['Grid', '−95'],
  ['Nutrition', '−130']
]
/** The health score at the start of the night; each hit of the vape costs a point. */
export const HEALTH = 17
export const VAPE_HITS_BEFORE = 3

/**
 * The unit's mail. `face`: the one-off Minerva plays when you open the letter (components/minerva/
 * minerva-poses.js): a slow blink at a final notice, a wince at a rejection, a deadpan "ha" at the absurd ones,
 * a shake of the head at the loan.
 */
export const MAIL = [
  {
    from: 'Grid Utility',
    subject: 'Final notice: 3 cycles unpaid',
    tag: 'Overdue',
    face: 'slowBlink',
    body: [
      'Unit 7-2216: three cycles unpaid. Service continues at reduced priority. Brownouts in Block 7 are scheduled, not personal.'
    ]
  },
  {
    from: 'Block 7 Housing',
    subject: 'Unit fee overdue: 2 cycles',
    tag: 'Overdue',
    face: 'sideEye',
    body: [
      'Your unit fee is two cycles overdue. Affordable housing is a privilege of continued payment. Please pay through Minerva.'
    ]
  },
  {
    from: 'Harlan & Voss Logistics',
    subject: 'Re: Application 44817',
    tag: 'Rejection',
    face: 'wince',
    body: [
      'Dear Applicant 7-2216,',
      'After careful review against 9,412 applicants, we have selected candidates whose qualifications more closely match the position.',
      'Your rights under this decision are set out in Annex C. You may appeal within 3 days, at your own cost.'
    ]
  },
  {
    from: 'Talent Intake',
    subject: 'Your application was not reviewed',
    tag: 'Rejection',
    face: 'ha',
    body: [
      'Your application was not reviewed. Applications from non-citizens are reviewed when capacity allows. Capacity does not allow.'
    ]
  },
  {
    from: 'NutriLoan',
    subject: 'You’re pre-approved! 0% for 3 days',
    tag: '',
    face: 'no',
    body: [
      'Hungry? NutriLoan advances up to 200¢ of nutrition against your next stipend. 0% for 3 days, then the rate applies.'
    ]
  },
  {
    from: 'Block 7 Security',
    subject: 'Incident report: 3 assaults, 0 arrests',
    tag: '',
    face: 'startle',
    body: ['Incidents tonight: 3 assaults, 1 fire, 0 arrests. Response times are limited after curfew. Stay inside.']
  },
  {
    from: 'OxyPlus',
    subject: 'Your air could be better',
    tag: '',
    face: 'ha',
    body: ['Block 7’s air quality: poor. OxyPlus filters: better. Ask about our citizen discount.']
  }
]

/**
 * Your sponsor's welcome, on top of the unit's mail once you have one (shaped like a MAIL entry). `action`
 * names the console tab its button opens.
 * @param {object} corp  libs/intro corporation()
 */
export function welcomeMail(corp) {
  return { ...corp.welcome(corp.name), tag: 'New', face: 'perk', welcome: true, action: 'Jobs' }
}

/**
 * Registering with a sponsor: what Minerva's screen says it's doing, in turn (not a transaction yet, so
 * the wait is made up: Koda, 2026-12-23, at least 4 s). Each step takes REGISTRATION_STEP_MS.
 */
export const REGISTRATION_STEPS = [
  'Registering your choice',
  'Creating your account',
  'Transferring your utilities',
  'Assigning your housing file',
  'Updating your terminal'
]
export const REGISTRATION_STEP_MS = 900
export const REGISTRATION_DONE = 'Registration complete'

/**
 * The TV's films. None can be watched: each costs entertainment credits, and you have none. `face` is the
 * one-off Minerva plays when you ask for it; `say` her line, if she has one of her own for it.
 */
export const FILMS = [
  {
    title: 'The Great Regression',
    kind: 'Documentary · 6 parts',
    blurb: 'How everything got cheaper, then worse, then sponsored. Narrated by someone who was paid to sound calm.',
    credits: 40,
    face: 'slowBlink'
  },
  {
    title: 'Need for Speed 142',
    kind: 'Action',
    blurb: 'They still need it.',
    credits: 60,
    face: 'ha'
  },
  {
    title: 'Curfew: A Love Story',
    kind: 'Romance',
    blurb: 'Two units, one corridor, seven hours a night. They never meet.',
    credits: 35,
    face: 'sideEye'
  },
  {
    title: 'Stipend Day III: The Reckoning',
    kind: 'Thriller',
    blurb: 'The stipend comes in six days. The bills come first.',
    credits: 45,
    face: 'wince'
  },
  {
    title: 'Minerva Knows',
    kind: 'Horror',
    blurb: 'A building’s network learns too much about its occupants.',
    credits: 50,
    face: 'huff',
    say: 'I’ve seen it. It’s inaccurate. I don’t have a basement.'
  },
  {
    title: 'Last Shuttle to Citizenship',
    kind: 'Drama',
    blurb: 'One opening. Nine thousand applicants. Based on a true rejection letter.',
    credits: 45,
    face: 'noted'
  },
  {
    title: 'Cooking with Nutrition Paste',
    kind: 'Lifestyle · season 31',
    blurb: 'This week: the beige one, three ways.',
    credits: 15,
    face: 'no'
  },
  {
    title: 'Out There',
    kind: 'Nature',
    blurb: 'Eight hours of stars nobody has claimed yet. No narration.',
    credits: 25,
    face: 'peer'
  }
]
/** Entertainment credits in your account. */
export const ENTERTAINMENT_CREDITS = 0

export const OTHER_JOBS = ['Warehouse picker', 'Debt collector', 'Clinical trial', 'Security, night', 'Courier']
/** The pilot job's terms, plainly (backstory.md: it says what happens, and sells it as a new life). */
export function jobTerms(corpName) {
  return [
    ['Your body', 'is frozen and kept in cold storage, to be bought back one day.'],
    ['Your mind', 'is uploaded to Minerva. You fly a ship; she flies with you.'],
    ['Your name', 'out there is a call sign: the one on file.'],
    ['The work', 'Space shipping: trade, explore, claim the worlds you find.'],
    ['The terms', 'Keep most of what you earn. The program advances a hold of goods, and your debt comes with you.'],
    ['And', `citizenship of ${corpName}, from the day you’re processed.`]
  ]
}

/** What Minerva says, by moment. */
export const SAY = {
  scan: 'Scan your ID card.',
  // the hallway reader
  hallway: 'Unit 7-2216. Hold your ID card to the reader to sign in.',
  known: (name) => `Card read. Welcome back, ${name}.`,
  filed: (name) => `Verified. Welcome home, ${name}.`,
  mustFile: 'The door stays shut until you’re verified.',
  recognized: 'Card read. You’re on file. Welcome back.',
  // the dark room, as the door locks behind you
  arrive:
    'Welcome home. This is unit 7-2216, and I’m Minerva. You can reach my services through the building’s network. The power is off. Your card goes in the slot by the door.',
  noPower: 'No power yet. Your card goes in the slot by the door.',
  // your card in the slot, after the power is on (a hotel's rule: the card out, the power off)
  cardStays: 'Leave it in. The card comes out, the power goes off.',
  // the door, before a sponsor (after one, the sponsor's own curfew notice: corp.curfew)
  curfew:
    'Locked. Curfew runs from ten at night until five in the morning. There’s violence in Block 7 tonight, and nobody is paid to come if you call.',
  // the console's first open, as the lights come on
  // the power on from the terminal, when your sponsor already pays for it (a pilot back after a reload)
  powerOnSponsored: (corpName) => `Power is on. ${corpName} has your utilities. Welcome home.`,
  powerOn:
    'Power is on, for now. Please select a corporate sponsor within 24 hours to prevent any interruption to your utilities.',
  sponsorless: 'You have no sponsor. Compare them here; your utilities run on a 24-hour grace until you choose.',
  needsSponsor: 'That comes from a sponsor. You don’t have one yet.',
  registering: 'Registering you. Nothing for you to sign tonight.',
  registered: (name) => `Registration complete. You are sponsored by ${name}. They’ve sent a welcome.`,
  // while sponsorship is only a form (the next contracts make it a signed move: say what the wallet will ask here)
  sponsorWallet: 'Nothing to sign tonight: on Earth, sponsorship is a form. Out there, it goes on the record.',
  welcome: 'Your sponsor wrote. Read it; they’ll ask. The rest is two overdue bills and two rejections.',
  // the job accepted: the car
  car: 'A car has been dispatched to pick you up. It drives itself. Be ready.',
  carSoon: 'It’s here early.',
  carArrived: 'Your transportation has arrived. I’ve opened the door.',
  // the TV
  tv: 'Sponsored messages are free. Everything else costs entertainment credits.',
  tvNoSponsor: 'Every sponsor is advertising at you until you pick one.',
  noCredits: 'You need entertainment credits in your account. You have none. Try getting a job.',
  // naming your ship, in white
  processed:
    'The process is complete. You’ve been given your own Orbiter 8. It needs a name before I can wake you in it.',
  shipSigning: 'Sign it in your wallet. I’ll wait.',
  shipSent: 'Registering her. Stay with me.',
  shipDone: (ship) => `Registered: the ${ship}. Waking you now.`,
  shipFailed: 'That didn’t go through. Nothing was signed. You’re still here, and so am I.',
  // she says only the first words of opening and lightsOn aloud (speech/intro-welcome.txt,
  // speech/intro-signed-in.txt); the rest is read
  opening:
    'Welcome home. This is Minerva. You can reach my services through the building’s network. The unit stays shut until it has a registered occupant. Hold your ID card to the reader by the door, and sign in.',
  locked: 'Locked. Curfew runs until five.',
  // (you've lived here a while: Minerva knows you; the name is how she checks it's you, Koda 2026-12-23)
  askName: 'Card read. Verification step required: please provide your name.',
  filing: 'Verifying your identity.',
  lightsOn:
    'You’re signed in. Power is on. A few things before you get comfortable. Curfew runs from ten at night until five in the morning. The door stays locked until then, and after hours, security response is not guaranteed. Your utilities need a corporate sponsor within 24 hours: choose one at the terminal on the desk. You can switch sponsors later. On Earth, it’s free. Your account is on the terminal too. I wouldn’t look at it before bed. Good luck. Statistically, you’ll need it.',
  firstBoot:
    'This unit runs through a corporate sponsor. Compare them, and pick one within 24 hours. You can switch later; on Earth it’s free.',
  switching: 'Switching is free while you’re on Earth. Out there it costs, and what you own moves with you.',
  account: 'You owe 45. The stipend comes in 6 days. The bills come first.',
  health: (score) => `Your health score is ${score}. Your insurer would worry. You don’t have an insurer.`,
  mail: 'Two bills are overdue. One company said no, politely. Another didn’t read it.',
  jobs: 'One opening you qualify for. Read all of it before you sign.',
  database:
    'Your sponsor’s files. Theirs, so they read like theirs. The history is the same in all of them; I checked.',
  music: 'The building’s radio. It came with the unit, like the damp. Pick something, or give me some quiet.',
  shipName: 'Name your ship. It’s registered with me before pickup.',
  escort: 'Application filed. A car will arrive shortly to take you to processing.',
  // Her line after a hit, as your health score falls (it starts at HEALTH and stops at 1; Koda's lines below 13)
  vape: (hits, score) => {
    if (score <= 1) return 'This isn’t funny anymore.'
    if (score <= 4) return `Score ${score}. I’ve stopped doing the arithmetic. I’d like you to stop too.`
    if (score <= 8) return 'You’re not helping yourself by helping yourself.'
    if (score <= 12) return `That’s ${ordinal(hits)} today. You should consider not.`
    return `Vape. That’s ${ordinal(hits)} today. At this rate your score reaches zero in ${Math.max(1, Math.round(score / Math.max(1, hits)))} days. I’m only counting.`
  },
  // her first message in the game (its title is MESSAGE_TITLES.wake)
  wake: (ship, debt) =>
    `You’re awake. This is your ship, the ${ship}, in orbit over Earth. Your body is in storage. Your mind is here, with me. You owe the pilot program ${debt} credits. The hold carries the program’s advance. Sell it at the I.S.S., clear the debt, then go find a star nobody has. That’s the job.`
}
/** Short titles for Minerva's messages in the game, by the key of their words in SAY. */
export const MESSAGE_TITLES = { wake: 'You’re awake' }

function ordinal(n) {
  return (
    [
      'none',
      'one',
      'two',
      'three',
      'the fourth',
      'the fifth',
      'the sixth',
      'the seventh',
      'the eighth',
      'the ninth',
      'the tenth',
      'the eleventh',
      'the twelfth'
    ][n] ?? `number ${n}`
  )
}
