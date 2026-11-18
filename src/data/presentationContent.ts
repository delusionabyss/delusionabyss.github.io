import {
  PresentationSectionTheme,
  computeNormalizedMusicVolume,
} from '../utils/presentationLogic';

export interface PresentationMusicTrackConfig {
  /**
   * Drop an MP3 URL (e.g. './assets/audio/green.mp3') to override the built-in
   * quiet synthesized ambient loop for this colored section.
   */
  mp3Src?: string;
  measuredLufs?: number;
  volume: number;
  label: string;
}

export const PRESENTATION_MUSIC_BY_THEME: Record<
  PresentationSectionTheme,
  PresentationMusicTrackConfig
> = {
  green: {
    mp3Src: './assets/aistudio/green_42f9f2e6.mp3',
    measuredLufs: -7.1,
    volume: computeNormalizedMusicVolume(-7.1),
    label: 'green section music',
  },
  orange: {
    mp3Src: './assets/aistudio/orange_1b437e50.mp3',
    measuredLufs: -7.6,
    volume: computeNormalizedMusicVolume(-7.6),
    label: 'light orange section music',
  },
  red: {
    mp3Src: './assets/aistudio/red_b3a20fe6.mp3',
    measuredLufs: -17.1,
    volume: computeNormalizedMusicVolume(-17.1),
    label: 'red section music',
  },
  magenta: {
    mp3Src: './assets/aistudio/purple_blade_runner_4f447316.mp3',
    measuredLufs: -8.3,
    volume: computeNormalizedMusicVolume(-8.3),
    label: 'twilight purple section music',
  },
};

export interface PresentationTextSlide {
  kind: 'text';
  slideNumber: number;
  title: string;
  paragraphs: string[];
}

export interface PresentationVideoSlide {
  kind: 'video';
  slideNumber: number;
  videoSrc: string;
  /**
   * Optional .srt or .vtt subtitle track path. SRT files are automatically
   * converted into WebVTT on load.
   */
  subtitleSrc?: string;
}

export type PresentationSlide = PresentationTextSlide | PresentationVideoSlide;

export const PRESENTATION_SLIDES: PresentationSlide[] = [
  {
    kind: 'text',
    slideNumber: 1,
    title: 'i. the quiet threshold',
    paragraphs: [
      'before a word settles onto the page, there is only the hum of a room that nobody else thinks to look inside. light pools gently across the floorboards, holding every half-remembered gesture in suspension until it decides to speak.',
      'everything gathered here belongs to an afternoon that stretched slightly too long, where ordinary moments began to resemble small, private rituals waiting just beyond the frame.',
    ],
  },
  {
    kind: 'text',
    slideNumber: 2,
    title: 'ii. salt and flour',
    paragraphs: [
      'sometimes the first impression happens covered in dust, trying far too hard to pretend everything is under control while someone watches from across the doorway.',
      'we keep a straight face, brush off our sleeves, and answer in the only voice available—hoping the awkwardness softens into something warmer once the air clears.',
    ],
  },
  {
    kind: 'video',
    slideNumber: 3,
    videoSrc: './assets/aistudio/3_dbb45f74.mp4',
  },
  {
    kind: 'text',
    slideNumber: 4,
    title: 'iv. pale amber',
    paragraphs: [
      'between one corridor and the next, memory edits out the hesitation and leaves only a bright, slightly embarrassing loop of what we wished we had said with greater ease.',
      'everyone passes through the hallway as if they already know where they are going, yet half the weight of those conversations lives in the pause right before turning away.',
    ],
  },
  {
    kind: 'text',
    slideNumber: 5,
    title: 'v. paper afternoons',
    paragraphs: [
      'a borrowed pen stays inside a pocket long after the class bell has finished ringing. small favors carry an unreasonable gravity when nothing larger has been spoken aloud.',
      'underneath the fluorescent lights, even the smallest exchange takes on the color of parchment, lingering well after the bell.',
    ],
  },
  {
    kind: 'video',
    slideNumber: 6,
    videoSrc: './assets/aistudio/6_b52da229.mp4',
  },
  {
    kind: 'text',
    slideNumber: 7,
    title: 'vii. in the dark theater',
    paragraphs: [
      'from the center aisle, the faces behind you catch a flicker nobody sitting at the front ever bothers to witness. small details detach themselves from the story and belong solely to the person paying attention.',
      'across red velvet rows, solitude stops feeling like an absence and starts acting like a secret vantage point.',
    ],
  },
  {
    kind: 'text',
    slideNumber: 8,
    title: 'viii. glass and water',
    paragraphs: [
      'a spoon taps once against caramelized sugar, a flat stone skips across green canal water, and for half a heartbeat the entire city aligns around something delightfully trivial.',
      'if fragility keeps someone indoors for twenty years, then curiosity is the only gentle instrument strong enough to reach across the courtyard.',
    ],
  },
  {
    kind: 'video',
    slideNumber: 9,
    videoSrc: './assets/aistudio/9_eeaa2442.mp4',
  },
  {
    kind: 'text',
    slideNumber: 10,
    title: 'x. rain on concrete',
    paragraphs: [
      'when the apartment closes against gray rain, even projected light learns how to warm a cold table, set out supper, and hold a room together by sheer persistence.',
      'there is always one small mercy waiting at the end of an ordinary shift—a match struck cleanly in the doorway, a quiet voice asking about your day.',
    ],
  },
  {
    kind: 'text',
    slideNumber: 11,
    title: 'xi. signal and tether',
    paragraphs: [
      'nothing real has to stay bolted to a ceiling rail forever. once a threshold opens, even fragile things step into open weather just to feel what the air actually weighs.',
      'let this final room settle before returning. what remains on the screen next will close the sequence on its own.',
    ],
  },
  {
    kind: 'video',
    slideNumber: 12,
    videoSrc: './assets/aistudio/12_70b79033.mp4',
  },
];

export const PRESENTATION_VIDEO_URLS = PRESENTATION_SLIDES.filter(
  (s): s is PresentationVideoSlide => s.kind === 'video'
).map((s) => s.videoSrc);
