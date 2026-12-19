import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../../lib/rate-limit.js";
export const metadata = { GET: { requireAuth: false } };
export async function GET(req: Request) {
    const limited = await enforceMarketingRateLimit({
        req,
        container: await createRequestContainer(),
        config: optOutRateLimitConfig,
        namespace: 'quiz-embed',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many requests',
        posture: 'fail-open',
    });
    if (limited)
        return limited;
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const slug = parts[parts.indexOf('quizzes') + 1] ?? '';
    const js = `(() => {
    const slug = ${JSON.stringify(slug)};
    const mount = () => {
      if (document.querySelector('[data-om-quiz-root="' + slug + '"]')) return;
      const host = document.createElement('div');
      host.setAttribute('data-om-quiz-root', slug);
      host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;max-width:360px;background:#fff;border:1px solid #ddd;border-radius:12px;padding:12px;box-shadow:0 8px 24px rgba(0,0,0,.12)';
      const frame = document.createElement('iframe');
      frame.src = '/embed/' + encodeURIComponent(slug);
      frame.title = slug;
      frame.style.cssText = 'width:100%;min-height:420px;border:0';
      host.appendChild(frame);
      document.body.appendChild(host);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  })();`;
    return new NextResponse(js, { headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=60' } });
}
