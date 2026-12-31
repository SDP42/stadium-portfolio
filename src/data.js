// All project facts come from the READMEs and commit history of github.com/SDP42.
export const profile = {
  name: 'Swayam Panchal',
  fullName: 'Swayam Devendra Panchal',
  role: 'Data Science · Machine Learning · Generative AI',
  college: 'Dwarkadas J. Sanghvi College of Engineering',
  degree: 'B.Tech, Artificial Intelligence & Data Science',
  location: 'Mumbai, India',
  email: 'panchalswayam35@gmail.com',
  github: 'https://github.com/SDP42',
  linkedin: 'https://www.linkedin.com/in/swayam-panchal-11281b34a/',
  repos: 58,
  phone: '', // add a number and set showPhone: true to list it on the contact page
  showPhone: false,
};

export const education = [
  { years: '2024 – 2028', school: 'Dwarkadas J. Sanghvi College of Engineering', detail: 'B.Tech, Artificial Intelligence & Data Science · Mumbai University · SGPA 10 in semester 5', score: '9.75', unit: 'CGPA / 10' },
  { years: '2024', school: 'Vidyaniketan Junior College of Commerce and Science', detail: 'HSC · Maharashtra State Board', score: '87.67', unit: '%' },
  { years: '2022', school: 'Shree Siddhi Vinayagar English High School', detail: 'SSC · Maharashtra State Board', score: '93', unit: '%' },
];

export const honours = [
  { big: '5×', label: 'Hackathon podiums', note: 'Three first places and two thirds, all with Team Outliers.' },
  { big: '4×', label: 'Ideathon podiums', note: 'Two of them in one weekend at IIT Bombay.' },
  { big: 'JPMC', label: 'Code for Good', note: 'J.P. Morgan Chase & Co. hackathon building tech for non-profits.' },
];

// The trophy room, newest first. `place` is 1, 2 or 3; photos live in public/wins as
// <id>.webp and <id>-small.webp. `project` links a win to its card; `code` is for
// team builds that are not in this portfolio. `focus` keeps faces in the thumbnail.
export const wins = [
  { id: 'maruti', kind: 'Ideathon', place: 2, result: '1st runner-up', title: 'Maruti Suzuki Innovation Hackathon', host: 'E-Cell, IIT Bombay', when: "E-Summit '26", prize: 75000, built: 'SuRaksha Mesh', code: 'https://github.com/vizsh/suraksha',
    text: 'Cars and phones already on the road share what they see, so a driver is warned about a hazard before it is in view.', alt: "Team Outliers on stage at IIT Bombay with the Maruti Suzuki Innovation Hackathon cheque", focus: '42% 70%' },
  { id: 'cnl', kind: 'Ideathon', place: 2, result: '1st runner-up', title: 'CNL Ideathon', host: 'E-Cell, IIT Bombay', when: "E-Summit '26", prize: 75000, built: 'One Shipment', code: 'https://github.com/vizsh/OneShipment',
    text: 'One live record for everyone on an Indian export, with the documents checked before they are filed.', alt: 'Three members of Team Outliers with their cheque at the IIT Bombay main gate', focus: '40% 60%' },
  { id: 'd3coy', kind: 'Hackathon', place: 1, result: '1st place', title: 'D3COY 1.0', host: 'DJS ISACA, DJSCE', when: '1 November 2026', prize: 25000, built: 'MIRAGE', project: 'MIRAGE',
    text: 'The captain of this team: it checks a suspicious call, voice note or message and says whether it is safe to act on.', alt: 'Team Outliers holding the D3COY 1.0 winner cheque', focus: '50% 52%' },
  { id: 'craftverse', kind: 'Hackathon', place: 3, result: '3rd place', title: 'Craftverse 2026', host: 'PCCOER, Pune', when: '6 October 2026', prize: 10000,
    text: 'A podium away from home, at Pimpri Chinchwad College of Engineering and Research in Pune.', alt: 'Three members of Team Outliers on stage with the Craftverse 2026 cheque', focus: '50% 40%' },
  { id: 'zenith', kind: 'Hackathon', place: 1, result: '1st place', title: 'Zenith 1.0', host: 'Sathaye College, Mumbai', when: 'August 2026', prize: 15000, built: 'Nexus Campus', code: 'https://github.com/vizsh/zenith_1',
    text: 'A 3D digital twin of a college campus, with AI agents watching its energy, crowds, labs and queues.', alt: 'Team Outliers on stage receiving the Zenith Hackathon 2026 winner cheque', focus: '45% 60%' },
  { id: 'plannerd', kind: 'Ideathon', place: 2, result: 'Runner-up', title: 'Plannerd 6.0', host: 'DJSCE E-Cell', when: 'E-Summit 2K26', prize: 20000,
    text: "A home podium, at our own college's entrepreneurship summit.", alt: 'Team Outliers receiving the Plannerd 6.0 runner-up cheque at DJSCE', focus: '52% 45%' },
  { id: 'techtatva', kind: 'Hackathon', place: 1, result: '1st place', title: 'Tech Tatva', host: 'NMFC College of Commerce & Science', when: 'Second year',
    text: 'Five of us, five gold medals.', alt: 'Five members of Team Outliers wearing medals and holding Tech Tatva certificates', focus: '50% 58%' },
  { id: 'commit', kind: 'Hackathon', place: 3, result: '3rd place', title: 'Commit 1.0', host: 'MPSTME, Mumbai', when: 'Second year', built: 'Stratify', project: 'Stratify',
    text: 'Algorithmic trading for people who do not write code: build a strategy, then test it on history.', alt: 'Three members of Team Outliers holding the Commit 1.0 trophy', focus: '55% 60%' },
];

