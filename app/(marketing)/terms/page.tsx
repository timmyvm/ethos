import type { Metadata } from "next";
import { TermsBilling } from "@/components/TermsBilling";
import { OG_BASE } from "@/lib/og";
import { Inline, Legal, Mail, P, Part } from "../legal";

export const metadata: Metadata = {
  title: "Terms · Ethos",
  description: "The deal between you and Ethos, in plain words.",
  openGraph: { ...OG_BASE,
    title: "Terms · Ethos",
    description: "The deal between you and Ethos, in plain words.",
  },
};

export default function Terms() {
  return (
    <Legal
      title="Terms"
      updated="17 December 2026"
      back={{ href: "/about", label: "Ethos" }}
      intro="Ethos is for practising speaking, a few minutes a day. Using it means agreeing to these terms."
      other={{ href: "/privacy", label: "Privacy" }}
    >
      <Part id="what" name="What Ethos is">
        <P>
          You record yourself talking, the app measures it and an AI writes
          feedback. The feedback is there to practise with, and an AI wrote it.
          It is not professional, medical or therapeutic advice, and a score is
          not a qualification. Demos, the interviewer and every
          other character in Ethos are AI or scripted, never a person.
        </P>
      </Part>

      <Part id="who" name="Who can use it">
        {/* #561: the floor matches the introduction's age question, which
            stops an under-16 before an account exists. A minor's contract
            is voidable, so a parent's yes comes before Premium. */}
        <P>
          You need to be 16 or older. If you’re under 18, ask a parent or
          guardian to read these terms with you, and get their OK before you
          buy Premium.
        </P>
      </Part>

      <Part id="recordings" name="Your recordings">
        <P>
          They’re yours. By recording, you give us permission to process
          and store them for one purpose: scoring your speaking and showing
          your progress back to you, as described in the{" "}
          <Inline href="/privacy">privacy policy</Inline>. Only record yourself, or people who have agreed to be recorded.
        </P>
      </Part>

      <Part id="account" name="Your account">
        <P>
          Keep your sign-in to yourself; what happens under it is yours. You
          can delete the account at any time from Settings. That ends a web
          plan at once, with no refund for the rest of its month unless the
          Australian Consumer Law gives you one, then removes your data as the
          privacy policy describes. An App Store plan keeps billing until you
          cancel it with Apple.
        </P>
      </Part>

      <Part id="fair-use" name="Fair use">
        <P>
          Scoring costs us real money per recording, so usage limits apply and
          working around them (automation, bulk uploads, probing the API) is
          not allowed. Don’t use Ethos to process content that is illegal
          or that harasses someone. If an account breaks these rules, we may
          pause or close it, and we’ll tell you why.
        </P>
      </Part>

      <Part id="billing" name="Premium and billing" own>
        {/* Drawn on the client: the web's prices, or the app's line, and no
            price in this page's HTML, only the room they take
            (components/TermsBilling.tsx, plan P1). */}
        <TermsBilling />
      </Part>

      <Part id="limits" name="The honest limits">
        {/* #561. The old line limited liability to re-supplying the
            service. ACL s64A allows that only for services not ordinarily
            bought for personal use, which Ethos is, so the line overstated
            what we could limit (ACCC v Valve, A$3M, for terms that misstated
            consumer guarantees). The guarantees now come first, in the
            ACCC's own terms. */}
        <P>
          Our services come with guarantees that cannot be excluded under the
          Australian Consumer Law. If Ethos has a major failure, you can cancel
          and get a refund for the part you haven’t used, or compensation
          for its drop in value, and you can be compensated for any other loss
          you could reasonably have foreseen. If a failure isn’t major,
          you’re entitled to have it fixed in a reasonable time, and if it
          isn’t, to cancel and get a refund for the unused part.
        </P>
        <P>
          Beyond those guarantees, we work to keep Ethos accurate and available
          and don’t promise either: an AI transcript or judgement can be
          wrong, and a score is there to practise with, not a verdict on you.
        </P>
      </Part>

      <Part id="changes" name="Changes and contact">
        <P>
          If these terms change in a way that matters, the date above changes
          and the app will say so at least 30 days before the change applies to
          you. If you don’t agree, you can cancel and delete your account
          before then. These terms are governed by Australian law.
          Questions: <Mail />.
        </P>
      </Part>
    </Legal>
  );
}
