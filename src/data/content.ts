import type { SubjectKey, VideoLesson } from '../types';

export const ASSETS = {
  heroStudy: '/src/assets/images/hero_orbit_study_1798023675870.jpg',
  teacherMath: '/src/assets/images/teacher_math_1798023675267.jpg',
  teacherEnglish: '/src/assets/images/teacher_english_1798023675068.jpg',
  teacherPhysics: '/src/assets/images/teacher_physics_1798023674986.jpg',
  courseThumb: '/src/assets/images/course_video_thumb_1798023675429.jpg',
};

export const INITIAL_VIDEO_LESSONS: VideoLesson[] = [
  {
    id: 'vid-math-1',
    title: 'Quadratics, Vieta’s Formulas & Fast Factoring',
    subject: 'Mathematics',
    teacher: 'Rustam Karimov',
    duration: '18:40',
    chapters: ['00:00 Intuition & roots', '05:10 Vieta shortcut tricks', '11:45 Past exam walkthrough'],
    theorySummary: 'Master discriminant analysis and Vieta relations so you solve quadratic exam tasks in under 30 seconds without tedious root calculations.',
    thumbnail: ASSETS.courseThumb,
  },
  {
    id: 'vid-eng-1',
    title: 'IELTS & DTM Conditionals, Articles and Inversion',
    subject: 'English',
    teacher: 'Madina Akhmedova',
    duration: '22:15',
    chapters: ['00:00 Zero to Third Conditionals', '08:30 Vowel sound article rules', '15:00 Common traps'],
    theorySummary: 'High-yield grammar patterns appearing in almost every university entrance exam and IELTS Reading/Writing section.',
    thumbnail: ASSETS.heroStudy,
  },
  {
    id: 'vid-phy-1',
    title: 'Optics, Lenses & Kinematics Problem Framework',
    subject: 'Physics',
    teacher: 'Timur Rasulov',
    duration: '25:00',
    chapters: ['00:00 Drawing free-body sketches', '09:10 Lens formula & diopters', '17:30 Energy conservation shortcuts'],
    theorySummary: 'Turn wordy physics problems into clean 3-line equation setups using dimensional analysis and conservation checks.',
    thumbnail: ASSETS.courseThumb,
  },
  {
    id: 'vid-bio-1',
    title: 'DNA Replication, Chargaff’s Rule & Genetics Crosses',
    subject: 'Biology',
    teacher: 'Nargiza Turaeva',
    duration: '19:30',
    chapters: ['00:00 Base pairing logic', '07:15 Fast Punnett squares', '13:40 Mitosis vs Meiosis'],
    theorySummary: 'Visual comparison charts and percentage tricks that eliminate arithmetic slips on genetics problems.',
    thumbnail: ASSETS.heroStudy,
  },
];

export const TEACHERS = [
  {
    id: 't-math',
    name: 'Rustam Karimov',
    subject: 'Mathematics',
    experience: '9 years teaching · 1,400+ admitted students',
    bio: 'Former Olympiad coach focused on visual intuition, fast mental checking, and structured DTM/SAT algebra strategies.',
    avatar: ASSETS.teacherMath,
    rating: '4.9',
  },
  {
    id: 't-eng',
    name: 'Madina Akhmedova',
    subject: 'English',
    experience: '7 years teaching · IELTS 8.5 Band',
    bio: 'Specializes in clear grammar mental models, academic vocabulary, listening rhythms, and concise essay structuring.',
    avatar: ASSETS.teacherEnglish,
    rating: '4.9',
  },
  {
    id: 't-phy',
    name: 'Timur Rasulov',
    subject: 'Physics',
    experience: '11 years teaching · MSc Applied Physics',
    bio: 'Breaks complex mechanics, circuits, and optics into memorable visual laws so formulas never feel arbitrary.',
    avatar: ASSETS.teacherPhysics,
    rating: '5.0',
  },
];

export const LIVE_CLASSES = [
  {
    id: 'live-1',
    title: 'Logarithms & Exponential Equations Bootcamp',
    subject: 'Mathematics' as SubjectKey,
    teacher: 'Rustam Karimov',
    schedule: 'Today · 18:00 Tashkent',
    seatsLeft: 14,
  },
  {
    id: 'live-2',
    title: 'Live IELTS Listening & Pronunciation Clinic',
    subject: 'English' as SubjectKey,
    teacher: 'Madina Akhmedova',
    schedule: 'Tomorrow · 19:00 Tashkent',
    seatsLeft: 9,
  },
  {
    id: 'live-3',
    title: 'Solving 15 Hard Past Physics Circuit Tasks',
    subject: 'Physics' as SubjectKey,
    teacher: 'Timur Rasulov',
    schedule: 'Friday · 17:30 Tashkent',
    seatsLeft: 22,
  },
];