export const roles = [
  { when: 'Committee', title: 'Secretary · DJS NSDC × Infomatrix', org: 'DJSCE', text: 'Co-led Elevate 1.0, a 24-hour national hackathon. I manage events, sponsorships and a 47-member organising committee.' },
  { when: 'Jun – Jul 2026', title: 'AI Data Analyst', org: 'InAmigos Foundation', text: 'Data cleaning, EDA and statistical analysis in Python, Pandas and NumPy, with dashboards and reports that drove decisions.' },
  { when: 'Ongoing', title: 'Mentor', org: 'DJSCE · Infomatrix Python Bootcamp', text: 'Teach juniors Python, NumPy, Pandas, Matplotlib, Seaborn and core ML through hands-on sessions and notebooks.' },
];

export const interests = ['Football & tactics', 'Sports analytics', 'Explainable AI', 'AI in education', 'Cyber-safety', 'Hackathons'];

const gh = (r) => `https://github.com/SDP42/${r}`;

// A PDF project document for every project, served from public/project-docs
export const projectDoc = (title) => PROJECT_DOCS[title] ? `/project-docs/${PROJECT_DOCS[title]}` : null;
const PROJECT_DOCS = {
  'Elevate 1.0': 'elevate-project-document.pdf',
  'NAMASTE × ICD-11': 'namaste-icd11-project-document.pdf',
  'OHMEN': 'ohmen-project-document.pdf',
  'DataPilot': 'datapilot-project-document.pdf',
  'East Coast Freight Desk': 'east-coast-freight-desk-project-document.pdf',
  'BrainMapAI': 'brainmapai-project-document.pdf',
  'Learnova V2': 'learnova-v2-project-document.pdf',
  'OpsDesk': 'opsdesk-project-document.pdf',
  'MERIDIAN': 'meridian-project-document.pdf',
  'VyaparAI': 'vyaparai-project-document.pdf',
  'WorldCupAI 2026': 'worldcupai-2026-project-document.pdf',
  'Grip Guild': 'grip-guild-project-document.pdf',
  'MIRAGE': 'mirage-project-document.pdf',
  'Stratify': 'stratify-project-document.pdf',
  'Parallel': 'parallel-project-document.pdf',
  'Smart Resort 360': 'smart-resort-360-project-document.pdf',
  'DriftWard': 'driftward-project-document.pdf',
  'CityPulse AI': 'citypulse-ai-project-document.pdf',
  'Learnova IPD': 'learnova-ipd-project-document.pdf',
  'Football Analytics': 'football-analytics-project-document.pdf',
  'Medical AI · Chest X-ray': 'medical-ai-project-document.pdf',
  'HackNova L5614': 'hacknova-project-document.pdf'
};

