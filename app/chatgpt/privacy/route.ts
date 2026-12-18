// Claude Sonnet 5.5, 2026-11-19: informationPage now takes the path so it can render meta description, Open Graph and X card tags (Ahrefs 11/19)
// Claude Opus 5.5, 2026-12-04: the policy text lives in lib/chatgpt-privacy.ts so a test can check it against the registered tools.
import { informationPage } from '@/lib/chatgpt-information'
import { PRIVACY_HTML } from '@/lib/chatgpt-privacy'
export function GET() { return informationPage('/chatgpt/privacy', 'ChatGPT app privacy', PRIVACY_HTML) }
