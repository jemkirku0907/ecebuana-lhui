import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Terms and Conditions | eLhui",
};

export default function TermsPage() {
  return (
    <LegalPageShell title="Terms and Conditions">
      <p>
        These Terms and Conditions govern your use of the eLhui: Pawn to Ipon
        web app (&quot;eLhui&quot;, &quot;the app&quot;). By logging in or
        continuing to use the app, you agree to these Terms and to our{" "}
        <Link href="/privacy" className="font-semibold text-[#0b3d75] underline">
          Privacy Policy
        </Link>
        . If you do not agree, please do not use the app.
      </p>

      <LegalSection id="demo" heading="1. Demo service only">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            eLhui is a hackathon prototype. It is not an official product of,
            or endorsed by, Cebuana Lhuillier or any of its affiliates.
          </li>
          <li>
            Wallet balances, Cash In, Pay Bills, Buy Load, Send Money, ipon
            deposits, 24K points and Branch Passes are simulated. No real money
            is moved and no real bill, load or transfer is processed.
          </li>
          <li>
            Interest, redemption, renewal and savings figures are estimates.
            Your physical pawn ticket and the branch are the official basis
            for any amount due.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="account" heading="2. Your login and MPIN">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            You log in with a Philippine mobile number and a 4-digit MPIN that
            you create. The MPIN is saved only on your device, in hashed form.
          </li>
          <li>
            Keep your MPIN private and do not use a PIN you use for a real bank
            or e-wallet. You are responsible for activity on your device.
          </li>
          <li>
            After 3 wrong MPIN attempts, the app pauses MPIN entry for 30
            seconds.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="lhui-ai" heading="3. Lhui AI assistant">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Lhui gives general guidance using AI and may be wrong or
            incomplete. It is not financial, legal or tax advice.
          </li>
          <li>
            Check important amounts against your pawn ticket or with branch
            staff before you decide to redeem, renew or pay.
          </li>
          <li>
            Do not send passwords, full card numbers, government ID numbers or
            other sensitive personal data in the chat or in uploaded photos.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="acceptable-use" heading="4. Acceptable use">
        <p>You agree not to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>use the app for any unlawful or fraudulent purpose;</li>
          <li>
            access staff tools without authorization, or try to bypass
            security checks, rate limits or the bot check;
          </li>
          <li>
            send automated or excessive requests to the app, the Lhui
            assistant or the read-aloud feature;
          </li>
          <li>
            upload content that is illegal, harmful or that you have no right
            to share.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="third-parties" heading="5. Third-party services">
        <p>
          The app relies on third-party services such as Google Gemini (AI
          replies), ElevenLabs (read-aloud voice), Cloudflare Turnstile (bot
          check), Vercel (hosting) and map and phone links that open other
          apps. Their own terms apply when you use them.
        </p>
      </LegalSection>

      <LegalSection id="availability" heading="6. Availability and changes">
        <p>
          The app is provided &quot;as is&quot; and may change, reset its demo
          data, or stop working at any time without notice. We may update
          these Terms; the date at the top shows the latest version.
          Continuing to use the app after an update means you accept it.
        </p>
      </LegalSection>

      <LegalSection id="liability" heading="7. Limitation of liability">
        <p>
          To the extent allowed by law, the eLhui project team is not liable
          for any loss arising from your reliance on estimates, AI replies or
          simulated transactions shown in the app.
        </p>
      </LegalSection>

      <LegalSection id="law" heading="8. Governing law">
        <p>These Terms are governed by the laws of the Republic of the Philippines.</p>
      </LegalSection>
    </LegalPageShell>
  );
}
