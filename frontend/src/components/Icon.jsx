import React from 'react';

const shapes = {
  home: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9M9 20v-6h6v6" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.4" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  folder: (
    <>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
      <path d="M3 10h18" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.4" />
      <path d="M7 3v4m10-4v4M3 10h18m-13 4h3m3 0h3m-9 3h3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.8v2m0 14.4v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h7m5 0h4M4 17h3m5 0h8" />
      <circle cx="13" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.5 14.3A8.7 8.7 0 0 1 9.7 3.5 8.8 8.8 0 1 0 20.5 14.3Z" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8m-4-4v4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  arrowUpRight: <path d="M7 17 17 7M8 7h9v9" />,
  download: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5" />
      <path d="M4 17v3h16v-3" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V3m-5 5 5-5 5 5" />
      <path d="M4 15v5h16v-5" />
    </>
  ),
  book: (
    <>
      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22z" />
      <path d="M4 5v14a2.5 2.5 0 0 1 2.5-2.5H20M8 6h8m-8 3h8" />
    </>
  ),
  fileText: (
    <>
      <path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M14 3v5h5M8 12h8m-8 4h8" />
    </>
  ),
  bell: (
    <>
      <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 19V5m0 14h17" />
      <path d="m7 15 4-4 3 2 6-7" />
      <path d="M16 6h4v4" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 7v5h-5" />
      <path d="M19 12a7 7 0 0 0-12-4L5 10M4 17v-5h5" />
      <path d="M5 12a7 7 0 0 0 12 4l2-2" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4z" />
      <path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z" />
    </>
  ),
  cards: (
    <>
      <rect x="7" y="5" width="13" height="16" rx="2" />
      <path d="M4 17V5a2 2 0 0 1 2-2h11M10 9h7m-7 4h7" />
    </>
  ),
  chat: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.8A2.5 2.5 0 0 1 4 13.5z" />
      <path d="M8 8h8m-8 4h5" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8 6 4-6 4z" />
    </>
  ),
  gamepad: (
    <>
      <path d="M6 8h12a4 4 0 0 1 3.8 5l-1 3.5a2.5 2.5 0 0 1-4.2 1l-2-2h-5l-2 2a2.5 2.5 0 0 1-4.2-1L2.2 13A4 4 0 0 1 6 8Z" />
      <path d="M7 11v4m-2-2h4m8-1h.01m2 2h.01" />
    </>
  ),
  graduation: (
    <>
      <path d="m2 10 10-6 10 6-10 6z" />
      <path d="M6 12.5V17c3.5 3 8.5 3 12 0v-4.5M22 10v6" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  heart: <path d="M20.8 8.8c0 5.3-8.8 11-8.8 11s-8.8-5.7-8.8-11a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z" />,
  check: <path d="m5 12 4 4L19 6" />,
  shield: <path d="M12 3 4.5 6.2v5.4c0 5 3.2 8.7 7.5 10 4.3-1.3 7.5-5 7.5-10V6.2z" />,
  trash: (
    <>
      <path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
    </>
  ),
  edit: (
    <>
      <path d="m14 5 5 5M4 20l4.5-1 10.9-10.9a2.1 2.1 0 0 0-3-3L5.5 16z" />
    </>
  ),
  share: (
    <>
      <path d="M12 16V4m-5 5 5-5 5 5" />
      <path d="M5 14v6h14v-6" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.7 2.7 0 1 1 4.8 1.7c-1.2 1.1-2.3 1.6-2.3 3.3M12 17.5h.01" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  microphone: (
    <>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
    </>
  ),
  bookOpen: (
    <>
      <path d="M12 7v14M3 5.5A2.5 2.5 0 0 1 5.5 3H12v18H5.5A2.5 2.5 0 0 0 3 23z" />
      <path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H12v18h6.5A2.5 2.5 0 0 1 21 23z" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  arrowRight: <path d="M4 12h15m-6-6 6 6-6 6" />,
  clockAlert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2m-3 5h.01" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  save: (
    <>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
      <path d="M17 21v-8H7v8M7 3v5h8" />
    </>
  ),
  undo: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>
  ),
  redo: (
    <>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </>
  ),
  eraser: (
    <>
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7M5 11l9 9" />
    </>
  ),
  highlighter: (
    <>
      <path d="m9 11-6 6v3h9l3-3" />
      <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
    </>
  ),
  stickyNote: (
    <>
      <path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
      <path d="M15 3v6h6" />
    </>
  ),
  palette: (
    <>
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7H16c3.3 0 6-2.7 6-6 0-5.1-4.5-8.4-10-8.4Z" />
    </>
  ),
  pause: (
    <>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </>
  ),
  google: (
    <>
      <path d="M20.5 12.2c0-.7-.1-1.4-.2-2H12v3.8h4.8a4.1 4.1 0 0 1-1.8 2.7v2.3h3c1.8-1.7 2.5-4.1 2.5-6.8Z" />
      <path d="M12 21c2.4 0 4.5-.8 6-2.1l-3-2.3c-.8.5-1.8.8-3 .8-2.3 0-4.3-1.5-5-3.6H4v2.4A9 9 0 0 0 12 21Z" />
      <path d="M7 13.8a5.5 5.5 0 0 1 0-3.6V7.8H4a9 9 0 0 0 0 8.4z" />
      <path d="M12 6.6c1.3 0 2.5.4 3.4 1.3L18 5.3A8.8 8.8 0 0 0 12 3a9 9 0 0 0-8 4.8l3 2.4c.7-2.1 2.7-3.6 5-3.6Z" />
    </>
  )
};

