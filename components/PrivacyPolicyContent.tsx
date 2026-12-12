import React from 'react';

export function PrivacyPolicyContent() {
  return (
    <div className="bg-white border border-[#DADDE1] rounded-2xl p-5 sm:p-8 space-y-6 text-sm text-[#1C1E21] leading-relaxed">
      <div className="space-y-2 pb-5 border-b border-[#E4E6EB]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1E21]">
          PRIVACY POLICY FOR DROP
        </h1>
        <p className="text-xs sm:text-sm font-medium italic text-[#65676B]">
          Last Updated: 11 December 2026
        </p>
        <p className="text-sm text-[#1C1E21] pt-1">
          Drop (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;) operates the website{' '}
          <a
            href="http://dropcalender.online"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1466D8] hover:underline break-all"
          >
            http://dropcalender.online
          </a>{' '}
          and the Drop app. This Privacy Policy explains what we collect, why, and how you can delete it.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          1. Information We Collect
        </h2>
        <p>When you use Drop, we collect:</p>

        <div className="space-y-1.5 pl-0 sm:pl-2">
          <h3 className="font-semibold text-[#1C1E21]">
            a) Account Information (via Google Sign-In)
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-[#1C1E21]">
            <li>Your name</li>
            <li>Your email address</li>
            <li>Your Google profile picture</li>
          </ul>
          <p className="text-[#65676B]">We do NOT see or store your Google password.</p>
        </div>

        <div className="space-y-1.5 pl-0 sm:pl-2">
          <h3 className="font-semibold text-[#1C1E21]">b) Content You Create</h3>
          <ul className="list-disc pl-5 space-y-1 text-[#1C1E21]">
            <li>Your Drops (Upcoming content schedules)</li>
            <li>Your Hypes</li>
            <li>Your followers and who you follow</li>
            <li>Your profile bio and username</li>
          </ul>
        </div>

        <div className="space-y-1.5 pl-0 sm:pl-2">
          <h3 className="font-semibold text-[#1C1E21]">c) Usage Information</h3>
          <ul className="list-disc pl-5 space-y-1 text-[#1C1E21]">
            <li>Device type, app version, and basic analytics to fix bugs and improve the app.</li>
          </ul>
          <p className="text-[#65676B]">
            We do NOT collect your exact location, contacts, or messages outside the app.
          </p>
        </div>
      </section>

      <section className="space-y-2.5 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          2. How We Use Your Information
        </h2>
        <p>We use your information to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Create and manage your account</li>
          <li>Show your Drops to other users</li>
          <li>Show you Drops from creators you follow</li>
          <li>Show Hype counts on Drops</li>
          <li>Keep the app safe and prevent spam / abuse</li>
          <li>Fix bugs and improve Drop</li>
        </ul>
        <p className="font-medium text-[#1C1E21]">
          We do NOT sell your personal data to anyone.
        </p>
      </section>

      <section className="space-y-2.5 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          3. Google Sign-In
        </h2>
        <p>
          Drop uses Google Sign-In to log you in. When you sign in with Google, Google shares your name, email, and profile picture with us, as described above. You can revoke Drop&apos;s access to your Google account at any time from your Google Account settings.
        </p>
        <p>
          Deleting your Drop account does NOT delete your Google / Gmail account. It only deletes your Drop data.
        </p>
      </section>

      <section className="space-y-2.5 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          4. Sharing Your Information
        </h2>
        <p>
          Your public profile, Drops, hypes are visible to other Drop users by design — like TikTok / Instagram.
        </p>
        <p>We share data only with:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <span className="font-semibold">Firebase / Google Cloud</span> — to host our database, login, and storage. They process data on our behalf.
          </li>
          <li>
            <span className="font-semibold">Law enforcement</span> — only if required by law.
          </li>
        </ul>
        <p>We do not share your email with other users.</p>
      </section>

      <section className="space-y-2.5 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          5. Data Retention &amp; Deleting Your Account
        </h2>
        <p>You own your data.</p>
        <p>You can delete your account at any time inside the app:</p>
        <p className="font-semibold text-[#1C1E21]">Settings &gt; Delete Account</p>
        <p>
          When you delete your account, we permanently delete your profile, Drops, hypes, followers, and following. This cannot be undone.
        </p>
        <p>
          If you just want to take a break, use <span className="font-semibold">Settings &gt; Sign Out</span> instead — your data will stay.
        </p>
      </section>

      <section className="space-y-2 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          6. Children&apos;s Privacy
        </h2>
        <p>
          Drop is not for children under 13. If you are under 13, please do not use Drop. If we learn a child under 13 has created an account, we will delete it.
        </p>
      </section>

      <section className="space-y-2.5 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          7. Your Rights
        </h2>
        <p>You can at any time:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>View and edit your profile</li>
          <li>Delete your Drops</li>
          <li>Remove your hype</li>
          <li>Sign out</li>
          <li>Delete your account permanently</li>
        </ul>
      </section>

      <section className="space-y-2 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          8. Changes To This Policy
        </h2>
        <p>
          We may update this policy when we add new features. We will update the &quot;Last Updated&quot; date at the top. Continuing to use Drop after changes means you accept the new policy.
        </p>
      </section>

      <section className="space-y-2 pt-4 border-t border-[#E4E6EB]">
        <h2 className="font-display text-lg font-bold text-[#1C1E21]">
          9. Contact Us
        </h2>
        <p>If you have any questions about this policy, contact us at:</p>
        <p className="font-semibold text-[#1C1E21]">
          Email:{' '}
          <a
            href="mailto:solomontapiwa92@gmail.com"
            className="text-[#1466D8] hover:underline"
          >
            solomontapiwa92@gmail.com
          </a>
        </p>
      </section>
    </div>
  );
}
