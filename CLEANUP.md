# CLEANUP.md — AI Slop Removal Log (Part B)

| Screen | Element Removed / Changed | Reason |
| --- | --- | --- |
| Customer App (`/app` Home) | Removed `<Sparkles>` icon from `"24K • 420 pts"` chip; turned into plain interactive chip `"24K: 420 pts"` opening a plain Demo points sheet (`"May 420 points ka. Puwede itong ibawas sa interest: ₱42 (estimate). Demo"`). | Decorative sparkle icon did not aid decisions; chip now explains the exact peso offset clearly as Demo. |
| Customer App (`/app` Quick Actions) | Replaced `<Sparkles>` / extra badges and em dashes (`—`) with plain text and clean hyphens/periods. | Eliminated decorative sparkle clutter and em dashes per copy rules. |
| NFC 24K Card (`/card/[cardId]`) | Removed `"NTAG213 Detected • Offline Ready"`, `"NFC PASS"`, and `"Cached on device & NTAG213 • Live sync enabled"` technical jargon from customer UI. | Replaced with plain human status: `"Nakilala ang card mo."` online, and `"Walang internet. Maitatala pa rin ang bayad mo at mag-sync mamaya."` only when `!navigator.onLine` and Service Worker cache is verified active. |
| NFC 24K Card (`/card/[cardId]`) | Removed em dashes (`—`) from status pills and queue lines. | Keeps customer copy plain, direct, and easy to scan. |
| Branch Staff Console (`/branch`) | Moved technical NFC tag type (`NTAG213`) and sync diagnostics strictly behind `/branch?debug=1` debug panel; removed `<Sparkles>` icon from Talking Points header. | Keeps technical hardware/sync metadata out of customer UI and available only for staff debugging. |
| All Customer Screens | Removed em dashes (`—`) in disclaimers and labels, keeping plain periods (`Estimate lang ang mga numero. Ang pawn ticket ang opisyal na basehan.`). | Matches plain-language copy rules and improves readability on 390px screens. |