export const REVIEWS = [
  {
    id: 'rev-1',
    name: 'Jasur Bekmurodov',
    university: 'Admitted to Westminster International University (WIUT)',
    quote: 'The 3-stage breakdown finally made logarithms click. After two weeks of solving together and checking mistakes, my mock score jumped from 62% to 88%.',
    score: '176.4 / 189',
  },
  {
    id: 'rev-2',
    name: 'Dilnoza Saidova',
    university: 'Admitted to Tashkent Medical Academy',
    quote: 'Saving confusing biology terms directly into my Profile notes and listening to English audio guides on the bus saved me hours every week.',
    score: '179.2 / 189',
  },
  {
    id: 'rev-3',
    name: 'Sardor Alimov',
    university: 'Admitted to Turin Polytechnic University',
    quote: 'The Ultra Mentor workspace feels calm and genuinely thoughtful — it asks the right hint instead of just dumping the answer immediately.',
    score: '182.0 / 189',
  },
];

export const AUDIO_LESSONS = [
  {
    id: 'aud-1',
    title: 'Academic Transition Words (Band 7.5+)',
    level: 'Upper-Intermediate (B2)',
    duration: '01:45',
    transcript: 'Welcome to ORBit English Audio. Today we practice three high-impact academic transitions: Consequently, Nevertheless, and Mitigate. Use "Consequently" to express a direct result: The lab improved insulation; consequently, energy loss dropped by thirty percent. Use "Nevertheless" to introduce a contrast: The schedule was tight; nevertheless, the team delivered early.',
  },
  {
    id: 'aud-2',
    title: 'Mastering Second & Third Conditionals',
    level: 'Intermediate (B1–B2)',
    duration: '02:05',
    transcript: 'Listen closely to the rhythm of conditional sentences. For unreal present situations, say: If I had more time, I would review physics optics again. For past regrets, use the third conditional: If we had checked the units earlier, we would have solved the problem correctly.',
  },
  {
    id: 'aud-3',
    title: 'University Interview Opening Pitch',
    level: 'Advanced (C1)',
    duration: '01:30',
    transcript: 'In a university admission interview, lead with clarity and evidence. State what field excites you, share one concrete project you built or studied, and connect it to how the program fits your goal. Speak slowly, pause after key points, and keep each answer under ninety seconds.',
  },
];

export const FORMULAS = [
  { id: 'f-1', subject: 'Mathematics', title: 'Quadratic Formula', expr: 'x = (-b ± √(b² - 4ac)) / 2a', note: 'Roots exist in ℝ when D = b² - 4ac ≥ 0.' },
  { id: 'f-2', subject: 'Mathematics', title: 'Vieta’s Relations', expr: 'x₁ + x₂ = -b/a,  x₁x₂ = c/a', note: 'Fast sum/product check without factoring.' },
  { id: 'f-3', subject: 'Mathematics', title: 'Arithmetic Sum', expr: 'Sₙ = n(a₁ + aₙ) / 2', note: 'Sum of first n terms of an AP.' },
  { id: 'f-4', subject: 'Mathematics', title: 'Logarithm Change of Base', expr: 'logₐ(b) = ln(b) / ln(a)', note: 'Useful for calculator evaluation.' },
  { id: 'f-5', subject: 'Mathematics', title: 'Pythagorean Identity', expr: 'sin²θ + cos²θ = 1', note: 'Holds for every real angle θ.' },
  { id: 'f-6', subject: 'Mathematics', title: 'Derivative Power Rule', expr: 'd/dx (xⁿ) = n·xⁿ⁻¹', note: 'Core rule for polynomial differentiation.' },
  { id: 'f-7', subject: 'Physics', title: 'Kinematics Distance', expr: 's = v₀t + ½at²', note: 'Constant acceleration motion.' },
  { id: 'f-8', subject: 'Physics', title: 'Newton’s Second Law', expr: 'F = m · a', note: 'Net force in Newtons (kg·m/s²).' },
  { id: 'f-9', subject: 'Physics', title: 'Kinetic Energy', expr: 'Eₖ = ½mv²', note: 'Measured in Joules (J).' },
  { id: 'f-10', subject: 'Physics', title: 'Ohm’s Law', expr: 'V = I · R', note: 'Voltage = Current × Resistance.' },
  { id: 'f-11', subject: 'Physics', title: 'Lens Optical Power', expr: 'D = 1 / f', note: 'Focal length f must be in meters.' },
  { id: 'f-12', subject: 'Physics', title: 'Ideal Gas Law', expr: 'PV = nRT', note: 'Temperature T must be in Kelvin.' },
];

