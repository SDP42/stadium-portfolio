// The Move: every starter's project told as one passing move. Four passes are the four
// steps that make it work, and the goal is the result. Steps and results come from the
// project documents; the small example inside each picture is made up, and the monitor says so.
// A step is [title, caption, picture kind, picture data]. Kinds are drawn in demo.js.
/** @type {Record<number, { steps: [string, string, string, any][], goal: [string, string] }>} */
export const moves = {
  1: { goal: ['24 h', 'live without a break, start to finish'], steps: [
    ['Register', 'One public site takes the entries: more than 700 registrations came through it.', 'cards', ['Register', 'Form a team', 'Submit', 'Shortlist']],
    ['Give each job its view', 'Admin, desk, meals and teams each get their own dashboard. The server decides who sees what.', 'graph', { nodes: [['Server', .5, .5, 1], ['Admin', .16, .2], ['Desk', .84, .2], ['Meals', .16, .82], ['Teams', .84, .82]], edges: [[0, 1], [0, 2], [0, 3], [0, 4]] }],
    ['Scan at the door', 'Database rules allow one confirmation per person, even when two desks scan at once.', 'gates', ['Pass scanned', 'Right person', 'Not used before', 'Meal confirmed']],
    ['Keep scores sealed', 'Marks stay hidden until they are approved. Only then does the leaderboard open.', 'bars', { rows: [['Team A', .92, '46'], ['Team B', .84, '42'], ['Team C', .7, '35']] }],
  ] },
  2: { goal: ['468', 'curated links between two medical languages'], steps: [
    ['Record', 'A practitioner records a diagnosis in its own NAMASTE code. Global reports need ICD-11.', 'table', { head: ['System', 'Code', 'ICD-11'], rows: [['Ayurveda', 'NAMASTE', '?'], ['Siddha', 'NAMASTE', '?'], ['Unani', 'NAMASTE', '?']], fix: {} }],
    ['Match, strictest first', 'Curated links come from ordered passes, from exact codes down to capped partial matches.', 'gates', ['Exact code', 'Trimmed notation', 'Single-word search', 'Exact English title', 'Partial, capped']],
    ['Say how sure it is', 'For codes outside that set, AI scores the candidates and names its decision.', 'bars', { rows: [['AUTO_SUGGEST', .91, 'strong'], ['EXPERT_REVIEW', .58, 'unsure'], ['NO_VALIDATED…', .22, 'weak']] }],
    ['Serve the standard', 'The answer goes out as a FHIR R4 ConceptMap, so a records system can use it directly.', 'graph', { nodes: [['NAMASTE', .14, .5], ['FHIR R4', .5, .5, 1], ['ICD-11', .86, .24], ['EMR', .86, .78]], edges: [[0, 1], [1, 2], [1, 3]] }],
  ] },
  4: { goal: ['2', 'graphs, one question: what fails next?'], steps: [
    ['Map the way in', 'The cyber graph asks whether an attacker can get from here to there.', 'graph', { nodes: [['Vendor', .1, .5], ['Gateway', .36, .26], ['SCADA', .62, .5, 1], ['Office PC', .36, .8], ['Controller', .9, .5]], edges: [[0, 1], [3, 1], [1, 2], [2, 4]] }],
    ['Follow the failure', 'The operational graph asks a different thing: if this fails, what else fails?', 'graph', { nodes: [['Substation', .12, .5, 1], ['Hospital', .56, .16, 1], ['Water', .56, .5, 1], ['Rail', .56, .84], ['Patients', .9, .16, 1]], edges: [[0, 1], [0, 2], [0, 3], [1, 4]] }],
    ['Weigh what matters', 'Impact is weighted by what people depend on, not by raw severity.', 'bars', { rows: [['Hospital', 1, '1.0'], ['Water', .9, '0.9'], ['Rail', .8, '0.8'], ['Data centre', .6, '0.6']] }],
    ['Rank the fixes', 'Scenarios run on a copy of the twin. Fixes are ranked by how much risk they remove.', 'bars', { rows: [['Split the network', .86, 'first'], ['Patch the gateway', .6, 'second'], ['Add sign-in checks', .38, 'third']] }],
  ] },
  5: { goal: ['0', 'changes to your data without approval'], steps: [
    ['Look before touching', 'It keeps an untouched raw copy, then profiles every column for problems.', 'table', { head: ['City', 'Age', 'Spend'], rows: [['Mumbai', '34', '1,200'], ['mumbai ', '29', '980'], ['Pune', '-4', '1,450']], bad: ['1,0', '2,1'] }],
    ['Propose, then wait', 'Cleaning is a plan first. Nothing runs until a person approves it.', 'table', { head: ['City', 'Age', 'Spend'], rows: [['Mumbai', '34', '1,200'], ['mumbai ', '29', '980'], ['Pune', '-4', '1,450']], bad: ['1,0', '2,1'], fix: { '1,0': 'Mumbai', '2,1': 'missing' } }],
    ['Keep the history', 'Every version of the dataset remembers where it came from.', 'gates', ['Version 1: raw copy', 'Version 2: cleaned', 'Version 3: features', 'Lineage checked']],
    ['Compare honestly', 'Classical and deep models are scored with the same metrics and fixed seeds.', 'bars', { rows: [['Model A', .84, '0.84'], ['Model B', .81, '0.81'], ['Baseline', .7, '0.70']] }],
  ] },
  3: { goal: ['7', 'East Coast ports checked for every ship'], steps: [
    ['Start from the decision', 'Which origin, which port, which contract, and when? Every feature serves that question.', 'chat', [['out', 'Should we fix a ship for Haldia this month?'], ['in', 'Checking the freight forecast, the port and the weather.']]],
    ['Forecast freight', 'Models are tested month by month on data they have not seen, against a no-change baseline.', 'chart', { up: .1 }],
    ['Check the port', 'Draft limits run from 9.5 m to 18 m. A ship that will not fit is refused.', 'bars', { rows: [['Shallowest port', .53, '9.5 m'], ['This ship', .78, '14 m'], ['Deepest port', 1, '18 m']] }],
    ['Give one call', 'Forecast, port fit, timing and risk become a single recommendation with its reasons.', 'gates', ['Freight forecast', 'Port fit', 'Timing', 'Risk', 'One call, with reasons']],
  ] },
  6: { goal: ['88.4%', 'concept precision in the project benchmark'], steps: [
    ['Read the layout', 'Columns are put back in reading order before any words are studied.', 'doc', { hot: [2, 5, 6] }],
    ['Find the ideas', 'spaCy finds the phrases and KeyBERT scores how much each one matters.', 'bars', { rows: [['machine learning', .92, 'key'], ['training data', .74, 'key'], ['page number', .12, 'noise']] }],
    ['Merge the meaning', 'Names more than 0.75 alike become one concept, so ML and Machine Learning meet.', 'graph', { nodes: [['ML', .22, .3], ['Machine Learning', .5, .56, 1], ['machine learning', .8, .3]], edges: [[0, 1], [2, 1]] }],
    ['Draw the links', 'Each link comes from the grammar of a real sentence, so it can be checked.', 'graph', { nodes: [['Model', .16, .3], ['learns from', .5, .3], ['Data', .84, .3, 1], ['needs', .5, .78], ['Labels', .84, .78]], edges: [[0, 1], [1, 2], [0, 3], [3, 4]] }],
  ] },
  8: { goal: ['700+', 'automated tests behind every deck'], steps: [
    ['Read the lecture', 'A PDF, an old deck or notes become an editable draft, planned as one idea per slide.', 'doc', { hot: [1, 4, 7] }],
    ['Choose the picture', 'Each idea gets one of 30 visual families, with a stated reason for the choice.', 'cards', ['Process → flow', 'Compare → table', 'Number → tile', 'Dates → timeline']],
    ['Lose nothing', 'A check reports which figures, dates, formulae and terms were kept on each slide.', 'gates', ['Figures kept', 'Dates kept', 'Formulae kept', 'Terms kept']],
    ['Teach with it', 'Out come PowerPoint, a web deck, quizzes and a tutor that knows the deck.', 'cards', ['PowerPoint', 'Web deck', 'Quizzes', 'Deck tutor']],
  ] },
  10: { goal: ['472', 'commits, and a reason for every decision'], steps: [
    ['Clear for take-off', 'Every ticket becomes a flight with a callsign. The check-in date is its departure time.', 'table', { head: ['Flight', 'Case', 'Priority'], rows: [['OD-24817', 'Refund', 'P1'], ['OD-24818', 'Voucher', 'P3'], ['OD-24819', 'Refund', 'P2']], fix: {} }],
    ['Link the repeats', 'The same refund raised three times becomes one linked case, not three strangers.', 'graph', { nodes: [['Email', .14, .2], ['Call', .14, .8], ['Chat', .5, .86], ['One case', .56, .42, 1], ['Controller', .88, .42]], edges: [[0, 3], [1, 3], [2, 3], [3, 4]] }],
    ['Route with reasons', 'The best controller is chosen by a score that anyone can read.', 'sum', { rows: [['Region match', 40], ['P1 urgency', 30], ['On shift', 15], ['Lowest load', 8]] }],
    ['See the storm early', 'Monte Carlo runs forecast which flights may miss their deadline before check-in.', 'chart', { up: .42, fan: 1 }],
  ] },
  7: { goal: ['₹0', 'of real money: every trade is on paper'], steps: [
    ['Say it', 'Speak or type in English, Hindi or Hinglish. One Conductor is listening.', 'chat', [['out', 'Scan the NIFTY 500 and find me a good setup.'], ['in', 'Scanner, News and Risk are on it.']]],
    ['Send the agents', 'Sixteen agents do the work as tools. Only the Conductor reasons.', 'graph', { nodes: [['Conductor', .5, .5, 1], ['Scanner', .14, .18], ['News', .5, .12], ['Risk', .86, .18], ['Broker', .86, .82], ['Backtester', .5, .9], ['Sentinel', .14, .82]], edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]] }],
    ['Stop at the gates', 'Limits live in code, outside the language model. Voice can tighten them, never loosen them.', 'gates', ['Paper mode only', 'Stop and size limits', 'Daily loss limit', 'Risk PASS for this order']],
    ['Explain the trade', 'Every trade, skip and block is told as a plain story with checked numbers.', 'chat', [['in', 'Skipped: the reward was too small for the risk.'], ['out', 'And if it had passed?'], ['in', 'A paper order, with its stop already set.']]],
  ] },
  11: { goal: ['28%', "better than 'repeat last week'"], steps: [
    ['Bring what you have', 'Billing exports, spreadsheets and a credit notebook are enough to begin.', 'table', { head: ['Item', 'Qty', 'Rate'], rows: [['Milk', '40', '₹28'], ['Rice 5 kg', '12', '₹340'], ['Soap', '25', '₹36']], fix: {} }],
    ['Make it add up', 'Price, volume and mix explain the change in sales, and sum to it exactly.', 'sum', { rows: [['Price', 12], ['Volume', 26], ['Mix', -4]] }],
    ['Earn the forecast', "A model ships only if it beats 'repeat last week' on a rolling backtest.", 'chart', { up: .3, week: 1 }],
    ['Ask in Hinglish', 'Answers come from tested tools, and a person approves every action.', 'chat', [['out', 'Kal kitna doodh mangwana hai?'], ['in', 'Yeh raha forecast, range ke saath.'], ['in', 'Order draft ready. Approve karein?']]],
  ] },
  9: { goal: ['41/42', 'laundered voice fakes caught'], steps: [
    ['Hear the call', 'A familiar voice wants money, fast. Is it safe to act on this request?', 'chat', [['in', 'It is me. Send the money now.'], ['in', 'Do not call back, I am in a meeting.'], ['out', 'Checking this with MIRAGE…']]],
    ['Call the witnesses', 'Voice, face, provenance, words and identity each testify, down to the exact second.', 'wave', { flag: [.46, .7], text: 'Exhibit 1: synthetic voice' }],
    ['Rules before odds', 'A doubtful detector can never talk a money request down to low risk.', 'gates', ['Asks for money', 'Policy rule applies', 'Evidence combined', 'Verdict: do not act']],
    ['Run the cure', 'It does not stop at a warning. It helps you hold, verify and report.', 'cards', ['Hold the money', 'Challenge them', 'Draft for 1930', 'Evidence pack']],
  ] },
};