// The starting XI, in a 4-3-3. Pitch runs along x (-52.5 → 52.5), attacking +x.
// `order` is the tour order: build-up play from the keeper to the striker.
/**
 * @typedef {object} Player A project in the Starting XI
 * @property {number} no Shirt number (unique)
 * @property {string} pos Short position, e.g. 'ST'
 * @property {string} posName Full position name
 * @property {[number, number]} at Home position on the pitch (x, z) in metres
 * @property {string} title Project name
 * @property {string} repo GitHub URL
 * @property {string} [live] Live demo URL
 * @property {number} commits Commit count on GitHub
 * @property {string} event Where it was built
 * @property {string} tagline One line, 55-68 characters
 * @property {string} about Description, 180-200 characters
 * @property {string[]} points Three highlights, 52-70 characters each
 * @property {string[]} stack Technology tags
 * @property {boolean} [captain] The featured project
 */

/** @type {Player[]} */
export const squad = [
  {
    no: 1, pos: 'GK', posName: 'Goalkeeper', at: [-46, 0],
    title: 'Elevate 1.0', repo: gh('Elevate1.0'), live: 'https://elevate1-0.vercel.app',
    commits: 145, event: '24-hour national hackathon · DJS NSDC × Infomatrix',
    tagline: "The official platform that ran a 24-hour national hackathon.",
    about: "Co-built and deployed the Elevate 1.0 website and portals for submissions, shortlisting, on-day check-in and meal passes, then kept it live for all 24 hours as one system for every participant.",
    points: [
      "2,500+ views, 700+ registrations, 115+ participants in 32 teams",
      "Role-based portals on Neon PostgreSQL with JWT cookies and bcrypt",
      "Scores stay hidden until approved; exports never leak passwords",
    ],
    stack: ['React', 'Vite', 'Node.js', 'PostgreSQL', 'PL/pgSQL', 'JWT'],
  },
  {
    no: 2, pos: 'RB', posName: 'Right back', at: [-30, 24],
    title: 'NAMASTE × ICD-11', repo: gh('SIH_PS_10'),
    commits: 40, event: 'Smart India Hackathon',
    tagline: "A FHIR R4 service linking traditional and modern medical codes.",
    about: "A terminology microservice that maps India's NAMASTE codes to WHO's ICD-11 Traditional Medicine Module 2, so electronic medical records can speak both languages at once through one FHIR API.",
    points: [
      "468 curated mappings stored in SQLite with FTS5 full-text search",
      "Terminology lookups in under 100 ms behind a FastAPI service",
      "FHIR R4-compliant resources served to a React front end app",
    ],
    stack: ['FastAPI', 'SQLite FTS5', 'FHIR R4', 'React', 'TypeScript'],
  },
  {
    no: 4, pos: 'CB', posName: 'Centre back', at: [-32, 9],
    title: 'OHMEN', repo: gh('ohmen'),
    commits: 62, event: 'D3COY · PS 03',
    tagline: "See the cascade before it happens, across critical systems.",
    about: "An AI-assisted cyber-risk digital twin for critical infrastructure that joins asset inventories, vulnerability intel, network activity and dependencies to predict which assets matter the most.",
    points: [
      "Consequence-based risk scoring instead of simple raw CVE counts",
      "Attack-path simulation across all operational dependencies",
      "Mitigation optimiser that ranks the fixes cutting the most risk",
    ],
    stack: ['Python', 'TypeScript', 'Graph analytics', 'Digital twin'],
  },
  {
    no: 5, pos: 'CB', posName: 'Centre back', at: [-32, -9],
    title: 'DataPilot', repo: gh('datapilot'),
    commits: 71, event: 'Long-running build',
    tagline: "An autonomous data scientist that explains every single step.",
    about: "Give it a messy dataset and an objective and it works through the full pipeline the way a human data scientist would, from profiling to analysis, showing its reasoning at each and every stage.",
    points: [
      "Profiling, data-quality analysis and approval-gated data cleaning",
      "Filesystem dataset versioning with full lineage validation",
      "Deterministic EDA and statistics layer, then problem framing",
    ],
    stack: ['Python', 'Pandas', 'Statistics', 'TypeScript', 'React'],
  },
  {
    no: 3, pos: 'LB', posName: 'Left back', at: [-30, -24],
    title: 'East Coast Freight Desk', repo: gh('east-coast-freight-desk'), live: 'https://east-coast-freight-desk.vercel.app',
    commits: 34, event: 'Smart India Hackathon 2026',
    tagline: "Freight forecasts and chartering calls for SAIL's coal imports.",
    about: "Decision support for dry-bulk chartering into Paradip, Vizag, Haldia and other East Coast ports, built for a market where freight swings hard and every port has its own different draft limits.",
    points: [
      "Four models compared walk-forward with Wilcoxon significance tests",
      "ARIMA + XGBoost ensemble, with each forecast explained by SHAP",
      "86.9% intent model and a PostgreSQL back end for the desk",
    ],
    stack: ['PyTorch', 'XGBoost', 'statsmodels', 'SHAP', 'PostgreSQL', 'FastAPI'],
  },
  {
    no: 6, pos: 'CDM', posName: 'Defensive midfield', at: [-14, 0],
    title: 'BrainMapAI', repo: gh('BrainMapAI'),
    commits: 58, event: 'Open source',
    tagline: "Turns PDFs and research papers into navigable knowledge graphs.",
    about: "An open-source platform that reads unstructured PDFs, research papers and text, then builds interactive, semantically validated knowledge graphs you can walk concept by concept, link by link.",
    points: [
      "spaCy parsing and KeyBERT keyphrase extraction for each document",
      "Entity-relation graphs you can explore and validate visually",
      "Python back end with an interactive TypeScript front end app",
    ],
    stack: ['Python', 'spaCy', 'KeyBERT', 'NLP', 'TypeScript'],
  },
  {
    no: 8, pos: 'CM', posName: 'Central midfield', at: [-4, 15],
    title: 'Learnova V2', repo: gh('LearnovaV2'),
    commits: 185, event: 'Long-running build · 185 commits',
    tagline: "Rebuilds lecture PDFs into illustrated, interactive slide decks.",
    about: "Turns lecture notes, PDFs and old slide decks into designed, interactive presentations, with visuals picked for each idea, step-by-step problem explainers, built-in quizzes and a study tutor.",
    points: [
      "Gemini + Groq with a FastAPI + React app and full PPTX export",
      "700+ automated tests keeping the generation pipeline dependable",
      "Visuals chosen per idea, step-by-step explainers and a tutor",
    ],
    stack: ['FastAPI', 'React', 'Gemini', 'Groq', 'Docker', 'python-pptx'],
  },
  {
    no: 10, pos: 'CAM', posName: 'Playmaker', at: [-2, -15],
    title: 'OpsDesk', repo: gh('OpsDesk'),
    commits: 472, event: 'Team Outliers · travel ops for TBO',
    tagline: "Every ticket is a flight: a travel-ops desk run like a tower.",
    about: "A travel-operations ticketing platform for TBO's B2B agencies, built as an air-traffic control tower, with linked cases, explainable routing and SLAs that count down to the guest's check-in.",
    points: [
      "Gradient-boosted Ghost Flights flag bookings likely to go wrong",
      "Monte Carlo breach forecasts and a routing what-if simulator",
      "FastAPI and Next.js 15 with a 3D case map and 12 e2e journeys",
    ],
    stack: ['FastAPI', 'Next.js', 'scikit-learn', 'React Three Fiber', 'SQLAlchemy'],
  },
  {
    no: 7, pos: 'RW', posName: 'Right wing', at: [22, 24],
    title: 'MERIDIAN', repo: gh('agentx'),
    commits: 116, event: 'PS-02 · Agentic trading bot',
    tagline: "Speak the market, trust every trade: an agentic paper desk.",
    about: "A voice-first, agentic paper-trading desk for India's NSE: one Conductor drives sixteen agents, five defence layers guard every order, and every trade is explained. Not one rupee is real.",
    points: [
      "Sixteen agents, from a NIFTY 500 scanner to a kill-switch Sentinel",
      "Every order needs a Risk PASS fingerprinted to that exact order",
      "Backtests against buy-and-hold and NIFTY 50; 117 pytest checks",
    ],
    stack: ['FastAPI', 'TypeScript', 'faster-whisper', 'Ollama', 'NumPy'],
  },
  {
    no: 11, pos: 'LW', posName: 'Left wing', at: [22, -24],
    title: 'VyaparAI', repo: gh('vyaparai'),
    commits: 582, event: 'Long-running build · 582 commits',
    tagline: "Decision support for India's small shops, in Hindi and Hinglish.",
    about: "Turns a small retailer's billing exports into trusted metrics, honest forecasts and plain next steps, in English, Hindi or Hinglish, typed or spoken, with a person approving every action it suggests.",
    points: [
      "Forecasts beat 'repeat last week' by 28% behind a backtest gate",
      "Hindi and Hinglish voice on local Whisper; no LLM writes answers",
      "664 tests, five shop personas and server-side workspace isolation",
    ],
    stack: ['FastAPI', 'Next.js', 'LightGBM', 'LangGraph', 'faster-whisper', 'PostgreSQL'],
  },
  {
    no: 9, pos: 'ST', posName: 'Striker', at: [31, 0],
    title: 'MIRAGE', repo: gh('isacaps2'), captain: true,
    commits: 201, event: 'D3COY 1.0 · DJS ISACA · PS 02',
    subtitle: 'Multimodal Impersonation & Request-Aware Guard Engine',
    numbers: [['201', 'commits'], ['1.87%', 'voice EER'], ['41/42', 'voice fakes caught'], ['15/15', 'image fakes caught']],
    deep: [
      ['Detect', 'Five "witnesses" (voice, face, provenance, words, identity) on published detectors: DF_Arena 500M, NII AntiDeepfake, Community Forensics, SwinV2, GenD (WACV 2026).'],
      ['Explain', 'Every claim cites numbered exhibits tied to waveform seconds, words, frames and OCR boxes. A model jury, a score waterfall and an AI Tribunal that argues both sides.'],
      ['Cure', 'A live response per scam type: hold the money, challenge questions, pre-filled cybercrime.gov.in / 1930 / bank / CERT-In drafts, an evidence-pack ZIP, warn who is next.'],
      ['Shield', 'Voice check, live call shield and a Chrome extension (right-click checks, tab-call shield, Gmail banners). English, Hindi and Hinglish.'],
    ],
    tagline: "Seeing is no longer believing. Is it really safe to act on this?",
    about: "Investigates a suspicious voice note, call, video meeting, screenshot, email or chat and answers the question that protects people: is it safe to act on this request, and what should I do now?",
    points: [
      "Five detector witnesses; voice detection at 1.87% EER In-the-Wild",
      "Red-team lab: 41/42 laundered voice and 15/15 image fakes caught",
      "Cites numbered evidence, then runs the cure: hold, verify, report",
    ],
    stack: ['PyTorch', 'FastAPI', 'TypeScript', 'Chrome extension', 'Docker'],
  },
];