export const LITERARY_TERMS = [
  { id: 'lt-1', term: 'Metaphor', definition: 'Direct comparison between two unrelated things without using "like" or "as".', example: 'Time is a quiet thief.' },
  { id: 'lt-2', term: 'Simile', definition: 'Comparison using "like" or "as" to create vivid imagery.', example: 'Her mind worked as swiftly as lightning.' },
  { id: 'lt-3', term: 'Personification', definition: 'Giving human feelings, speech, or actions to non-human objects or nature.', example: 'The mountains watched over the valley.' },
  { id: 'lt-4', term: 'Hyperbole', definition: 'Intentional exaggeration used for emphasis or dramatic effect.', example: 'I reviewed a mountain of notes before sunrise.' },
  { id: 'lt-5', term: 'Alliteration', definition: 'Repetition of initial consonant sounds in consecutive or nearby words.', example: 'Silent silver stars sparkled softly.' },
  { id: 'lt-6', term: 'Dramatic Irony', definition: 'When the audience knows a key truth that characters remain unaware of.', example: 'Readers see the trap before the hero walks inside.' },
  { id: 'lt-7', term: 'Allegory', definition: 'A narrative where characters and events symbolize broader moral or political ideas.', example: 'A fable mirroring real social choices.' },
  { id: 'lt-8', term: 'Volta', definition: 'The rhetorical turning point in a sonnet introducing a fresh perspective or resolution.', example: 'Often signaled by "But" or "Yet" at line 9.' },
];

export const FLASHCARDS = [
  { id: 'fc-1', subject: 'English', front: 'Ubiquitous', back: 'Present, appearing, or found everywhere. Example: Smartphones have become ubiquitous.' },
  { id: 'fc-2', subject: 'English', front: 'Mitigate', back: 'To make less severe, serious, or painful. Example: Trees mitigate urban heat.' },
  { id: 'fc-3', subject: 'Mathematics', front: 'Discriminant D > 0', back: 'Quadratic equation has two distinct real roots.' },
  { id: 'fc-4', subject: 'Physics', front: 'Boyle’s Law', back: 'At constant temperature, P₁V₁ = P₂V₂ (pressure inversely proportional to volume).' },
  { id: 'fc-5', subject: 'Biology', front: 'Chargaff’s Rule', back: 'In double-stranded DNA, %A = %T and %C = %G.' },
  { id: 'fc-6', subject: 'History', front: '1420 — Samarkand', back: 'Mirzo Ulugbek established his world-renowned astronomical observatory.' },
  { id: 'fc-7', subject: 'Literature', front: 'Khamsa', back: 'Classical collection of five epic poems mastered by Alisher Navoi.' },
  { id: 'fc-8', subject: 'English', front: 'Pragmatic', back: 'Dealing with problems sensibly and realistically rather than theoretically.' },
];

export const BLOG_POSTS = [
  {
    id: 'blog-1',
    title: 'How to structure your final 60 days before university entrance exams',
    date: 'December 2026',
    readTime: '4 min read',
    excerpt: 'Replace passive re-reading with timed retrieval sets, a weekly mistake log, and focused 45-minute deep-work blocks.',
    body: 'Most students lose valuable points not from lack of effort, but from reviewing familiar chapters while avoiding weak topics. Start each week with one diagnostic mini-test, tag every wrong answer by sub-topic, and spend 60% of your study time on the bottom two skills using the 3-stage method: Theory, Guided Solution, and Timed Quiz.',
  },
  {
    id: 'blog-2',
    title: 'Uzbekistan & International Grants: Documents Checklist for 2027 Applicants',
    date: 'December 2026',
    readTime: '5 min read',
    excerpt: 'Prepare transcripts, IELTS/CEFR certificates, motivation letters, and mock results early to stay ahead of priority deadlines.',
    body: 'Top domestic and international universities evaluate consistency. Verify your passport validity, gather official academic transcripts early, lock your IELTS or national language test window at least 3 months before deadlines, and keep a clean digital folder of Olympiad or volunteer certificates.',
  },
  {
    id: 'blog-3',
    title: 'Why speaking aloud boosts English listening and retention scores',
    date: 'November 2026',
    readTime: '3 min read',
    excerpt: 'Shadowing short academic audio clips for 10 minutes daily builds natural rhythm, pronunciation, and automatic grammar recall.',
    body: 'Active shadowing — listening to a short English sentence and repeating it immediately — trains both ear and memory simultaneously. Open the Audio section inside ORBit Library and replay each transcript twice per day.',
  },
];

export const LEADERBOARD_SEED = [
  { name: 'Kamola Nazarova', city: 'Tashkent', xp: 2480, streak: 21 },
  { name: 'Bekzod Tursunov', city: 'Samarkand', xp: 2190, streak: 16 },
  { name: 'Amina Kadyrova', city: 'Almaty', xp: 1940, streak: 12 },
  { name: 'Daniyar Ermek', city: 'Bukhara', xp: 1710, streak: 9 },
  { name: 'Sofia Petrova', city: 'Moscow', xp: 1580, streak: 14 },
];
