export const SHOWCASE_GUIDE = {
  id: "showcase-guide",
  name: "명비AI",
  mention: "@명비AI",
  talkRadius: 144,
} as const;

export const SHOWCASE_PASTOR = {
  id: "showcase-pastor",
  name: "이양재 목사 AI",
  mention: "@목사님",
  talkRadius: 120,
} as const;

export type ShowcaseGuide = typeof SHOWCASE_GUIDE | typeof SHOWCASE_PASTOR;
export interface GuideChatContext {
  questionId: string;
  guideId: ShowcaseGuide["id"];
  question: string;
}

const mentions = [
  [SHOWCASE_GUIDE.mention, SHOWCASE_GUIDE],
  [SHOWCASE_PASTOR.mention, SHOWCASE_PASTOR],
  [`@${SHOWCASE_PASTOR.name}`, SHOWCASE_PASTOR],
  ["@이양재 목사님", SHOWCASE_PASTOR],
] as const;

export const GUIDE_WELCOME_DELAY_MS = 15_000;
export const GUIDE_ANNOUNCEMENT_INTERVAL_MS = 90_000;
export const GUIDE_REPLY_QUIET_MS = 30_000;
export const GUIDE_ANNOUNCEMENTS = [
  "안녕하세요, 명비AI예요! 컴퓨터 앞에 다가가면 어떤 작품이 있는지 미리 볼 수 있어요.",
  "궁금한 작품을 발견하셨나요? 미리보기에서 작품 보기를 누르면 직접 체험할 수 있어요.",
  "마음에 든 작품에는 방명록에 응원 한마디나 이모지를 남겨 주세요.",
  "전시 작품을 한눈에 보고 싶다면 화면 위쪽의 작품 목록을 눌러 보세요.",
  "작품이나 관람 방법이 궁금하면 채팅에 @명비AI를 붙여 물어봐 주세요. 저를 눌러도 돼요!",
] as const;

export function parseGuideMention(message: string) {
  const text = message.trim();
  for (const [prefix, guide] of mentions) {
    if (!text.startsWith(prefix)) continue;
    const rest = text.slice(prefix.length);
    if (!rest || /^\s/.test(rest)) return { guide, question: rest.trim() };
  }
  return null;
}
