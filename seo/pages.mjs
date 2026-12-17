/**
 * Content for the static landing pages (one per thing people search for).
 * Everything here describes what Pexuno really does. Add a page by adding an entry;
 * the build turns it into /tools/<slug>/, the sitemap and llms.txt.
 */

export const SITE_NAME = 'Pexuno';

export const FORMAT_INFO = {
  webp: { name: 'WebP', to: 'webp', ext: 'webp' },
  png: { name: 'PNG', to: 'png', ext: 'png' },
  jpg: { name: 'JPG', to: 'jpeg', ext: 'jpg' },
  avif: { name: 'AVIF', to: 'avif', ext: 'avif' },
};

const privacyFaq = {
  q: 'Are my images uploaded anywhere?',
  a: 'No. Pexuno works entirely inside your browser, so your images never leave your device. There is no account, no server that receives files, and no tracking.',
};

const freeFaq = {
  q: 'Is it free? Do I need to sign up?',
  a: 'It is free and needs no account. Open the page, add your images and download the results.',
};

const batchFaq = {
  q: 'Can I process many images at once?',
  a: 'Yes. Add as many images as you like, adjust the settings once for all of them (or give single images their own), and download everything as a ZIP.',
};

function convertPage({ from, to, intro, steps, why, extraFaq }) {
  const A = FORMAT_INFO[from];
  const B = FORMAT_INFO[to];
  const slug = `${from}-to-${to}`;
  return {
    slug,
    group: 'convert',
    label: `${A.name} to ${B.name}`,
    title: `${A.name} to ${B.name} Converter — Free, No Upload | Pexuno`,
    description: `Convert ${A.name} to ${B.name} online, free. Pexuno runs in your browser, so your images are never uploaded. No sign-up, batch and ZIP download.`,
    h1: `Convert ${A.name} to ${B.name}`,
    intro,
    app: { tool: 'convert', to: B.to },
    cta: `Convert ${A.name} to ${B.name}`,
    steps: [
      `Open the converter and drop in your ${A.name} files, or choose them from your device. You can also paste an image with Ctrl+V (⌘+V on a Mac).`,
      `Make sure ${B.name} is selected as the output format.`,
      ...steps,
      `Download each file, or all of them together as a ZIP.`,
    ],
    why,
    faq: [
      ...(extraFaq ?? []),
      { q: `Does converting ${A.name} to ${B.name} upload my files?`, a: privacyFaq.a },
      freeFaq,
      batchFaq,
    ],
    related: [],
  };
}