// Substitutes: real work that did not make the starting XI.
export const bench = [
  { title: 'WorldCupAI 2026', repo: gh('WorldCupAI-2026'), tagline: "Predicts the full FIFA World Cup 2026 knockout bracket with ensembles and Monte Carlo.", stack: ['scikit-learn', 'TensorFlow', 'Streamlit'] },
  { title: 'Grip Guild', repo: 'https://gripguild-outliers.vercel.app', linkLabel: 'Live', tagline: "Tools-not-cash advocacy platform that turns two-wheeler mechanics into Eurogrip fans.", stack: ['FastAPI', 'Next.js', 'React Three Fiber'] },
  { title: 'Stratify', repo: 'https://dombivli-hackathon-s6vb.vercel.app', linkLabel: 'Live', tagline: "AI-powered algorithmic trading platform with a Pandas and NumPy strategy backtester.", stack: ['Python', 'React', 'SQL'] },
  { title: 'Medical AI · Chest X-ray', tagline: "YOLOv9 and DenseNet-121 diagnosis on 2,000+ chest X-rays, explained with Grad-CAM.", stack: ['PyTorch', 'YOLOv9', 'Grad-CAM'] },
  { title: 'Parallel', repo: gh('parallel'), tagline: "Attention digital twin that shows both futures of a notification before you tap.", stack: ['TypeScript', 'Python', 'Causal ML'] },
  { title: 'Smart Resort 360', repo: gh('guestexperience'), tagline: "Guest portal with a live 3D twin of a 130-suite resort and a trilingual concierge.", stack: ['Next.js', 'three.js', 'RAG'] },
  { title: 'DriftWard', repo: gh('driftward'), tagline: "Behavioural identity layer that contains hijacked AI agents with still-valid tokens.", stack: ['FastAPI', 'three.js', 'CUSUM'] },
  { title: 'CityPulse AI', repo: gh('citypulse-ai'), tagline: "Local-first civic evidence workbench: every number traces back to its source rows.", stack: ['FastAPI', 'SQLite', 'H3', 'React'] },
  { title: 'Learnova IPD', repo: gh('LearnovaIPD'), tagline: "The original engine behind Learnova, turning text-heavy decks into visual slides.", stack: ['Python', 'Groq', 'Gemini'] },
  { title: 'Football Analytics', repo: gh('Football-Analytics'), tagline: "Tactical football analytics platform, currently in research and architecture phase.", stack: ['Python', 'ML', 'CV'] },
  { title: 'HackNova L5614', repo: gh('HackNova-L5614'), tagline: "A logistics platform built against the clock at the HackNova L5614 hackathon event.", stack: ['JavaScript', 'Python', 'Docker'] },
];

