import {
  PresentationSectionTheme,
  computeNormalizedMusicVolume,
} from '../utils/presentationLogic';

export interface PresentationMusicTrackConfig {
  /**
   * Drop an audio URL (e.g. './assets/audio/green.mp3') to override the built-in
   * quiet synthesized ambient loop for this colored section.
   */
  mp3Src?: string;
  mimeType?: string;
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
    mp3Src: './assets/aistudio/red_7ae1b541.ogg',
    mimeType: 'audio/ogg',
    measuredLufs: -17.4,
    volume: computeNormalizedMusicVolume(-17.4),
    label: 'red section music',
  },
  ivory: {
    mp3Src: './assets/aistudio/January_2015_-_Nintendo_eShop_Music_c4353da0.mp3',
    measuredLufs: -18.3,
    volume: computeNormalizedMusicVolume(-18.3),
    label: 'ivory gallery eshop music',
  },
  magenta: {
    mp3Src: './assets/aistudio/purple_blade_runner_4f447316.mp3',
    measuredLufs: -8.3,
    volume: computeNormalizedMusicVolume(-8.3),
    label: 'twilight purple section music',
  },
};

export interface PresentationImageRef {
  src: string;
  mimeType: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface PresentationIntroSlide {
  kind: 'intro';
  slideNumber: number;
  title: string;
  subtitle: string;
  signature?: string;
}

export interface PresentationCharacterSlide {
  kind: 'character';
  slideNumber: number;
  layout: 'text-left-image-right' | 'image-left-text-right';
  header?: string;
  headerPlacement?: 'above-text' | 'top';
  paragraphs: string[];
  quote?: string;
  image: PresentationImageRef;
  downwardSlides?: DownwardStatementSlide[];
}

export interface PresentationVideoSlide {
  kind: 'video';
  slideNumber: number;
  videoSrc: string;
  subtitleSrc?: string;
}

export interface HonorableMentionItem {
  id: string;
  src: string;
  mimeType: string;
  title: string;
  alt: string;
}

export const HONORABLE_MENTION_IMAGES: HonorableMentionItem[] = [
  // First Row (5)
  {
    id: 'hm-1',
    src: './assets/aistudio/defa48f3da4ca79d159d5b66fdf772a8_7d3b988b.jpeg',
    mimeType: 'image/jpeg',
    title: 'Jack and Rose - Titanic (1997)',
    alt: 'Jack and Rose standing together on the ship bow',
  },
  {
    id: 'hm-2',
    src: './assets/aistudio/IMG_4d17bb3e-138b-48a6-9dc4-9933f9e02218_fc6d2b59.jpg',
    mimeType: 'image/jpeg',
    title: 'Nebunu La Jokuri 77777',
    alt: 'Smiling man with cigarette sitting beside his laptop',
  },
  {
    id: 'hm-3',
    src: './assets/aistudio/IMG_c837d93f-c846-49c8-a361-af6d4c6fc59c_23c7c0a3.jpg',
    mimeType: 'image/jpeg',
    title: 'Patrick Bateman - American Psycho (2000)',
    alt: 'Patrick Bateman listening quietly through headphones at his desk',
  },
  {
    id: 'hm-4',
    src: './assets/aistudio/IMG_98184736-2657-45ab-9f1b-9bfa8d43c918_27680211.jpg',
    mimeType: 'image/jpeg',
    title: 'Thelma & Louise (1991)',
    alt: 'Thelma and Louise standing side by side outdoors',
  },
  {
    id: 'hm-5',
    src: './assets/aistudio/IMG_243e0791-f1e3-4349-aef7-11e439731ae3_5d5b6d77.jpg',
    mimeType: 'image/jpeg',
    title: 'Johnny Silverhand - Cyberpunk 2077',
    alt: 'Johnny Silverhand looking ahead beneath open blue sky',
  },
  // Second Row (5)
  {
    id: 'hm-6',
    src: './assets/aistudio/IMG_6bfe4d2d-4811-40f3-9a85-ecdf3ca64fe1_582909b8.jpg',
    mimeType: 'image/jpeg',
    title: 'Allison - The Breakfast Club (1985)',
    alt: 'Allison Reynolds pointing playfully in her parka',
  },
  {
    id: 'hm-7',
    src: './assets/aistudio/Screenshot_20261106_075702_Instagram_922d9353.jpg',
    mimeType: 'image/jpeg',
    title: 'Alice Otsu',
    alt: 'Alice Otsu beside an aquarium sea turtle',
  },
  {
    id: 'hm-8',
    src: './assets/aistudio/Screenshot_20261106_080718_Instagram_66bbc4a2.jpg',
    mimeType: 'image/jpeg',
    title: "Som 'Mafia Neagra' Andrei",
    alt: 'Som Andrei on a sunset beach in a Vagabond shirt',
  },
  {
    id: 'hm-9',
    src: './assets/aistudio/Screenshot_from_2026-11-29_02-35-31_6166de66.png',
    mimeType: 'image/png',
    title: 'Tomasina Boyd - Tomboy (1985)',
    alt: 'Tomasina Boyd smiling in a cap and white tank top holding a wrench',
  },
  {
    id: 'hm-10',
    src: './assets/aistudio/Screenshot_from_2026-11-29_02-05-04_edcc53f5.png',
    mimeType: 'image/png',
    title: 'Leeloo - The Fifth Element (1997)',
    alt: 'Leeloo holding up her Multi Pass',
  },
  // Third Row (4)
  {
    id: 'hm-11',
    src: './assets/aistudio/Screenshot_from_2026-11-27_22-07-22_f452668c.png',
    mimeType: 'image/png',
    title: 'Adrian and Rocky (1976)',
    alt: 'Rocky and Adrian smiling together on an empty ice rink',
  },
  {
    id: 'hm-12',
    src: './assets/aistudio/Screenshot_from_2026-11-27_21-38-17_39688649.png',
    mimeType: 'image/png',
    title: 'Charlie - The Perks of Being a Wallflower (2012)',
    alt: 'Charlie in a dark suit standing beside a vintage typewriter',
  },
  {
    id: 'hm-13',
    src: './assets/aistudio/elvirapresnologo_79936297.png',
    mimeType: 'image/png',
    title: 'Elvira (1988)',
    alt: 'Elvira posing in black',
  },
  {
    id: 'hm-14',
    src: './assets/aistudio/IMG_f46cd8b3-8c7e-43f9-a23e-0e42291ad221_99245d53.png',
    mimeType: 'image/png',
    title: 'Iris - Companion (2025)',
    alt: 'Iris in a light blue dress leaning against a shopping cart',
  },
];

export interface PresentationGallerySlide {
  kind: 'gallery';
  slideNumber: number;
  title: string;
  images: HonorableMentionItem[];
}

export interface DownwardStatementSlide {
  row: number;
  id: string;
  text: string;
}

export type DownwardIvorySlide = DownwardStatementSlide;

export interface PresentationStatementSlide {
  kind: 'statement';
  slideNumber: number;
  text: string;
  downwardSlides?: DownwardStatementSlide[];
}

export interface DownwardPurpleSlide {
  row: number;
  id: string;
  image: PresentationImageRef;
}

export interface PresentationPurpleHeroSlide {
  kind: 'purple-hero';
  slideNumber: number;
  header: string;
  image: PresentationImageRef;
  downwardSlides: DownwardPurpleSlide[];
}

export interface PresentationPurpleDuoSlide {
  kind: 'purple-duo';
  slideNumber: number;
  header: string;
  leftImage: PresentationImageRef;
  rightImage: PresentationImageRef;
  quote: string;
}

export type PresentationSlide =
  | PresentationIntroSlide
  | PresentationCharacterSlide
  | PresentationGallerySlide
  | PresentationStatementSlide
  | PresentationPurpleHeroSlide
  | PresentationPurpleDuoSlide
  | PresentationVideoSlide;

export const RED_DOWNWARD_SLIDES: DownwardStatementSlide[] = [
  {
    row: 1,
    id: 'downward-red-smile',
    text: "do you have what it takes to put a smile on somebody's face?",
  },
];

export const IVORY_DOWNWARD_SLIDES: DownwardStatementSlide[] = [
  {
    row: 1,
    id: 'downward-ivory-questions',
    text: 'feel free to ask questions!',
  },
];

export const PURPLE_DOWNWARD_SLIDES: DownwardPurpleSlide[] = [
  {
    row: 1,
    id: 'downward-neonK',
    image: {
      src: './assets/aistudio/neonK_2d68ac32.jpg',
      mimeType: 'image/jpeg',
      alt: 'Officer K standing beneath neon signs in the rain in Blade Runner 2049',
      width: 2405,
      height: 1548,
    },
  },
  {
    row: 2,
    id: 'downward-techJOI',
    image: {
      src: './assets/aistudio/techJOI_52a2d661.png',
      mimeType: 'image/png',
      alt: 'Joi looking back in a fur coat beside glowing retro monitors',
      width: 1425,
      height: 942,
    },
  },
  {
    row: 3,
    id: 'downward-junkyard',
    image: {
      src: './assets/aistudio/junkyard_1c43acc7.jpg',
      mimeType: 'image/jpeg',
      alt: 'Officer K standing across the vast rusted wasteland outside Los Angeles',
      width: 1400,
      height: 901,
    },
  },
  {
    row: 4,
    id: 'downward-desert',
    image: {
      src: './assets/aistudio/desert_2e363a6a.png',
      mimeType: 'image/png',
      alt: 'Officer K walking beside his spinner in the orange desert haze of Las Vegas',
      width: 1194,
      height: 494,
    },
  },
  {
    row: 5,
    id: 'downward-tree',
    image: {
      src: './assets/aistudio/tree_47549660.jpg',
      mimeType: 'image/jpeg',
      alt: 'Officer K standing beside the pale dead tree at Sapper Morton farm',
      width: 1024,
      height: 654,
    },
  },
];

export const PRESENTATION_SLIDES: PresentationSlide[] = [
  {
    kind: 'intro',
    slideNumber: 1,
    title: 'characters',
    subtitle: 'everyone does this, right?',
    signature: 'a.ch',
  },
  // Green section (slides 2-4 + video 5)
  {
    kind: 'character',
    slideNumber: 2,
    layout: 'text-left-image-right',
    header: 'Mitchie Torres - Camp Rock (2008)',
    headerPlacement: 'top',
    paragraphs: [
      'Mitchie is an **ambitious** and **passionate** teenager who discovers her **confidence** and identity through music.',
    ],
    quote: `"Well, you'll never know if you don't try."`,
    image: {
      src: './assets/aistudio/g1_ac25e95c.jpg',
      mimeType: 'image/jpeg',
      alt: 'Mitchie Torres smiling softly outdoors in Camp Rock',
      width: 736,
      height: 798,
    },
  },
  {
    kind: 'character',
    slideNumber: 3,
    layout: 'image-left-text-right',
    paragraphs: [
      "at the beginning of the movie, Mitchie tries her best to fit in, she does eventually, but later realizes she doesn't ***want*** to fit in. she becomes her own person.",
    ],
    image: {
      src: './assets/aistudio/g2_25acc312.jpg',
      mimeType: 'image/jpeg',
      alt: 'Mitchie Torres and Caitlyn Gellar smiling together outdoors',
      width: 2000,
      height: 1333,
    },
  },
  {
    kind: 'character',
    slideNumber: 4,
    layout: 'image-left-text-right',
    header: 'fun fact',
    headerPlacement: 'above-text',
    paragraphs: [
      'Demi Lovato holds a Brazilian jiu-jitsu blue belt. she actively trains in multiple combat sports, including boxing, kickboxing, and Muay Thai.',
    ],
    image: {
      src: './assets/aistudio/g3_7f594e4f.jpg',
      mimeType: 'image/jpeg',
      alt: 'Demi Lovato smiling warmly at Camp Rock',
      width: 224,
      height: 224,
    },
  },
  {
    kind: 'video',
    slideNumber: 5,
    videoSrc: './assets/aistudio/1_d3a0fcd5.mp4',
  },
  // Yellow / light orange section (slides 6-8 + video 9)
  {
    kind: 'character',
    slideNumber: 6,
    layout: 'text-left-image-right',
    header: 'Michael Cera',
    headerPlacement: 'top',
    paragraphs: [
      'Cera is a Canadian actor known for his **coyness** (timid/playful shyness), and **funny interactions** with others.',
    ],
    quote: `"I don't want to blame it all on 9/11, but it certainly didn't help."`,
    image: {
      src: './assets/aistudio/y1_4915d031.jpg',
      mimeType: 'image/jpeg',
      alt: 'Michael Cera mid-leap outdoors at night wearing a red knit beanie',
      width: 601,
      height: 900,
    },
  },
  {
    kind: 'character',
    slideNumber: 7,
    layout: 'image-left-text-right',
    paragraphs: [
      "**Evan from Superbad (2007)** for example, is finishing up his last year of high school, and the uncertainty of what will happen to him and his best friend after it's all over really takes a toll on him, even if he tries to hide it, he's not doing a great job at it.",
    ],
    image: {
      src: './assets/aistudio/y2_7f718302.jpg',
      mimeType: 'image/jpeg',
      alt: 'Michael Cera sitting inside a vintage convertible with sunglasses',
      width: 300,
      height: 376,
    },
  },
  {
    kind: 'character',
    slideNumber: 8,
    layout: 'image-left-text-right',
    header: 'fun fact',
    headerPlacement: 'above-text',
    paragraphs: [
      'Michael Cera refuses to own a smartphone. he avoids social media entirely and famously uses a basic flip phone, saying the constant connectivity of modern smartphones feels overwhelming.',
    ],
    image: {
      src: './assets/aistudio/y3_0c2f999c.jpg',
      mimeType: 'image/jpeg',
      alt: 'Michael Cera posing in a tiger graphic sweater with friends',
      width: 624,
      height: 569,
    },
  },
  {
    kind: 'video',
    slideNumber: 9,
    videoSrc: './assets/aistudio/2_13e63b38.mp4',
  },
  // Red section (slides 10-12 + video 13)
  {
    kind: 'character',
    slideNumber: 10,
    layout: 'text-left-image-right',
    header: 'Amélie - (2001)',
    headerPlacement: 'top',
    paragraphs: [
      'Amélie is a **shy**, **imaginative** and **attentive** young woman who tries to live in the present moment.',
    ],
    quote: `"I am nobody's little weasel"`,
    image: {
      src: './assets/aistudio/r1_0b5ff453.jpg',
      mimeType: 'image/jpeg',
      alt: 'Amélie smiling playfully while holding a spoon by her cheek',
      width: 1600,
      height: 900,
    },
  },
  {
    kind: 'character',
    slideNumber: 11,
    layout: 'image-left-text-right',
    paragraphs: [
      'life is all about perspective, how you choose to see things. Amelie is a clear example of that for me.',
      "you have control over your own life. i know it may sound stupid, but it's true, you can have a significant impact on your life, and the ones of the people around you. don't be afraid to take risks. make mistakes. learn and grow from them.",
    ],
    image: {
      src: './assets/aistudio/Screenshot_from_2026-12-01_05-22-28_5cd5eb42.png',
      mimeType: 'image/png',
      alt: 'Amélie peeking wide-eyed around a red doorway and curtain',
      width: 1285,
      height: 812,
    },
    downwardSlides: RED_DOWNWARD_SLIDES,
  },
  {
    kind: 'character',
    slideNumber: 12,
    layout: 'image-left-text-right',
    header: 'fun fact',
    headerPlacement: 'above-text',
    paragraphs: [
      'the well-known video game piracy website "FitGirl Repacks" uses a picture of Audrey Tautou from "Amélie" as its logo and website icon. that\'s how i found out about the movie.',
    ],
    image: {
      src: './assets/aistudio/r3_20c6109c.png',
      mimeType: 'image/png',
      alt: 'Amélie standing beneath a red polka-dot umbrella in the rain',
      width: 596,
      height: 370,
    },
  },
  {
    kind: 'video',
    slideNumber: 13,
    videoSrc: './assets/aistudio/3_5874bfca.mp4',
  },
  // Ivory section (slides 14-15)
  {
    kind: 'gallery',
    slideNumber: 14,
    title: 'honorable mentions',
    images: HONORABLE_MENTION_IMAGES,
  },
  {
    kind: 'statement',
    slideNumber: 15,
    text: 'who do you relate to?',
    downwardSlides: IVORY_DOWNWARD_SLIDES,
  },
  // Purple section (slide 16 + 5 downwards, slide 17, video 18)
  {
    kind: 'purple-hero',
    slideNumber: 16,
    header: 'the world of blade runner 2049',
    image: {
      src: './assets/aistudio/JOIeverything_4fd7d3e8.png',
      mimeType: 'image/png',
      alt: 'Giant pink hologram of Joi reading Everything You Want to See',
      width: 983,
      height: 691,
    },
    downwardSlides: PURPLE_DOWNWARD_SLIDES,
  },
  {
    kind: 'purple-duo',
    slideNumber: 17,
    header: 'JOI and K',
    leftImage: {
      src: './assets/aistudio/JOI_458c9f55.jpg',
      mimeType: 'image/jpeg',
      alt: 'Giant holographic Joi pointing toward Officer K across the neon bridge',
      width: 1920,
      height: 1080,
    },
    rightImage: {
      src: './assets/aistudio/K_f0343873.png',
      mimeType: 'image/png',
      alt: 'Close portrait of Officer K bathed in purple and blue neon light',
      width: 1217,
      height: 700,
    },
    quote: '"To be born is to have a soul, I guess." - K',
  },
  {
    kind: 'video',
    slideNumber: 18,
    videoSrc: './assets/aistudio/4_d388a10f.mp4',
  },
];

export const PRESENTATION_VIDEO_URLS = PRESENTATION_SLIDES.filter(
  (s): s is PresentationVideoSlide => s.kind === 'video'
).map((s) => s.videoSrc);

export const PRESENTATION_SLIDE_IMAGES: PresentationImageRef[] = PRESENTATION_SLIDES.flatMap(
  (slide): PresentationImageRef[] => {
    if (slide.kind === 'character') {
      return [slide.image];
    }
    if (slide.kind === 'purple-hero') {
      return [slide.image, ...slide.downwardSlides.map((d) => d.image)];
    }
    if (slide.kind === 'purple-duo') {
      return [slide.leftImage, slide.rightImage];
    }
    return [];
  }
);

export const PRESENTATION_REFERENCES = {
  header: 'references',
  sources: [
    'Camp Rock (2008)',
    'Superbad (2007)',
    'Amélie (2001)',
    'Blade Runner 2049 (2017)',
    'Transformers (2007)',
    'Google Images',
    'Instagram',
    'Google',
  ],
  musicUsed: [
    'This Is Me (Instrumental)',
    'Scott Pilgrim OST',
    'Honor - Morning Star',
    'Nintendo eShop - January 2015',
    'VXLLAIN, VØJ, Narvent - Distant Echoes (Slowed + Reverb)',
  ],
} as const;


