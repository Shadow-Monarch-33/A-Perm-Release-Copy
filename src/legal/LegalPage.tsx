import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { ArrowLeft, Check, Copy } from "lucide-react";
import type { LegalSection } from "../app/routePaths";
import {
  getLegalConfig,
  isPlaceholderValue,
  isValidContactEmail,
  isValidLegalEffectiveDate,
  type LegalConfig,
} from "./config";
import "./legal.css";

const SECTIONS = [
  { id: "privacy", label: "Privacy", title: "Privacy policy", intro: "What stays on your device, what gets shared, and how to remove it." },
  { id: "terms", label: "Terms (Beta)", title: "Terms of use", intro: "What to expect from the beta and how to use A Perm responsibly." },
  { id: "community", label: "Community Rules", title: "Community rules", intro: "A few ground rules for Social, Community, and live Battles." },
  { id: "licenses", label: "Open Source & Licenses", title: "Open source & licenses", intro: "The packages, fonts, and algorithm data A Perm uses." },
  { id: "contact", label: "Contact & Removal", title: "Contact & removal", intro: "Find the right route for an account, privacy, or content concern." },
] as const satisfies readonly { id: LegalSection; label: string; title: string; intro: string }[];

const HIGHLIGHT_ID = /^[A-Za-z0-9_-]{1,100}$/;

function PublishedEmail({ value }: { value: string }) {
  if (!isValidContactEmail(value)) return <span>Not available in this preview.</span>;
  const address = value.trim();
  const [local, domain] = address.split("@");
  return <a className="legal-inline-link" href={`mailto:${encodeURIComponent(local)}@${encodeURIComponent(domain)}`}>{address}</a>;
}

function Contact({
  config,
  reportId,
  onOpenSettings,
}: {
  config: LegalConfig;
  reportId: string;
  onOpenSettings: () => void;
}) {
  const [copy, setCopy] = useState<"ready" | "copied" | "failed">("ready");
  const reportTemplate = reportId
    ? `Community highlight report\nHighlight ID: ${reportId}\nReason: `
    : "Community highlight report\nHighlight ID (or approximate time and handle): \nReason: ";
  const hasOperator = !isPlaceholderValue(config.operatorName);
  const hasAbuse = isValidContactEmail(config.abuseEmail);
  const hasPrivacy = isValidContactEmail(config.privacyEmail);

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(reportTemplate);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <>
      <h2>Contact channels</h2>
      {(hasOperator || hasPrivacy || hasAbuse) && (
        <dl className="legal-contact-list">
          {hasOperator && <div><dt>Operator</dt><dd>{config.operatorName}</dd></div>}
          {hasPrivacy && <div><dt>Privacy and data requests</dt><dd><PublishedEmail value={config.privacyEmail} /></dd></div>}
          {hasAbuse && <div><dt>Abuse and content reports</dt><dd><PublishedEmail value={config.abuseEmail} /></dd></div>}
        </dl>
      )}
      {(!hasPrivacy || !hasAbuse) && (
        <p className="legal-notice" role="note" data-testid="legal-placeholder-warning">
          {hasPrivacy || hasAbuse
            ? "Some contact channels aren’t configured in this preview."
            : "Privacy and abuse inboxes aren’t configured in this preview."}
        </p>
      )}

      <h2>Delete your own data</h2>
      <p>
        Delete your own Community highlight in Community while the deletion token is still in this browser.
        For local records, use <button type="button" className="legal-inline-link" onClick={onOpenSettings}>Settings</button> → <em>Data &amp; application</em> → <em>Clear local data</em>.
        For a cloud account, open the account menu and select <em>Manage account &amp; deletion</em>.
      </p>

      <h2>Report a highlight or request removal</h2>
      <p>
        {hasAbuse
          ? "Copy the details below and send them to the abuse contact above."
          : "This preview can prepare a report, but it can’t submit it. Use the abuse contact when one is listed."}{" "}
        Leave out passwords, verification codes, and other private information.
      </p>
      <div className="legal-report-box">
        <pre className="legal-report-text" data-testid="legal-report-template">{reportTemplate}</pre>
        <div className="legal-report-actions">
          <button type="button" className="legal-copy-btn" onClick={() => void copyReport()}>
            {copy === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copy === "copied" ? "Copied details" : "Copy report details"}
          </button>
          <span className="legal-meta" role="status">
            {copy === "failed" ? "Clipboard unavailable. Select the text to copy it." : copy === "copied" ? "Copied. Nothing was sent." : "Copies the text only."}
          </span>
        </div>
      </div>
    </>
  );
}