export const skills = [
  { k: 'Machine learning', v: ['scikit-learn', 'XGBoost', 'statsmodels', 'SHAP', 'ARIMA / ETS', 'Walk-forward validation'] },
  { k: 'Deep learning', v: ['PyTorch', 'TensorFlow', 'Keras', 'GRU / RNN', 'CNN', 'YOLO', 'OpenCV'] },
  { k: 'GenAI & NLP', v: ['Gemini', 'Groq', 'RAG', 'Hugging Face', 'spaCy', 'KeyBERT', 'Embeddings'] },
  { k: 'Data', v: ['Pandas', 'NumPy', 'SciPy', 'Plotly', 'Monte Carlo', 'Hypothesis testing'] },
  { k: 'DBMS & SQL', v: ['PostgreSQL', 'PL/pgSQL', 'SQLite FTS5', 'SQLAlchemy', 'Redis'] },
  { k: 'Engineering', v: ['Python', 'FastAPI', 'React', 'TypeScript', 'Docker', 'Git'] },
];


// Themes drive the filters in the scouting desk. Every project has exactly one.
export const THEMES = ['Security', 'Finance & business', 'Health', 'Education', 'Operations', 'Data & AI', 'Sport'];
const themeOf = {
  'MIRAGE': 'Security', 'OHMEN': 'Security', 'DriftWard': 'Security',
  'MERIDIAN': 'Finance & business', 'VyaparAI': 'Finance & business', 'East Coast Freight Desk': 'Finance & business', 'Stratify': 'Finance & business', 'Grip Guild': 'Finance & business',
  'NAMASTE × ICD-11': 'Health', 'Medical AI · Chest X-ray': 'Health',
  'Learnova V2': 'Education', 'Learnova IPD': 'Education',
  'Elevate 1.0': 'Operations', 'OpsDesk': 'Operations', 'Smart Resort 360': 'Operations', 'HackNova L5614': 'Operations',
  'DataPilot': 'Data & AI', 'BrainMapAI': 'Data & AI', 'Parallel': 'Data & AI', 'CityPulse AI': 'Data & AI',
  'WorldCupAI 2026': 'Sport', 'Football Analytics': 'Sport',
};

