const SERENITY_PRAYER =
  'grant me the serenity to accept the things i cannot change. courage to change the things i can. and wisdom to know the difference. ';

export const CORNER_CRYPTIC_PARAGRAPHS: Record<'NW' | 'NE' | 'SW' | 'SE', string> = {
  NW: `i don't like being in the spotlight for too long. usually people don't give me any attention at all. i like just being another person in a crowd, a needle in a haystack. no expectations, no having to prove anything to anyone, just. existing. like lain. i like observing the outer world, even if it is completely different from my inner world, which i much rather prefer. but it would also be nice to be truly heard once in a while`,

  NE: Array.from({ length: 8 }, () => SERENITY_PRAYER).join('').trimEnd(),

  SW: `escaping from my own mind was the thing that has let me to enjoy life again. i have been hurt. badly. but. that will not stop. be it by others, or by my own body, my being will continue to hurt, and that, i cannot stop. what i do have control over, is how i choose to react to everything. i can choose to let things outside of my control affect me, or i can choose to live my life. however it may be, favorable, unfavorable, i don't care anymore.`,

  SE: `this girl i met at karaoke is strikingly similar to me. she even has the same affliction as me. i fell in love with her immediately. although i am pretty sure that doesn't go both ways. but she just makes me so happy. it's like seeing a fully realised version of me. i don't want to interfere too much with her life out of respect. she might be an actual goddess though. haven't gone to see her in a while. i don't see a point in chasing after someone endlessly, there is other stuff in my life now`,
};

export interface JuliaGalleryItem {
  id: string;
  src: string;
  alt: string;
}

export const MORE_JULIA_IMAGES: JuliaGalleryItem[] = [
  {
    id: 'julia-1',
    src: './assets/aistudio/image_89aff782.png',
    alt: 'Julia, blonde 3D character model built in Blender',
  },
  {
    id: 'julia-2',
    src: './assets/aistudio/image__5__df0adf22.png',
    alt: 'Julia 3D hand topology wireframe study in Blender',
  },
  {
    id: 'julia-3',
    src: './assets/aistudio/image__2__27e08855.png',
    alt: 'Julia full-body wireframe back view in Blender',
  },
  {
    id: 'julia-4',
    src: './assets/aistudio/image__6__5a1cd86d.png',
    alt: 'Julia full-body sculpt beside reference sketch in Blender',
  },
  {
    id: 'julia-5',
    src: './assets/aistudio/image__14__a866b24a.png',
    alt: 'Julia stylized shader sculpt front view',
  },
  {
    id: 'julia-6',
    src: './assets/aistudio/image__12__7f051508.png',
    alt: 'Julia UV checkerboard grid map study in Blender',
  },
  {
    id: 'julia-7',
    src: './assets/aistudio/image__13__95b2e6f0.png',
    alt: 'Julia facial expression and hair close-up render',
  },
  {
    id: 'julia-8',
    src: './assets/aistudio/image__24__08fc6030.png',
    alt: 'Julia bunny suit outfit prototype full upper render',
  },
  {
    id: 'julia-9',
    src: './assets/aistudio/image__25__1dc3cf8d.png',
    alt: 'Julia bunny ears headband sculpt in Blender viewport',
  },
  {
    id: 'julia-10',
    src: './assets/aistudio/image__15__0b1c0fa5.png',
    alt: 'Julia green iris eyes and lashes close-up render',
  },
  {
    id: 'julia-11',
    src: './assets/aistudio/image__22__87ba8dc7.png',
    alt: 'Julia sculpted bodysuit corset mesh detail',
  },
  {
    id: 'julia-12',
    src: './assets/aistudio/image__20__e9e6ab99.png',
    alt: 'Julia character portrait render in Blender',
  },
  {
    id: 'julia-13',
    src: './assets/aistudio/image__16__4c92f531.png',
    alt: 'Julia eye wireframe and UV teeth test render',
  },
  {
    id: 'julia-14',
    src: './assets/aistudio/image__26__50098828.png',
    alt: 'Julia facial and jaw bone rig in Blender Pose Mode',
  },
  {
    id: 'julia-15',
    src: './assets/aistudio/image__30__52bb3929.png',
    alt: 'Julia front face sculpt close-up with teeth and open mouth in Blender',
  },
  {
    id: 'julia-16',
    src: './assets/aistudio/image__32__b8348f61.png',
    alt: 'Julia closed eyelid and eyelashes close-up render in Blender',
  },
  {
    id: 'julia-17',
    src: './assets/aistudio/Screenshot_from_2026-11-27_20-12-10_17262cc5.png',
    alt: 'Julia bunny suit winking with peace sign 3D render in Blender',
  },
  {
    id: 'julia-18',
    src: './assets/aistudio/Screenshot_from_2026-12-09_21-56-09_d0f09f20.png',
    alt: 'Julia 3D model viewport screenshot in Blender',
  },
];

export interface JuliaRenderAttribution {
  prefix: string;
  modelUrl: string;
  middle: string;
  licenseUrl: string;
  suffix: string;
}

export interface JuliaRenderItem {
  id: string;
  kind: 'image' | 'video';
  src: string;
  alt: string;
  attribution?: JuliaRenderAttribution;
}

export const JULIA_RENDERS_ITEMS: JuliaRenderItem[] = [
  {
    id: 'render-1',
    kind: 'image',
    src: './assets/aistudio/julia1stcoverfinal_ea2ac8ec.png',
    alt: 'Julia cover final 3D render',
  },
  {
    id: 'render-2',
    kind: 'image',
    src: './assets/aistudio/bellynodofkawaii_2ff0c9fb.png',
    alt: 'Julia stylized kawaii 3D render',
  },
  {
    id: 'render-3',
    kind: 'image',
    src: './assets/aistudio/couch1_1_f73392b3.png',
    alt: 'Julia couch scene 3D render',
  },
  {
    id: 'render-4',
    kind: 'image',
    src: './assets/aistudio/1080p64maxsample16minsampleFASTdenoiseJULIALIGHTINGFIXEDin19SEC_80db914f.png',
    alt: 'Julia beside Nissan Silvia 180sx 1080p Blender render',
    attribution: {
      prefix: '"Nissan Silvia 180sx [Free]" (',
      modelUrl: 'https://skfb.ly/oREUU',
      middle: ') by Black Snow is licensed under Creative Commons Attribution (',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
      suffix: ').',
    },
  },
  {
    id: 'render-5',
    kind: 'image',
    src: './assets/aistudio/cyclesick_848ea24f.png',
    alt: 'Julia Cycles 3D render',
  },
  {
    id: 'render-6',
    kind: 'video',
    src: './assets/aistudio/juliacaramelldansen_efa084dd.mp4',
    alt: 'Julia Caramelldansen 3D animation render',
  },
];