const aliases = {
  prompts: 'sparkles',
  read: 'bookOpen',
  game: 'gamepad',
  cards: 'cards',
  notes: 'fileText',
  quiz: 'quizCircle',
  test: 'checklist',
  video: 'videoFrame',
  audio: 'waveform',
  lecture: 'monitor',
  plan: 'calendar',
  apps: 'grid',
  tutor: 'tutor',
  'guided-chat': 'chat',
  'explainer-video': 'videoFrame',
  'practice-test': 'checklist',
  'audio-recap': 'waveform'
};
shapes.grid = (
  <>
    <rect x="4" y="4" width="6" height="6" rx="1.3" />
    <rect x="14" y="4" width="6" height="6" rx="1.3" />
    <rect x="4" y="14" width="6" height="6" rx="1.3" />
    <rect x="14" y="14" width="6" height="6" rx="1.3" />
  </>
);
shapes.tutor = (
  <>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.8A2.5 2.5 0 0 1 4 13.5z" />
    <path d="m12 6 .9 2.6 2.6.9-2.6.9L12 13l-.9-2.6-2.6-.9 2.6-.9z" />
  </>
);
shapes.checklist = (
  <>
    <rect x="5" y="3" width="15" height="18" rx="2" />
    <path d="m8 9 1.5 1.5L12 8m2 2h3m-9 5 1.5 1.5L12 14m2 2h3" />
  </>
);
shapes.videoFrame = (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m10 9 5 3-5 3z" />
  </>
);
shapes.waveform = (
  <>
    <path d="M4 10v4m4-7v10m4-14v18m4-14v10m4-7v4" />
  </>
);
shapes.quizCircle = (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9a2.6 2.6 0 1 1 4.7 1.6c-1.1 1-2.2 1.5-2.2 3.2M12 17.5h.01" />
  </>
);

export default function Icon({ name, size = 18, strokeWidth = 1.75, className = '', title }) {
  const shape = shapes[name] || shapes[aliases[name]];
  if (!shape) return null;
  return (
    <svg
      className={`app-icon ${className}`}
      data-icon={name}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden={title ? undefined : 'true'}
      role={title ? 'img' : undefined}
      aria-label={title}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      {shape}
    </svg>
  );
}
