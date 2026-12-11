import type { ReactNode } from "react";
import { TopBar } from "../components/ui";
import { SUPPORT_EMAIL } from "../lib/config";

const UPDATED = "December 2026";

function Doc({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] bg-white pb-12">
      <TopBar back title={title} />
      <article className="flex flex-col gap-4 px-5 text-[15px] leading-relaxed [&_h2]:pt-2 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
        <p className="text-sm text-muted">Last updated {UPDATED}</p>
        {children}
        <h2>Contact</h2>
        <p>{SUPPORT_EMAIL ? <>Write to <a className="text-brand" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</> : "Use Report in the app, or the contact address on the page where you found LetsCatchup."}</p>
      </article>
    </div>
  );
}

export function PrivacyPolicy() {
  return (
    <Doc title="Privacy policy">
      <p>LetsCatchup helps you save the people and businesses you meet, with a note of the moment. This page says what we keep, who can see it and how to remove it.</p>
      <h2>What we keep</h2>
      <ul>
        <li>Your email address, to send you sign-in codes and order emails.</li>
        <li>Your profiles: name, username, what you do, contact details and photos you add.</li>
        <li>Contacts you save, and the moments you write: text, photos, selfies, voice notes, video, place and price.</li>
        <li>Posts, menu items, orders, partner requests and the messages on them.</li>
        <li>Follows, reactions, the feeling you give a place you met, blocks and reports.</li>
      </ul>
      <p>We don't sell your data and we don't show ads. We don't track you across other sites.</p>
      <h2>Who sees what</h2>
      <ul>
        <li>Your moments are private unless you choose "Me and them" or "Everyone". A public moment with a photo or video shows on a business page only after that business approves it.</li>
        <li>Each contact detail has its own setting: everyone, people you approve, or only you.</li>
        <li>Feelings are never shown one by one. A business page shows only the share of visits that felt good, once at least 3 people who met them in person have rated.</li>
        <li>Orders and their messages are seen only by the two sides.</li>
      </ul>
      <h2>Where it's stored</h2>
      <p>The app runs on Cloudflare, which stores the database and uploaded files. Sign-in and order emails are sent through Resend. Both process data only to run the service.</p>
      <h2>How long we keep it</h2>
      <p>We keep your data while your account exists. Sign-in codes and expired sessions are removed automatically within a day.</p>
      <h2>Your choices</h2>
      <ul>
        <li>Download everything: Profile › Account › Download my data.</li>
        <li>Delete your account: Profile › Account › Delete my account. Your profiles, contacts, moments, posts, orders and files are removed straight away.</li>
        <li>Block anyone from the menu on their page. They can't scan you, order, message you or see your moments.</li>
      </ul>
      <h2>Children</h2>
      <p>LetsCatchup is not meant for anyone under 13.</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Terms of use">
      <p>By using LetsCatchup you agree to these terms.</p>
      <h2>Your account</h2>
      <ul>
        <li>Use your own email address and keep access to it, since that is how you sign in.</li>
        <li>You're responsible for what you post, including photos, voice notes and video of other people. Ask before you record someone.</li>
      </ul>
      <h2>Orders and payments</h2>
      <p>
        LetsCatchup passes orders and messages between buyers and sellers. It doesn't take payments, and it isn't a party to the sale. Payment links in an order thread are the seller's own. Check
        the amount and the seller before you pay.
      </p>
      <h2>Not allowed</h2>
      <ul>
        <li>Pretending to be someone else, spam, scams or harassment.</li>
        <li>Selling anything illegal where you or the buyer are.</li>
        <li>Trying to break, overload or scrape the service.</li>
      </ul>
      <p>We may remove content or close accounts that break these rules, especially after a report.</p>
      <h2>The service</h2>
      <p>LetsCatchup is provided as it is. We work to keep it running and your data safe, but we can't promise it will never be unavailable.</p>
    </Doc>
  );
}
