export const FEATURES_CATALOG = [
  {
    slug: 'study-plan',
    name: 'Study Plan',
    tone: 'lavender',
    heroTone: '#e8d7f4',
    icon: 'calendar',
    toolRoute: '/app/sets',
    ctaLabel: 'Open Study Sets',
    screenshot: '/assets/ontrack/screenshots/study-plan.png',
    landingTitle: 'Know exactly what comes next',
    landingCopy:
      'Turn your uploaded course materials, syllabus exam dates, and flashcards into an ordered topic plan with Covered and Mastered tracking.',
    eyebrow: 'ONTRACK STUDY PLAN',
    heroTitle: 'Know ',
    heroEm: 'exactly',
    heroTail: ' what to study next.',
    subtitle:
      'Inside every OnTrack study set, topics are arranged into ordered units with Covered & Mastered tracking, Quick Actions, and a slide-out Study Plan drawer.',
    steps: [
      {
        kicker: '01 / CREATE OR UPLOAD',
        title: 'Build a set from files, notes, YouTube, or recorded audio.',
        copy: 'Click + New Study Set, type any custom Class / Course name you want, and upload PDF/DOCX/PPTX slides, paste notes, or paste a YouTube lecture URL.',
        tip: 'Custom course names automatically group your sets in My Study Sets.'
      },
      {
        kicker: '02 / FOLLOW UNITS',
        title: 'Work through topics in the Study Plan drawer.',
        copy: 'Click Study Plan in the set header to switch modes (Recommended, Material, Exam, Syllabus, Custom) and filter by To study, Covered, or Mastered.',
        tip: 'Skip ahead anytime using Recommended from your Study Plan on Overview.'
      },
      {
        kicker: '03 / TRACK PROGRESS',
        title: 'Watch Covered and Mastered bars fill automatically.',
        copy: 'As you rate flashcards and finish quizzes, OnTrack updates your Covered count, Mastered count, and 7-day study progress graph on Home.',
        tip: 'Pair your set with Calendar Planner to reserve weekly review blocks before finals.'
      }
    ],
    benefits: [
      {
        icon: 'layers',
        title: '5 Study Plan modes',
        body: 'Filter your unit outline by Recommended, Material, Exam, Syllabus, or Custom.'
      },
      {
        icon: 'calendar',
        title: 'Connected to Calendar',
        body: 'Jump straight from scheduled study blocks into your active unit topics.'
      },
      {
        icon: 'check',
        title: 'Live mastery tracking',
        body: 'Tracks Covered vs. Mastered flashcards automatically inside the header.'
      }
    ]
  },
  {
    slug: 'calendar',
    name: 'Calendar',
    tone: 'lavender',
    heroTone: '#e4d2ed',
    icon: 'calendar',
    toolRoute: '/app/tools/calendar',
    ctaLabel: 'Open Calendar Planner',
    screenshot: '/assets/ontrack/screenshots/calendar.png',
    landingTitle: 'Turn your syllabus into a study calendar',
    landingCopy:
      'Upload any course syllabus to extract exam dates, adapt weekly study sessions to your availability, and sync directly with Google Calendar.',
    eyebrow: 'ONTRACK CALENDAR & PLAN',
    heroTitle: 'Turn your syllabus into a plan ',
    heroEm: 'you can study.',
    heroTail: '',
    subtitle:
      'Upload your syllabus to extract exam dates, adapt weekly study blocks around your availability, and sync directly with Google Calendar.',
    steps: [
      {
        kicker: '01 / SYLLABUS',
        title: 'Upload once. Detect every exam date.',
        copy: 'Click Upload syllabus in the Calendar left rail. OnTrack extracts exam and quiz dates for you to review and select before saving to your planner.',
        icon: 'fileText',
        tip: 'Exports cleanly to Google Calendar or .ics.'
      },
      {
        kicker: '02 / TASKS & AVAILABILITY',
        title: 'Set your weekly study hours and tasks.',
        copy: 'Add assignments or exams with priority and estimated minutes, configure your available study windows, and click Adapt study plan to auto-schedule.',
        icon: 'layers',
        tip: 'Balances workload across days so no exam sneaks up.'
      },
      {
        kicker: '03 / GOOGLE CALENDAR',
        title: 'Connect two-way Google Calendar sync.',
        copy: 'Click Connect Google Calendar or Export calendar (.ics) so your OnTrack exam milestones and study blocks stay synced everywhere.',
        icon: 'clock',
        tip: 'Turn on browser reminders for upcoming exams.'
      },
      {
        kicker: '04 / STUDY SESSION',
        title: 'Switch Day, Week, or Month and start.',
        copy: 'Browse Day, Week, or Month views, toggle browser exam reminders, and jump straight into any linked study set.',
        icon: 'arrowUpRight',
        tip: 'See upcoming exams right on the app TopBar.'
      }
    ],
    benefits: [
      {
        icon: 'calendar',
        title: 'Syllabus Exam Extractor',
        body: 'Detects upcoming exams and lets you verify dates before importing.'
      },
      {
        icon: 'refresh',
        title: 'Adaptive Weekly Schedule',
        body: 'Distributes study blocks around your availability and task difficulty.'
      },
      {
        icon: 'globe',
        title: 'Google Calendar & .ics Sync',
        body: 'Keep your schedule synchronized automatically with Google Calendar.'
      }
    ]
  },
  {
    slug: 'notes',
    name: 'Notes AI',
    tone: 'peach',
    heroTone: '#f9d8be',
    icon: 'fileText',
    toolRoute: '/app/tools/notes',
    ctaLabel: 'Open Notes AI',
    screenshot: '/assets/ontrack/screenshots/notes.png',
    landingTitle: 'Word-style notes with highlights & PDF export',
    landingCopy:
      'Edit your AI study guide directly like a Word document, highlight important text directly in color, pin sticky notes, and download a formatted colored PDF.',
    eyebrow: 'ONTRACK NOTES AI',
    heroTitle: 'Word-style notes with ',
    heroEm: 'highlights, sticky notes & PDF.',
    heroTail: '',
    subtitle:
      'Edit your AI study guide directly like a Word document with H1–H3 styles, bold/italic/underline, direct inline text highlighting, sticky notes, and colored PDF download.',
    steps: [
      {
        kicker: '01 / EDIT LIKE WORD',
        title: 'Click right inside the guide using the Word formatting ribbon.',
        copy: 'Switch between H1, H2, H3, Paragraph, Bold, Italic, Underline, bullet/numbered lists, and custom ink colors—changes auto-save smoothly.',
        tip: 'Need a brand-new topic block? Click + Add Section to insert a formatted heading & paragraph.'
      },
      {
        kicker: '02 / HIGHLIGHT & STICKY',
        title: 'Highlight text directly in color & pin Sticky Notes beside it.',
        copy: 'Select any phrase in your notes and click Yellow, Lavender, Mint, or Rose to color the text directly inline. Pin pastel Sticky Notes in the side rail for exam formulas.',
        tip: 'Click Clear anytime while selecting highlighted text to remove formatting.'
      },
      {
        kicker: '03 / COLORED PDF EXPORT',
        title: 'Click Download PDF for a formatted, colored study guide.',
        copy: 'Exports a clean multi-page A4 PDF preserving your section accent bars, colored text & inline highlights, plus your Sticky Notes appendix.',
        tip: 'Also includes one-click Copy Text to paste clean notes elsewhere.'
      }
    ],
    benefits: [
      {
        icon: 'edit',
        title: 'Word-style WYSIWYG',
        body: 'Rich formatting ribbon directly over the live editable document canvas.'
      },
      {
        icon: 'highlighter',
        title: 'Direct text highlighting',
        body: 'Colors your exact selected words inline in Yellow, Lavender, Mint, or Rose.'
      },
      {
        icon: 'download',
        title: 'Colored PDF + Sticky Notes',
        body: 'Downloads your formatted notes, inline highlights, and pinned sticky notes as a PDF.'
      }
    ]
  },
  {
    slug: 'record-lecture',
    name: 'Live Lecture',
    tone: 'green',
    heroTone: '#d5f3be',
    icon: 'microphone',
    toolRoute: '/app',
    ctaLabel: 'Create from Audio or YouTube',
    screenshot: '/assets/ontrack/screenshots/record-lecture.png',
    landingTitle: 'Capture audio & YouTube lectures fast',
    landingCopy:
      'Record in-person audio with live speech-to-text transcription or paste any YouTube lecture URL to auto-generate notes, cards, and quizzes.',
    eyebrow: 'ONTRACK LECTURE CAPTURE',
    heroTitle: 'Record audio or YouTube. ',
    heroEm: 'Instant study set.',
    heroTail: '',
    subtitle:
      'Open Create Study Set → Record Audio for live in-browser microphone recording + speech-to-text transcription, or switch to YouTube URL to extract captions & chapters.',
    steps: [
      {
        kicker: '01 / RECORD AUDIO OR YOUTUBE',
        title: 'Choose Record Audio or YouTube URL in Create Study Set.',
        copy: 'For live classes, hit Start Recording—your voice is recorded and transcribed live into the transcript box. For online videos, paste any YouTube URL.',
        tip: 'Edit or add clarifying keywords directly in the live speech transcript box before submitting.'
      },
      {
        kicker: '02 / EXTRACT & STRUCTURE',
        title: 'OnTrack pulls captions or transcribes your recording.',
        copy: 'YouTube captions and OpenRouter audio transcription feed straight into OnTrack’s study set generator.',
        tip: 'Leave the Study Set Title blank for YouTube links to auto-fill from the video’s real title.'
      },
      {
        kicker: '03 / STUDY EVERYTHING',
        title: 'Get Notes AI, Flashcards, QuizFetch, and Audio Recap at once.',
        copy: 'Your new study set opens immediately in your personalizable course folder ready to highlight, quiz, and export to PDF.',
        tip: 'Type any custom Class / Course name in the modal—never restricted to presets.'
      }
    ],
    benefits: [
      {
        icon: 'microphone',
        title: 'Live speech-to-text',
        body: 'Watch spoken words appear in real time while recording classroom lectures.'
      },
      {
        icon: 'videoFrame',
        title: 'Real YouTube extraction',
        body: 'Pulls actual captions, title, and chapters from YouTube lecture links.'
      },
      {
        icon: 'cards',
        title: 'All-in-one output',
        body: 'Builds formatted Notes, Flashcards, Quiz, and Practice Test automatically.'
      }
    ]
  },
  {
    slug: 'sparky',
    name: 'Sparky AI',
    tone: 'yellow',
    heroTone: '#fbf2b8',
    icon: 'sparkles',
    toolRoute: '/app/tutor',
    ctaLabel: 'Chat with Sparky',
    screenshot: '/assets/ontrack/screenshots/sparky.png',
    landingTitle: 'A study partner who knows your material',
    landingCopy:
      'Ask Sparky about your PDFs, lecture notes, YouTube transcripts, or upcoming calendar deadlines and get clear, source-grounded answers.',
    eyebrow: 'ONTRACK SPARKY AI',
    heroTitle: 'A study partner that ',
    heroEm: 'knows your material.',
    heroTail: '',
    subtitle:
      'Open the docked Sparky chat panel anywhere on Home, Calendar, Explainer Video, or inside any Study Set to ask questions grounded in your uploaded material.',
    steps: [
      {
        kicker: '01 / OPEN CHAT',
        title: 'Click Chat on the right rail or start from Home.',
        copy: 'Type any concept question into the Home prompt box or open the persistent Chat drawer inside any Study Set.',
        tip: 'Sparky reads your study set notes, flashcards, selected materials, and upcoming deadlines.'
      },
      {
        kicker: '02 / DIRECT OR GUIDED',
        title: 'Toggle between Direct Q&A and Guided mode.',
        copy: 'Use Direct mode for crisp immediate explanations, or switch to Guided mode when you want Sparky to walk you through step by step.',
        tip: 'Built-in prompt chips let you ask for examples, flashcards, or study tips in one tap.'
      },
      {
        kicker: '03 / PERSISTENT HISTORY',
        title: 'Keep every conversation tied to your study set.',
        copy: 'Questions and explanations save to that study set so you can revisit tricky derivations later without starting over.',
        tip: 'Works seamlessly even with your calendar deadlines when asking what to study next.'
      }
    ],
    benefits: [
      {
        icon: 'sparkles',
        title: 'Grounded in your files',
        body: 'Reads your study set notes, flashcards, and uploaded documents before replying.'
      },
      {
        icon: 'chat',
        title: 'Always docked nearby',
        body: 'Open or collapse Sparky on any workspace screen without losing your place.'
      },
      {
        icon: 'clock',
        title: 'Deadline-aware',
        body: 'Ask "what should I study next?" and Sparky checks your pending Calendar tasks.'
      }
    ]
  },
  {
    slug: 'tutor',
    name: 'Tutor Me',
    tone: 'blue',
    heroTone: '#cfeff2',
    icon: 'chat',
    toolRoute: '/app/tutor',
    ctaLabel: 'Start Guided Session',
    screenshot: '/assets/ontrack/screenshots/tutor.png',
    landingTitle: 'Guided coaching step by step',
    landingCopy:
      'Start a 4-step Guided Session tailored to your study set—get hints first, revise the plan anytime, and test understanding actively.',
    eyebrow: 'ONTRACK GUIDED SESSION',
    heroTitle: 'Step-by-step coaching when ',
    heroEm: 'concepts click.',
    heroTail: '',
    subtitle:
      'Click Start a Guided Session in Sparky chat to generate a 4-step study plan tailored to your study set—edit the steps, accept, and practice interactively.',
    steps: [
      {
        kicker: '01 / PROPOSE PLAN',
        title: 'Click Start a Guided Session inside Sparky Chat.',
        copy: 'OnTrack builds a 4-step structured session from your notes and cards, combining Read, Flashcards, Quiz, Practice Test, or Chat milestones.',
        tip: 'Want more practice questions? Click Make some edits… to customize the proposed plan.'
      },
      {
        kicker: '02 / ACCEPT & LEARN',
        title: 'Accept Plan to begin interactive tutoring.',
        copy: 'Sparky introduces the first goal, guides you with hints rather than spoiling answers, and checks understanding one small step at a time.',
        tip: 'Great when tackling a hard chapter you haven’t reviewed yet.'
      },
      {
        kicker: '03 / ADAPT AS YOU GO',
        title: 'Ask to skip ahead or revisit any concept.',
        copy: 'Say "explain that differently" or "quiz me now" and the session adapts immediately.',
        tip: 'Included with OnTrack Premium, Max, and Admin accounts.'
      }
    ],
    benefits: [
      {
        icon: 'target',
        title: 'Editable 4-step plan',
        body: 'Review and revise your tutoring roadmap before accepting it.'
      },
      {
        icon: 'help',
        title: 'Scaffolded hints',
        body: 'Guides you to discover the answer instead of passive cramming.'
      },
      {
        icon: 'check',
        title: 'Tied to your tools',
        body: 'Steps connect directly to your study set’s notes, flashcards, and quizzes.'
      }
    ]
  },
  {
    slug: 'audio',
    name: 'Audio Recap',
    tone: 'yellow',
    heroTone: '#faeab5',
    icon: 'waveform',
    toolRoute: '/app/tools/audio',
    ctaLabel: 'Open Audio Recap',
    screenshot: '/assets/ontrack/screenshots/audio.png',
    landingTitle: 'Listen to your study guide on the go',
    landingCopy:
      'Play a clean spoken recap of your course notes with animated waveform visuals, variable speed controls (0.8x–1.5x), and full transcript.',
    eyebrow: 'ONTRACK AUDIO RECAP',
    heroTitle: 'Listen to your study guide ',
    heroEm: 'on the move.',
    heroTail: '',
    subtitle:
      'Open Audio Recap in any Study Set to play a spoken summary lecture with an animated waveform visualizer, playback speed controls, and a full transcript.',
    steps: [
      {
        kicker: '01 / PLAY SUMMARY',
        title: 'Press Play Recap on any study set.',
        copy: 'OnTrack narrates your set’s concise spoken summary using natural browser speech synthesis with zero third-party audio upload required.',
        tip: 'Great when resting your eyes after long reading sessions.'
      },
      {
        kicker: '02 / ADJUST SPEED',
        title: 'Listen at 1x or choose 0.8x, 1.25x, or 1.5x speeds.',
        copy: 'Slow down dense concepts or speed through familiar material at your own pace.',
        tip: 'Custom speeds (0.8x, 1.25x, 1.5x) unlock with OnTrack Premium, Max, or Admin.'
      },
      {
        kicker: '03 / READ ALONG',
        title: 'Follow the full transcript right below the player.',
        copy: 'Pause anytime to read the audio script text or switch straight into Flashcards or QuizFetch.',
        tip: 'Combining listening + reading locks key definitions in faster.'
      }
    ],
    benefits: [
      {
        icon: 'waveform',
        title: 'Animated audio player',
        body: 'Clean lecture player with Play/Pause controls and live visualizer.'
      },
      {
        icon: 'fileText',
        title: 'Synced script view',
        body: 'Full spoken recap script always readable right beneath the player.'
      },
      { icon: 'clock', title: 'Flexible speed', body: 'Switch between 0.8x, 1x, 1.25x, and 1.5x playback rates.' }
    ]
  },
  {
    slug: 'explainer-video',
    name: 'Explainer Video',
    tone: 'lavender',
    heroTone: '#f1d6fb',
    icon: 'videoFrame',
    toolRoute: '/app/tools/explainer-video',
    ctaLabel: 'Open Video Studio',
    screenshot: '/assets/ontrack/screenshots/explainer-video.png',
    landingTitle: 'Turn any topic into a visual lesson',
    landingCopy:
      'Build 4-scene explainer lessons from your materials, study sets, or any topic with custom visual themes, styles, MP4 rendering, or narrated slides.',
    eyebrow: 'ONTRACK EXPLAINER VIDEO',
    heroTitle: 'Watch tough topics explained ',
    heroEm: 'step by step.',
    heroTail: '',
    subtitle:
      'Use our 4-step Explainer Video Studio to turn Materials, Study Sets, Starred Highlights, or any Topic into themed 4-scene lessons with MP4 rendering or narrated slides.',
    steps: [
      {
        kicker: '01 / PICK SOURCE',
        title: 'Choose Materials, Topic, Study Set, or Starred Highlights.',
        copy: 'Select saved materials from your library, pull directly from a study set, or type any topic you want explained clearly.',
        tip: 'Step 2 lets you upload a fresh PDF/PPTX/DOCX right inside the wizard if needed.'
      },
      {
        kicker: '02 / CUSTOMIZE STYLE',
        title: 'Pick Classic, Animated, or Conversation + Theme & Language.',
        copy: 'Choose presentation style (Teacher, Quick Guide, Storyteller, Deep Dive), length (5s–15s), Clean/Dark/Blackboard/Custom colors, and language.',
        tip: 'Includes Classic (Premium+) and Animated / Conversation (Max) tiers.'
      },
      {
        kicker: '03 / WATCH & ASK SPARKY',
        title: 'Play MP4 or interactive voice-narrated storyboard scenes.',
        copy: 'Watch the generated lesson with scene-by-scene narration, download the transcript, or ask follow-up questions in the docked video chat.',
        tip: 'Falls back smoothly to interactive narrated scenes whenever MP4 credits aren’t active.'
      }
    ],
    benefits: [
      {
        icon: 'videoFrame',
        title: '4-scene lesson builder',
        body: 'Generates opening, mechanism explanation, worked example, and recap.'
      },
      {
        icon: 'palette',
        title: 'Custom theme & colors',
        body: 'Match Blackboard, Dark Pro, Clean, Warm, or custom hex palettes.'
      },
      {
        icon: 'chat',
        title: 'Interactive storyboard + MP4',
        body: 'Always delivers a watchable, narrated lesson plus downloadable outline.'
      }
    ]
  },
  {
    slug: 'flashcards',
    name: 'Flashcards',
    tone: 'green',
    heroTone: '#d7f3cd',
    icon: 'cards',
    toolRoute: '/app/tools/flashcards',
    ctaLabel: 'Study Flashcards',
    screenshot: '/assets/ontrack/screenshots/flashcards.png',
    landingTitle: '3D spaced repetition that sticks',
    landingCopy:
      'Review prompt-and-answer decks on an interactive 3D card stage with audio read-aloud, starred highlights, and Leitner recall tracking.',
    eyebrow: 'ONTRACK FLASHCARDS',
    heroTitle: '3D spaced repetition that ',
    heroEm: 'actually sticks.',
    heroTail: '',
    subtitle:
      'Flip clean 3D flashcards with keyboard shortcuts, audio read-aloud, Leitner recall ratings (Again / Hard / Good / Easy), and starred card filtering.',
    steps: [
      {
        kicker: '01 / FLIP & LISTEN',
        title: 'Review prompts on the 3D card stage with voice playback.',
        copy: 'Click or press Space to flip cards, use Shuffle to mix the order, or tap the speaker button to hear terms read aloud.',
        tip: 'Star tough cards to build focused Quizzes or Explainer Videos from highlights later.'
      },
      {
        kicker: '02 / LEITNER RATING',
        title: 'Rate each card Again, Hard, Good, or Easy.',
        copy: 'Your ratings update Covered and Mastered progress in MongoDB and prioritize cards you still need to drill.',
        tip: 'Mastered cards are highlighted green in the full card list table below.'
      },
      {
        kicker: '03 / MANAGE DECK',
        title: 'Browse all prompts & answers in the table below.',
        copy: 'Jump straight to any card in the deck or inspect mastered status across your full set.',
        tip: 'Works seamlessly with Practice Tests and Arcade Games.'
      }
    ],
    benefits: [
      {
        icon: 'cards',
        title: '3D interactive stage',
        body: 'Smooth front-and-back card flips with progress indicator bar.'
      },
      {
        icon: 'sparkles',
        title: 'Starred highlights',
        body: 'Flag key concepts to quiz yourself specifically on hard topics.'
      },
      { icon: 'chart', title: 'Leitner mastery', body: 'Tracks Covered and Mastered cards across every study session.' }
    ]
  },
  {
    slug: 'quiz',
    name: 'QuizFetch',
    tone: 'blue',
    heroTone: '#cff0f3',
    icon: 'quizCircle',
    toolRoute: '/app/tools/quiz',
    ctaLabel: 'Open QuizFetch',
    screenshot: '/assets/ontrack/screenshots/quiz.png',
    landingTitle: 'Custom quizzes built from your notes',
    landingCopy:
      'Choose exact counts of Multiple Choice, True/False, and Short Answer questions from your study material or starred cards with instant explanations.',
    eyebrow: 'ONTRACK QUIZFETCH',
    heroTitle: 'Build custom quizzes ',
    heroEm: 'from your own notes.',
    heroTail: '',
    subtitle:
      'Launch the 4-step Quiz Builder inside QuizFetch to choose source materials or starred highlights, pick Multiple Choice, True/False, or Short Answer counts, and review explanations.',
    steps: [
      {
        kicker: '01 / PICK SOURCE',
        title: 'Quiz from Materials, Flashcards, or Starred Highlights.',
        copy: 'Click + Create Quiz and select whether to pull questions from full course notes, selected flashcards, or only starred highlights.',
        tip: 'Great for targeting only the cards you struggled with.'
      },
      {
        kicker: '02 / CHOOSE QUESTION MIX',
        title: 'Pick exact Multiple Choice, True/False, and Short Answer counts.',
        copy: 'Generate up to 10 Multiple Choice questions free, or unlock large multi-format quizzes up to 100 questions with Premium.',
        tip: 'Includes rich reference explanations sourced from your notes.'
      },
      {
        kicker: '03 / SCORE & REVIEW',
        title: 'Submit answers one by one with instant explanations.',
        copy: 'See immediately whether your answer is right, read why, and save your highest percentage score to your set stats.',
        tip: 'Retake or build a fresh quiz variation anytime.'
      }
    ],
    benefits: [
      {
        icon: 'checklist',
        title: '4-step Quiz Builder',
        body: 'Customize source, selected cards, question types, counts, and quiz title.'
      },
      {
        icon: 'bookOpen',
        title: 'Grounded explanations',
        body: 'Every submitted question reveals a clear explanation from your notes.'
      },
      { icon: 'target', title: 'Highlight drills', body: 'Generate rapid quizzes exclusively from starred cards.' }
    ]
  },
  {
    slug: 'tests',
    name: 'Practice Tests',
    tone: 'neutral',
    heroTone: '#e6e4ee',
    icon: 'checklist',
    toolRoute: '/app/tools/tests',
    ctaLabel: 'Take Practice Test',
    screenshot: '/assets/ontrack/screenshots/tests.png',
    landingTitle: 'Simulate exam day before it counts',
    landingCopy:
      'Complete timed practice exams drawn from your study sets with live countdown, instant grading, and question-by-question answer review.',
    eyebrow: 'ONTRACK PRACTICE TESTS',
    heroTitle: 'Simulate exam day ',
    heroEm: 'before it counts.',
    heroTail: '',
    subtitle:
      'Work through full-set exams under a live countdown timer, submit once for instant grading, and review missed answers with explanations.',
    steps: [
      {
        kicker: '01 / TIMED MODE',
        title: 'Answer every question under a real exam countdown.',
        copy: 'The Practice Test tab presents all questions on a scrollable exam sheet with an active timer banner at the top.',
        tip: 'Simulates exam pacing better than single-question flashcards.'
      },
      {
        kicker: '02 / GRADE REPORT',
        title: 'Submit once for a complete score & question breakdown.',
        copy: 'Review your exact percentage score, see correct vs. missed answers side by side, and inspect explanations.',
        tip: 'Saved test scores automatically update on your Study Set Overview.'
      },
      {
        kicker: '03 / RETRY FAST',
        title: 'Reset and retake whenever you’re ready for another run.',
        copy: 'Use Sparky or Flashcards to patch any weak question, then retest under timed pressure.',
        tip: 'Schedule your final practice test block 2 days before the exam in Calendar.'
      }
    ],
    benefits: [
      {
        icon: 'clock',
        title: '15-minute live timer',
        body: 'Automatically tracks exam time left and grades cleanly on submit.'
      },
      {
        icon: 'checklist',
        title: 'Full question sheet',
        body: 'Navigate freely across every question just like a paper exam.'
      },
      {
        icon: 'chart',
        title: 'Saved high scores',
        body: 'Records your latest test readiness right inside your set stats.'
      }
    ]
  },
  {
    slug: 'arcade',
    name: 'Arcade Games',
    tone: 'neutral',
    heroTone: '#d4f3c2',
    icon: 'gamepad',
    toolRoute: '/app/tools/arcade',
    ctaLabel: 'Play Arcade review',
    screenshot: '/assets/ontrack/screenshots/arcade.png',
    landingTitle: 'Make active recall feel like play',
    landingCopy:
      'Turn the flashcards in any study set into fast timed memory-match rounds and beat your best score before exam day.',
    eyebrow: 'ONTRACK ARCADE',
    heroTitle: 'Make active recall feel ',
    heroEm: 'like play.',
    heroTail: '',
    subtitle:
      'Open the Arcade Games tab inside any Study Set to turn your flashcards into fast matching rounds that train recall speed before exam day.',
    steps: [
      {
        kicker: '01 / PICK ANY SET',
        title: 'Your study set flashcards become a matching board.',
        copy: 'Open Arcade Games inside any study set—prompts and answers are shuffled onto clean interactive tiles automatically.',
        tip: 'No separate flashcard deck setup required.'
      },
      {
        kicker: '02 / MATCH PAIRS',
        title: 'Select matching prompt and answer cards to clear pairs.',
        copy: 'Pair concepts accurately against your live timer while watching remaining pairs count down.',
        tip: 'Ideal for definitions, biochemical pathways, dates, and language vocabulary.'
      },
      {
        kicker: '03 / BEAT YOUR RECORD',
        title: 'Save scores and replay missed pairs quickly.',
        copy: 'Track completed rounds and jump back into Flashcards or QuizFetch right afterward.',
        tip: 'Fast 2-minute rounds between classes keep material fresh.'
      }
    ],
    benefits: [
      {
        icon: 'gamepad',
        title: 'Instant pair board',
        body: 'Generates matching rounds straight from your active study set.'
      },
      {
        icon: 'clock',
        title: 'Speed timer',
        body: 'Measures completion time so you can test recall speed before timed exams.'
      },
      {
        icon: 'cards',
        title: 'Connected to your deck',
        body: 'Any new flashcard you add appears in Arcade automatically.'
      }
    ]
  }
];