// Extra words people search for that the cards do not spell out.
export const searchWords = {
  'MIRAGE': 'fraud scam phishing deepfake audio cybersecurity', 'OHMEN': 'cybersecurity infrastructure power grid', 'DriftWard': 'cybersecurity iam prompt injection',
  'NAMASTE × ICD-11': 'sih healthcare medical ayurveda', 'East Coast Freight Desk': 'sih shipping logistics forecasting', 'Medical AI · Chest X-ray': 'healthcare computer vision cnn',
  'VyaparAI': 'retail forecasting business intelligence', 'MERIDIAN': 'stock market trading llm', 'Stratify': 'stock market trading', 'Grip Guild': 'loyalty marketing hackathon',
  'Learnova V2': 'edtech powerpoint llm generative ai', 'Learnova IPD': 'edtech powerpoint llm generative ai', 'BrainMapAI': 'knowledge graph rag research', 'DataPilot': 'automl machine learning',
  'OpsDesk': 'helpdesk ticketing travel hackathon', 'Elevate 1.0': 'web app full stack', 'HackNova L5614': 'logistics delivery', 'Smart Resort 360': 'hotel chatbot llm', 'Parallel': 'notifications focus machine learning hackathon',
  'WorldCupAI 2026': 'football fifa machine learning', 'Football Analytics': 'soccer computer vision', 'CityPulse AI': 'city government geospatial',
};