export default function LegalPage({
  section,
  onNavigateSection,
  onBack,
  backLabel = "Back",
  onOpenSettings,
}: {
  section: LegalSection;
  onNavigateSection: (next: LegalSection) => void;
  onBack: () => void;
  backLabel?: string;
  onOpenSettings: () => void;
}) {
  const location = useLocation();
  const config = getLegalConfig();
  const page = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];
  const report = new URLSearchParams(location.search).get("report")
    ?? (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("report"))
    ?? "";
  const reportId = HIGHLIGHT_ID.test(report.trim()) ? report.trim() : "";
  const hasDate = isValidLegalEffectiveDate(config.effectiveDate);
  const pageRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      pageRef.current?.scrollIntoView({ block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [section]);

  return (
    <section ref={pageRef} className="legal-page" data-screen="legal" data-timer-shortcuts="off" aria-labelledby="legal-heading">
      <header className="legal-header">
        <p className="legal-meta">
          {config.brandName} · {hasDate ? "Public beta" : "Beta preview"}
          {hasDate && <> · Effective <time dateTime={config.effectiveDate}>{config.effectiveDate}</time></>}
        </p>
        <div className="legal-title v3-title-back">
          <button type="button" className="legal-back-btn v3-back-btn" onClick={onBack} aria-label={backLabel} title={backLabel}>
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <h1 ref={headingRef} id="legal-heading" data-route-heading data-v3-screen-heading tabIndex={-1}>{page.title}</h1>
        </div>
        <p className="legal-intro">{page.intro}</p>
      </header>

      <nav className="legal-tabs" aria-label="Legal & info sections">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="legal-tab"
            aria-current={section === item.id ? "page" : undefined}
            onClick={() => { if (section !== item.id) onNavigateSection(item.id); }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <article key={section} className="legal-card" data-testid={`legal-section-${section}`}>
        {section === "privacy" && (
          <>
            <h2>What stays on this device</h2>
            <p>
              You can time solves and practice without signing in. A Perm saves local solves,
              sessions, practice history, and preferences in your browser. It also stores
              offline files, Battle reconnect details, and Community deletion tokens when you use
              those features. Export a backup before clearing browser data or moving to a new device.
            </p>
            <p>A Perm does not embed advertising, fingerprinting, or behavioral analytics. Fonts and puzzle assets are served with the app.</p>

            <h2>What gets sent online</h2>
            <ul>
              <li><strong>Optional Account and Sync.</strong> Supabase handles sign-in and stores account details such as your email and username. Solves, sessions, practice history, and favorites saved while signed in can sync across devices using the same account. Guest records stay in this browser and do not sync to your account. Signing in does not publish your solves.</li>
              <li><strong>Social profiles.</strong> A public profile can show your handle, name, photo or bio, and shared stats, practice activity, and status. For private profiles, only mutual followers can see the full profile. Other viewers with a direct link may see a basic summary (personal best, Ao5, Ao12, and solve count), not private practice activity, presence, or status notes. Signed-in cubers can search listed profiles by username or display name, even when the profile is private, and can request to follow a private profile. New accounts are listed; previously hidden accounts remain hidden unless their owner lists them. Your sign-in email and raw synced solve history aren’t shown on your Social profile.</li>
              <li><strong>Shared analytics.</strong> For accounts that were told about sharing at signup, people you follow who also follow you can see weekly solve counts and rounded average times from synced solves. Existing accounts keep their current choice unless they change it in Social → Privacy. Individual solves, scrambles, and sessions are never shared through Analytics. Unfollowing or blocking removes access.</li>
              <li><strong>Community highlights.</strong> Sharing is off by default. If enabled, qualifying new solves can be published with a generated handle, scramble, puzzle, time, penalties, and timestamp. Past solves aren’t automatically published and DNF solves are excluded. Community keeps at most 500 recent highlights and prunes entries older than 90 days.</li>
              <li><strong>Online Battles.</strong> When you join a room, the backend receives room handles, the puzzle, round scrambles, live solve status, and results. Your opponent can see the round activity. The service removes closed rooms after a short grace period.</li>
              <li><strong>Share links.</strong> Challenge and Ghost Race links can carry a result in the URL fragment. A Perm doesn’t upload that fragment to its server, but anyone you give the link to can read what it contains.</li>
            </ul>
            <p>Hosted builds use Vercel for the app, Cloudflare for Battles and Community, and Supabase for account services. On connection, those providers receive ordinary network data such as your IP address and request headers. Optional sign-in providers may use their own cookies or session storage.</p>

            <h2>Export or delete your data</h2>
            <ul>
              <li><strong>On this device.</strong> Use <button type="button" className="legal-inline-link" onClick={onOpenSettings}>Settings</button> → <em>Data &amp; application</em> to export a backup or clear local records. The exported JSON isn’t encrypted and doesn’t include Community deletion tokens.</li>
              <li><strong>In your account.</strong> Use the account menu to export cloud data or choose <em>Manage account &amp; deletion</em> → <em>Delete cloud account…</em>. Deletion requires a fresh verification code and leaves guest records on this device separate.</li>
              <li><strong>Published highlights.</strong> Delete a highlight from the browser that posted it while its deletion token is available. If it isn’t, see <button type="button" className="legal-inline-link" onClick={() => onNavigateSection("contact")}>Contact &amp; Removal</button>.</li>
            </ul>

            <h2>Personal information</h2>
            <p>Keep personal details out of public profiles and Battle handles. Parents or guardians can use a listed privacy contact to raise a concern involving a minor.</p>
          </>
        )}

        {section === "terms" && (
          <>
            <h2>The beta</h2>
            <p>A Perm is a speedcubing timer and trainer with optional online features. Beta features may change or go offline. Export a backup of any records you want to keep.</p>

            <h2>Unofficial results</h2>
            <p>A Perm is independent and is not affiliated with, endorsed by, or sponsored by the World Cube Association (WCA). Scrambles, practice times, Community highlights, Challenges, and Battles are not official competition records. Online times are self-reported.</p>

            <h2>Fair use</h2>
            <p>Don’t spam the service, post abusive material or someone else’s private information, or interfere with others’ use of A Perm. We may remove abusive content, end rooms, or limit traffic to keep the service usable.</p>
            <p>See the <button type="button" className="legal-inline-link" onClick={() => onNavigateSection("community")}>Community Rules</button> for examples, or <button type="button" className="legal-inline-link" onClick={() => onNavigateSection("privacy")}>Privacy</button> to see how the app handles data.</p>
          </>
        )}

        {section === "community" && (
          <>
            <h2>Keep it about cubing</h2>
            <ul>
              <li><strong>Protect personal details.</strong> Community highlights use a generated handle. Use a nickname in Battles instead of your real name, email, or phone number.</li>
              <li><strong>Be fair.</strong> Record honest times. These are casual, self-reported results, not official rankings.</li>
              <li><strong>Be respectful.</strong> Don’t harass anyone, impersonate other cubers, share their private information, or spam.</li>
            </ul>
            <h2>Report or remove a highlight</h2>
            <p>Use <em>Report highlight</em> on a Community card to open a report with that highlight’s ID. <button type="button" className="legal-inline-link" onClick={() => onNavigateSection("contact")}>Contact &amp; Removal</button> explains how to submit it when the contact channel is available.</p>
          </>
        )}

        {section === "licenses" && (
          <>
            <h2>Packages and fonts</h2>
            <p>React, React Router, Tailwind CSS, Lucide, and the IBM Plex Sans, Bricolage Grotesque, and JetBrains Mono fonts retain their respective licenses. A Perm uses the unmodified cubing.js package v0.63.8 under MPL-2.0 and includes OLL move sequences adapted from Tao Yu’s MIT-licensed Alg-Trainer.</p>
            <p><a className="legal-inline-link" href="/THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer">Read third-party notices</a></p>
            <ul className="legal-data-files" aria-label="Font licenses">
              <li><a className="legal-inline-link" href="/licenses/IBM-Plex-Sans-OFL.txt" target="_blank" rel="noreferrer">IBM Plex Sans license</a></li>
              <li><a className="legal-inline-link" href="/licenses/Bricolage-Grotesque-OFL.txt" target="_blank" rel="noreferrer">Bricolage Grotesque license</a></li>
              <li><a className="legal-inline-link" href="/licenses/JetBrains-Mono-OFL.txt" target="_blank" rel="noreferrer">JetBrains Mono license</a></li>
            </ul>

            <h2>GPL-3.0-only algorithm datasets</h2>
            <p>Some static JSON collections contain data adapted from <a className="legal-inline-link" href="https://github.com/Logiqx/cubing-algs/tree/24e0b9c505d41e80f51c6eba5fee79e18f5a3ab6" target="_blank" rel="noreferrer">Logiqx/cubing-algs</a> and are distributed under GPL-3.0-only. The exact datasets served by A Perm are available below.</p>
            <ul className="legal-data-files" aria-label="Algorithm dataset files">
              {["f2l", "cmll", "coll", "oll", "pll"].map((family) => (
                <li key={family}><a className="legal-inline-link" href={`/algorithms/${family}-v1.json`} target="_blank" rel="noreferrer">{family.toUpperCase()} JSON</a></li>
              ))}
            </ul>
            <p><a className="legal-inline-link" href="/algorithms/LICENSE-Logiqx.txt" target="_blank" rel="noreferrer">Read the GPL-3.0 license</a></p>

            <h2>World Cube Association</h2>
            <p>A Perm is an independent tool, not an official World Cube Association (WCA) product.</p>
          </>
        )}

        {section === "contact" && <Contact key={reportId} config={config} reportId={reportId} onOpenSettings={onOpenSettings} />}
      </article>
    </section>
  );
}
