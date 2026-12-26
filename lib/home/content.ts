import { z } from "zod";

/** 공개한 지식이 홈에서 보일 수 있는 칸. 순서가 곧 화면 순서다. */
export const HOME_SECTIONS = [
  { key: "service", label: "서비스·제품 설명", heading: "서비스와 제품" },
  { key: "case", label: "사례·작업 기록", heading: "사례" },
  { key: "faq", label: "자주 받는 질문", heading: "자주 묻는 것" },
  { key: "know", label: "노하우·생각", heading: "전문 지식" },
  { key: "news", label: "소식·일정", heading: "새 소식" },
] as const;
export type HomeSectionKey = (typeof HOME_SECTIONS)[number]["key"];
export const HOME_SECTION_KEYS: string[] = HOME_SECTIONS.map((section) => section.key);

const line = (max: number) => z.string().trim().max(max).default("");

export const homeContentSchema = z.object({
  published: z.boolean().default(false),
  type: z.enum(["personal", "company"]).default("personal"),
  headline: line(80),
  intro: line(300),
  heroImage: z.string().max(700000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).nullable().default(null),
  points: z.array(z.object({ title: line(40), text: line(200) })).max(3).default([]),
  records: line(1500),
  about: line(1500),
  people: line(800),
  faq: z.array(z.object({ q: line(120), a: line(600) })).max(5).default([]),
  phone: z.string().trim().max(30).regex(/^[0-9+\-() ]*$/).default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(120)]).default(""),
  kakaoUrl: z.union([z.literal(""), z.string().trim().max(200).regex(/^https:\/\/\S+$/)]).default(""),
  bizName: line(60),
  bizOwner: line(40),
  bizNumber: line(30),
  address: line(150),
});
export type HomeContent = z.infer<typeof homeContentSchema>;

export const emptyHome = (): HomeContent => homeContentSchema.parse({});