export const FEATURES_MENU_GROUPS = [
  { title: 'Organize', slugs: ['study-plan', 'calendar', 'notes', 'record-lecture'] },
  { title: 'Learn', slugs: ['sparky', 'tutor', 'audio', 'explainer-video'] },
  { title: 'Practice & Test', slugs: ['flashcards', 'quiz', 'tests', 'arcade'] }
];

export const GUIDE_MENU_GROUPS = [
  {
    title: 'Popular Tools',
    links: [
      { label: 'Study Plan', to: '/features/study-plan', desc: 'Build a personalized study roadmap' },
      { label: 'Notes AI', to: '/features/notes', desc: 'Word-style editor, highlights & colored PDF' },
      { label: 'Calendar', to: '/features/calendar', desc: 'Syllabus exam extractor & Google Calendar sync' }
    ]
  },
  {
    title: 'Help & Privacy',
    links: [
      { label: 'FAQ', to: '/#about', desc: 'Common questions answered clearly' },
      { label: 'Privacy Policy', to: '/privacy', desc: 'How OnTrack protects your study data' },
      { label: 'Terms of Service', to: '/terms', desc: 'Workspace usage guidelines' },
      { label: 'Contact', to: 'mailto:hello@ontrack.study', desc: 'Reach the OnTrack team' }
    ]
  }
];

export function getFeatureBySlug(slug) {
  return FEATURES_CATALOG.find(item => item.slug === slug) || null;
}