export const PAGES = [
  {
    slug: 'compress-image',
    group: 'tool',
    label: 'Compress images',
    title: 'Compress Images Online — Free, Private, No Upload | Pexuno',
    description:
      'Make JPG, PNG and WebP images smaller without uploading them. Pick a quality or a target file size, compare before and after, and download. Free, in your browser.',
    h1: 'Compress images without uploading them',
    intro:
      'Pexuno shrinks photos and graphics right in your browser. Choose a quality level or aim for a target file size, check the result against the original with a slider, and download. Your files never leave your device.',
    app: { tool: 'compress' },
    cta: 'Compress images',
    steps: [
      'Open the app and add your images (drag and drop, choose files, or paste with Ctrl+V / ⌘+V).',
      'Open the Compress tab. Move the Quality slider, use a quality preset, or switch to Target size and enter the file size you need, for example under 200 KB.',
      'For the smallest files choose WebP (or JPG) as the output format. PNG is lossless, so it cannot be made smaller by lowering quality.',
      'Use the before/after slider to check the result, and see how many kilobytes you saved.',
      'Download one image, or the whole batch as a ZIP.',
    ],
    why: [
      'Private by design: nothing is uploaded, so it is safe for personal photos and client work.',
      'Real numbers: you see the original and new file size for every image before you download.',
      'Presets for Web, Email, Social and Thumbnail, plus your own saved presets.',
      'Hidden metadata such as GPS location and camera details is not carried into the files you download.',
      'Works offline after your first visit, and installs like an app.',
    ],
    faq: [
      {
        q: 'How much smaller will my image get?',
        a: 'It depends on the image and the quality you choose. Photos usually shrink a lot when saved as WebP or JPG at a moderate quality. Pexuno shows the exact size before you download, so you can adjust until you are happy.',
      },
      {
        q: 'Will compressing reduce the image quality?',
        a: 'JPG, WebP and AVIF are lossy: lower quality means a smaller file and more visible compression. Use the comparison slider to find the point where it still looks right. PNG output is lossless.',
      },
      {
        q: 'Can I compress an image to a specific size, like 100 KB or 1 MB?',
        a: 'Yes. Switch the Compress tab to Target size, enter the size, and Pexuno searches for the best quality that fits. If the image cannot reach the target at an acceptable quality, it tells you.',
      },
      privacyFaq,
      freeFaq,
      batchFaq,
    ],
    related: ['resize-image', 'png-to-webp', 'jpg-to-webp', 'png-to-jpg'],
  },
  {
    slug: 'resize-image',
    group: 'tool',
    label: 'Resize images',
    title: 'Resize Images Online — Pixels or Percent, No Upload | Pexuno',
    description:
      'Resize photos to exact dimensions or a percentage in your browser. Fit, fill or crop to size, with presets. Private and free: your images are never uploaded.',
    h1: 'Resize images to the size you need',
    intro:
      'Set exact pixel dimensions or scale by percentage, keep the proportions, and download. Pexuno resizes in your browser, so your images are never uploaded.',
    app: { tool: 'resize' },
    cta: 'Resize images',
    steps: [
      'Open the app and add your images.',
      'Open the Resize tab and choose Dimensions (width and height in pixels) or Percent (for example 50%).',
      'Pick a size preset if one fits, or type your own width and height.',
      'If the proportions differ, choose Fit, Fill or Crop to decide how the image fills the size.',
      'Check the preview and download, or download a whole batch as a ZIP.',
    ],
    why: [
      'Pixel sizes and percentages, with the aspect ratio kept unless you choose otherwise.',
      'Fit, Fill and Crop modes for when the new size has different proportions.',
      'Upscaling is off by default so images do not get blurry by accident.',
      'Private: nothing is uploaded.',
      'Resize, compress and convert in one pass.',
    ],
    faq: [
      {
        q: 'How do I resize an image to an exact width and height?',
        a: 'Open the Resize tab, choose Dimensions and enter the width and height. If the proportions differ from the original, pick Fit, Fill or Crop to decide how the image is placed.',
      },
      {
        q: 'Can I resize many images at once?',
        a: 'Yes. Add them all, set the size once, and download everything as a ZIP.',
      },
      privacyFaq,
      freeFaq,
    ],
    related: ['crop-image', 'compress-image', 'png-to-jpg', 'jpg-to-webp'],
  },
  {
    slug: 'crop-image',
    group: 'tool',
    label: 'Crop images',
    title: 'Crop Images to an Exact Size Online — No Upload | Pexuno',
    description:
      'Cut an image down to an exact width and height, taken from the centre, in your browser. Nothing is uploaded. Free, with batch and ZIP download.',
    h1: 'Crop images to an exact size',
    intro:
      'Need a square avatar, a 1200×630 banner or any other exact size? Pexuno cuts the image to the size you set, keeping the centre at its original scale, and does it all in your browser. Your files are never uploaded.',
    app: { tool: 'resize' },
    cta: 'Crop an image',
    steps: [
      'Open the app and add your images.',
      'Open the Resize tab, choose Dimensions and enter the exact width and height you want, or pick a size preset.',
      'Under “When the proportions differ”, choose Crop. Pexuno cuts out that area from the centre of the image without resampling it.',
      'Check the preview, then download one image or the whole batch as a ZIP.',
    ],
    why: [
      'Exact output sizes, ideal for avatars, thumbnails and social images.',
      'The crop is taken from the centre at the original scale, so the pixels are not stretched or resampled.',
      'The same crop can be applied to a whole batch of images.',
      'Private: nothing is uploaded.',
    ],
    faq: [
      {
        q: 'Can I choose which part of the image to keep?',
        a: 'Not yet. Pexuno crops from the centre of the image. If the part you want is off-centre, use Fit or Fill in the Resize tab instead, or crop in an editor first.',
      },
      {
        q: 'What is the difference between Fit, Fill and Crop?',
        a: 'Fit scales the whole image into the size, Fill scales it to cover the size, and Crop cuts the exact size out of the centre without scaling it. The Resize tab explains each one as you select it.',
      },
      privacyFaq,
      freeFaq,
    ],
    related: ['resize-image', 'compress-image', 'png-to-webp', 'jpg-to-webp'],
  },
  convertPage({
    from: 'webp',
    to: 'png',
    intro:
      'Open a WebP file in programs that do not support it by converting it to PNG. PNG is lossless and keeps transparency. Pexuno converts in your browser, so your images are never uploaded.',
    steps: ['Keep the output lossless: PNG has no quality setting, and transparent areas stay transparent.'],
    why: [
      'PNG works in virtually every app, editor and website form.',
      'Transparency in your WebP is kept.',
      'Private: your files stay on your device.',
      'Convert one file or a whole folder in a batch.',
    ],
    extraFaq: [
      {
        q: 'Will the PNG look the same as the WebP?',
        a: 'Yes, pixel for pixel as decoded. PNG is lossless, so nothing more is lost. It cannot bring back detail an already-lossy WebP discarded, and the PNG is usually a larger file.',
      },
    ],
  }),
  convertPage({
    from: 'webp',
    to: 'jpg',
    intro:
      'Turn WebP images into JPG so they open everywhere, from old software to email and upload forms. Pexuno converts in your browser and never uploads your files.',
    steps: [
      'Choose a JPG quality. Higher looks better and makes a bigger file; the preview and size update as you move the slider.',
      'JPG cannot store transparency, so transparent areas are filled with white.',
    ],
    why: [
      'JPG is accepted almost everywhere.',
      'You control the quality and see the file size before downloading.',
      'Private: your files stay on your device.',
      'Batch conversion with a ZIP download.',
    ],
    extraFaq: [
      {
        q: 'What happens to transparent areas?',
        a: 'JPG has no transparency, so transparent pixels are filled with white. If you need to keep transparency, convert to PNG instead.',
      },
    ],
  }),
  convertPage({
    from: 'png',
    to: 'webp',
    intro:
      'WebP files are usually much smaller than PNG while keeping transparency, which makes websites load faster. Convert PNG to WebP in your browser, with nothing uploaded.',
    steps: ['Pick a quality. Lower quality gives a smaller file; compare with the original using the slider.'],
    why: [
      'Much smaller files for web pages and apps.',
      'Transparency is preserved.',
      'See the size you saved before downloading.',
      'Private: your files stay on your device.',
    ],
    extraFaq: [
      {
        q: 'Is WebP supported everywhere?',
        a: 'WebP works in all current major browsers. A few older tools and some upload forms still do not accept it; for those, convert to PNG or JPG instead.',
      },
    ],
  }),
  convertPage({
    from: 'jpg',
    to: 'webp',
    intro:
      'Save a good deal of file size by converting JPG photos to WebP. Pexuno does it in your browser, shows the size you save, and never uploads your images.',
    steps: ['Pick a quality and compare with the original using the slider. Similar quality usually needs fewer kilobytes than JPG.'],
    why: [
      'Smaller photos for faster pages.',
      'Side-by-side comparison before you download.',
      'Private: your files stay on your device.',
      'Batch conversion with a ZIP download.',
    ],
    extraFaq: [
      {
        q: 'How much smaller is WebP than JPG?',
        a: 'It varies by image, so Pexuno shows the real result for each file before you download. For many photos the saving is noticeable at similar visual quality.',
      },
    ],
  }),
  convertPage({
    from: 'png',
    to: 'jpg',
    intro:
      'Photos saved as PNG can be very large. Converting them to JPG makes them far smaller and easier to send. Pexuno converts in your browser and never uploads your images.',
    steps: [
      'Choose a JPG quality and check the preview and file size.',
      'JPG cannot store transparency, so transparent areas are filled with white.',
    ],
    why: [
      'Much smaller files for photos.',
      'JPG is accepted by nearly every app and website.',
      'Private: your files stay on your device.',
      'Batch conversion with a ZIP download.',
    ],
    extraFaq: [
      {
        q: 'Should I convert logos and screenshots to JPG?',
        a: 'Usually not. Sharp edges and text look best in PNG or WebP, and JPG cannot keep transparency. JPG is best for photos.',
      },
    ],
  }),
  convertPage({
    from: 'jpg',
    to: 'png',
    intro:
      'Convert JPG to PNG when a program or workflow needs PNG. Pexuno converts in your browser, so your images are never uploaded.',
    steps: ['PNG is lossless and has no quality setting.'],
    why: [
      'PNG is accepted wherever a lossless format is required.',
      'Private: your files stay on your device.',
      'Batch conversion with a ZIP download.',
    ],
    extraFaq: [
      {
        q: 'Will converting JPG to PNG improve the quality?',
        a: 'No. A JPG has already lost detail, and PNG cannot restore it. The PNG will look identical to the JPG but is usually a bigger file. Convert only when you need the PNG format.',
      },
    ],
  }),
  convertPage({
    from: 'avif',
    to: 'jpg',
    intro:
      'Open AVIF images anywhere by converting them to JPG. Pexuno converts in your browser and never uploads your files.',
    steps: [
      'Choose a JPG quality and check the preview.',
      'JPG cannot store transparency, so transparent areas are filled with white.',
    ],
    why: [
      'JPG opens in almost every app.',
      'Private: your files stay on your device.',
      'Batch conversion with a ZIP download.',
    ],
    extraFaq: [
      {
        q: 'Why can’t Pexuno open my AVIF file?',
        a: 'Your browser does the decoding, and it must support AVIF. Current versions of Chrome, Edge, Firefox and Safari do. If a file is rejected, update your browser.',
      },
    ],
  }),
  convertPage({
    from: 'avif',
    to: 'png',
    intro:
      'Convert AVIF to PNG to use the image in tools that do not support AVIF yet. PNG is lossless and keeps transparency. Pexuno converts in your browser and never uploads your files.',
    steps: ['PNG is lossless and has no quality setting; transparency is kept.'],
    why: [
      'PNG works in virtually every app.',
      'Transparency is preserved.',
      'Private: your files stay on your device.',
    ],
    extraFaq: [
      {
        q: 'Why can’t Pexuno open my AVIF file?',
        a: 'Your browser does the decoding, and it must support AVIF. Current versions of Chrome, Edge, Firefox and Safari do. If a file is rejected, update your browser.',
      },
    ],
  }),
];

// Related links for conversion pages: the reverse direction plus the main tools.
for (const page of PAGES) {
  if (page.related.length) continue;
  const [from, , to] = page.slug.split('-');
  const reverse = `${to}-to-${from}`;
  page.related = [
    ...(PAGES.some((p) => p.slug === reverse) ? [reverse] : []),
    'compress-image',
    'resize-image',
    ...PAGES.filter((p) => p.group === 'convert' && p.slug !== page.slug && p.slug !== reverse && p.slug.includes(to)).map((p) => p.slug),
  ].slice(0, 4);
}

export const HOME = {
  title: 'Pexuno — Compress, Resize & Convert Images Privately in Your Browser',
  description:
    'Compress, resize, crop and convert images (WebP, PNG, JPG, AVIF) in your browser. Free, private and nothing is uploaded. Batch and ZIP download.',
};