export const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Every project in one list, with the route that opens it.
export const allProjects = [
  ...squad.map((p) => ({ ...p, starter: true, href: `#/squad/${p.no}`, theme: themeOf[p.title], slug: slugOf(p.title) })),
  ...bench.map((p) => ({ ...p, starter: false, href: `#/bench/${slugOf(p.title)}`, theme: themeOf[p.title], slug: slugOf(p.title) })),
];

// Match tickets: each visitor type gets a short route through the stadium.
export const passes = [
  { id: 'recruiter', gate: 'A', name: 'Recruiter', line: 'The best work, the résumé, then a chat.', plan: [
    ['#/squad/9', 'Meet the captain, MIRAGE'], ['#/squad/11', 'VyaparAI, the biggest build'], ['#/honours', 'The trophy room'], ['#/resume', 'Read the résumé'], ['#/contact', 'Get in touch']] },
  { id: 'engineer', gate: 'B', name: 'Engineer', line: 'Architecture, tests and the stack.', plan: [
    ['#/squad/10', 'OpsDesk: explainable engines'], ['#/squad/11', 'VyaparAI: 664 tests'], ['#/squad/5', 'DataPilot: typed contracts'], ['#/squad/8', 'Learnova V2: 700+ tests'], ['#/skills', 'The full toolkit']] },
  { id: 'judge', gate: 'C', name: 'Judge', line: 'Hackathon builds and what they proved.', plan: [
    ['#/squad/9', 'MIRAGE, winner at D3COY'], ['#/squad/4', 'OHMEN, built for D3COY'], ['#/squad/2', 'NAMASTE, built for SIH'], ['#/squad/10', 'OpsDesk, built for TBO'], ['#/honours', 'The trophy room']] },
  { id: 'fan', gate: 'D', name: 'Football fan', line: 'Walk in, look around, take a penalty.', plan: [
    ['#/stadium', 'Step inside the arena'], ['#/squad', 'See the 4-3-3'], ['#/bench/worldcupai-2026', 'Who wins the World Cup?'], ['#/kickabout', 'Play as the captain'], ['#/penalty', 'Beat the keeper']] },
];

// Club news, newest first. The desk shows a dot until a visitor has read the latest item.
export const news = [
  { date: '2026-12-31', title: 'Watch a project play', text: 'Every starter now has The Move: four passes, a goal, and the project explained on the way. Save it as a video.', href: '#/move/9' },
  { date: '2026-12-31', title: 'A new view of the ground', text: 'The stadium and its campus rebuilt from photos, with blue hour, six outside views and new players.', href: '#/' },
  { date: '2026-12-30', title: 'A perfect semester', text: 'SGPA 10 out of 10 in semester 5, which takes the CGPA to 9.75.', href: '#/about' },
  { date: '2026-12-16', title: 'Boots on: play a kickabout', text: 'Take over the captain for sixty seconds, or watch the match from the TV gantry, the goal line or a drone.', href: '#/kickabout' },
  { date: '2026-12-16', title: 'The trophy room opens', text: "Eight podiums, with photos, including two in one weekend at IIT Bombay's E-Summit '26.", href: '#/honours' },
  { date: '2026-12-16', title: 'The scouting desk is open', text: 'Search all 22 projects, keep a shortlist, compare two starters, or sit back and watch the highlights.', href: '#/squad' },
  { date: '2026-11-25', title: 'VyaparAI signs at left wing', text: 'Decision support for small shops: 582 commits, 664 tests and a shirt in the Starting XI.', href: '#/squad/11' },
  { date: '2026-11-25', title: 'Grip Guild joins the bench', text: "Team Outliers' build for the Eurogrip TORQ Challenge 4.0, with a live site.", href: '#/bench/grip-guild' },
  { date: '2026-11-17', title: 'Every project now has a document', text: 'Approach, architecture, results and limits, to read online or download as a PDF.', href: '#/squad' },
  { date: '2026-11-17', title: 'OpsDesk and MERIDIAN make the XI', text: 'A travel-ops control tower at number 10 and a paper-trading desk on the right wing.', href: '#/squad/10' },
];
