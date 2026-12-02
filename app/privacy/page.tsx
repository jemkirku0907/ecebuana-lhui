import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell, LegalSection } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy | eLhui",
};

export default function PrivacyPage() {
  return (
    <LegalPageShell title="Privacy Policy">
      <p>
        This Privacy Policy explains what information the eLhui: Pawn to Ipon
        web app collects, how it is used, and your choices. We aim to follow
        the Data Privacy Act of 2012 (Republic Act No. 10173). Please read it
        together with our{" "}
        <Link href="/terms" className="font-semibold text-[#0b3d75] underline">
          Terms and Conditions
        </Link>
        .
      </p>

      <LegalSection id="on-device" heading="1. Information saved on your device">
        <p>
          Most of your information stays in your browser&apos;s local storage
          and is not sent to our servers:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>your mobile number and a salted hash of your MPIN (never the MPIN itself);</li>
          <li>profile details you enter in Settings (name, mobile, email);</li>
          <li>language, text size, accessibility and reminder preferences;</li>
          <li>demo pawn items, ipon progress, goals and transaction history;</li>
          <li>Lhui chat history for the current browser session.</li>
        </ul>
      </LegalSection>

      <LegalSection id="sent" heading="2. Information sent to services">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Lhui assistant:</strong> your chat messages, any photo you
            upload, and the demo pawn figures on screen are sent to Google
            Gemini to generate a reply.
          </li>
          <li>
            <strong>Read-aloud:</strong> the text you choose to hear is sent to
            ElevenLabs to create audio.
          </li>
          <li>
            <strong>Bot check:</strong> Cloudflare Turnstile processes browser
            signals to confirm you are not an automated program.
          </li>
          <li>
            <strong>Demo sync:</strong> demo 24K card and Branch Pass details
            (such as points, queue number and demo customer name) are stored on
            our server so the staff console and your phone show the same data.
          </li>
          <li>
            <strong>Hosting:</strong> our host, Vercel, keeps standard
            request logs such as IP address and browser type.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="location" heading="3. Location">
        <p>
          If you tap &quot;Find nearest branch&quot;, your browser asks for
          your location. It is used on your device only to sort branches by
          distance and is not saved or sent to our servers. You can choose a
          city instead.
        </p>
      </LegalSection>

      <LegalSection id="use" heading="4. How we use information">
        <ul className="list-disc space-y-1 pl-5">
          <li>to log you in and lock the app with your MPIN;</li>
          <li>to show estimates, ipon plans, reminders and Lhui replies;</li>
          <li>to keep the app secure and prevent abuse.</li>
        </ul>
        <p>We do not sell your information or use it for advertising.</p>
      </LegalSection>

      <LegalSection id="do-not-share" heading="5. Please don't share sensitive data">
        <p>
          This is a demo. Do not enter real card numbers, government ID
          numbers, passwords or bank PINs anywhere in the app, including the
          chat and uploaded photos.
        </p>
      </LegalSection>

      <LegalSection id="retention" heading="6. Keeping and deleting your data">
        <p>
          On-device data stays until you remove it. You can delete it at any
          time with <strong>Settings &gt; Demo Mode &gt; Reset demo</strong>,
          or by clearing your browser&apos;s site data. Demo card and pass data
          on our server can be reset at any time.
        </p>
      </LegalSection>

      <LegalSection id="rights" heading="7. Your rights">
        <p>
          Under the Data Privacy Act, you have the right to be informed, to
          access, correct and erase your personal data, to object to
          processing, and to file a complaint with the National Privacy
          Commission.
        </p>
      </LegalSection>

      <LegalSection id="changes" heading="8. Changes to this policy">
        <p>
          We may update this policy as the app changes. The date at the top
          shows the latest version.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
