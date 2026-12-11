import { model, Schema } from 'mongoose';
import { z } from 'zod';
import { imageSchema } from '../catalogue/schemas.ts';

const translated = (limit: number) => z.strictObject({
  en: z.string().trim().max(limit),
  si: z.string().trim().max(limit),
});
const optionalImage = imageSchema.or(z.literal(''));
const caption = translated(350).refine(value => value.en && value.si, 'Describe the image in both languages.');
const photo = z.strictObject({ image: imageSchema, alt: caption });

const contentSchema = z.strictObject({
  text: z.strictObject({
    heroFirst: translated(350), heroLast: translated(350), heroDescription: translated(1500),
    homeStoryTitle: translated(350), homeStoryText: translated(1500),
    aboutTitle: translated(350), aboutIntro: translated(1500), aboutStory: translated(350), aboutText: translated(1500),
    galleryTitle: translated(350), galleryIntro: translated(1500),
  }),
  heroImage: optionalImage, heroAlt: translated(350),
  aboutImage: optionalImage, aboutAlt: translated(350),
  gallery: z.array(photo).max(8).refine(photos => new Set(photos.map(item => item.image)).size === photos.length, 'Use each gallery image once.'),
}).refine(item => (!item.heroImage || !!(item.heroAlt.en && item.heroAlt.si)) && (!item.aboutImage || !!(item.aboutAlt.en && item.aboutAlt.si)),
  'Describe each custom image in both languages.');

export const storefrontContentInput = z.strictObject({ version: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), content: contentSchema });
type StorefrontContent = z.infer<typeof contentSchema>;

const record = new Schema<{ key: string; version: number; content: StorefrontContent }>({
  key: { type: String, required: true, unique: true },
  version: { type: Number, required: true },
  content: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true });

export const StorefrontContentRecord = model('StorefrontContent', record);

export async function savedStorefront() {
  const item = await StorefrontContentRecord.findOne({ key: 'default' }).select('version content -_id').lean();
  return item ?? { version: 0, content: null };
}
