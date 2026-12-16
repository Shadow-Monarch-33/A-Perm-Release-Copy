import { useMemo, useState } from "react";
import { useLocation } from "react-router";
import { ArrowLeft, Check, Copy } from "lucide-react";
import type { LegalSection } from "../app/routePaths";
import {
  getLegalConfig,
  getLegalConfigIssues,
  isValidContactEmail,
} from "./config";
import "./legal.css";

const SECTIONS: readonly { id: LegalSection; label: string }[] = [
  { id: "privacy", label: "Privacy" },
  { id: "terms", label: "Terms (Beta)" },
  { id: "community", label: "Community Rules" },
  { id: "licenses", label: "Open Source & Licenses" },
  { id: "contact", label: "Contact & Removal" },
];

export default function LegalPage({
  section,
  onNavigateSection,
  onBackToTimer,
  onOpenSettings,
}: {
  section: LegalSection;
  onNavigateSection: (next: LegalSection) => void;
  onBackToTimer: () => void;
  onOpenSettings: () => void;
}) {
  const location = useLocation();
  const cfg = useMemo(() => getLegalConfig(), []);
  const configIssues = useMemo(() => getLegalConfigIssues(cfg), [cfg]);
  const [copiedReport, setCopiedReport] = useState(false);

  const reportSolveId = useMemo(() => {
    const hashParams = new URLSearchParams(location.search);
    const fromRoute = hashParams.get("report")?.trim();
    if (fromRoute) return fromRoute;
    if (typeof window !== "undefined") {
      const fromWindow = new URLSearchParams(window.location.search)
        .get("report")
        ?.trim();
      if (fromWindow) return fromWindow;
    }
    return "";
  }, [location.search]);

  const reportTemplate = reportSolveId
    ? `Request Type: Community Highlight Removal / Abuse Report\nHighlight ID: ${reportSolveId}\nReason: \nAdditional Details (optional): `
    : `Request Type: Community Highlight Removal / Abuse Report\nHighlight ID or Approximate Timestamp + Handle: \nReason: `;

  async function copyReportTemplate() {
    try {
      await navigator.clipboard.writeText(reportTemplate);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  }

  return (
    <section
      className="legal-page"
      data-screen="legal"
      data-timer-shortcuts="off"
    >
      <header className="legal-header">
        <div>
          <h1 data-route-heading tabIndex={-1}>
            A Perm Legal, Privacy &amp; Licensing
          </h1>
          <p className="legal-meta">
            Public Beta · Updated: {cfg.effectiveDate} · Operator:{" "}
            {cfg.operatorName}
          </p>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={onBackToTimer}
        >
          <ArrowLeft size={15} />
          <span>Back to Timer</span>
        </button>
      </header>

      <nav className="legal-tabs" aria-label="Legal & info sections">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`legal-tab ${section === item.id ? "active" : ""}`}
            aria-current={section === item.id ? "page" : undefined}
            onClick={() => onNavigateSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {section === "privacy" && (
        <article className="legal-card" data-testid="legal-section-privacy">
          <h2>1. What A Perm Is</h2>
          <p>
            A Perm is a local-first speedcubing timer and training tool. You can
            use the timer and practice tools without an account. When available,
            signing in enables cloud sync and Social. Online Battles and
            Community also send data to our servers when you use them.
          </p>

          <h2>2. Local-Only Data Stored in Your Browser</h2>
          <p>
            When you use the timer and practice tools as a guest, your
            results are saved on this device. A Perm uses browser storage for:
          </p>
          <ul>
            <li>
              <strong>IndexedDB:</strong> Timer solve history (<code>cubelab</code>),
              Practice drills (<code>cubelab-practice</code>), Execution training
              attempts (<code>cubelab-execution</code>), Challenges &amp; Ghost Race
              records (<code>aperm-challenges</code>), and local Battle history
              records including your and opponents&apos; battle handles (
              <code>aperm-battles</code>).
            </li>
            <li>
              <strong>localStorage &amp; sessionStorage:</strong> Timer
              preferences, sessions, starred algorithm favorites, navigation state,
              browser-local Community deletion tokens (up to 100 latest), 24-hour
              client publish quota timestamps, active solve crash-recovery state,
              and active Battle room reconnect tokens (<code>sessionStorage</code>).
            </li>
            <li>
              <strong>PWA Cache Storage:</strong> Offline application bundles and
              algorithm JSON files when running in a web browser.
            </li>
            <li>
              <strong>No advertising or behavioral tracking in the app:</strong>{" "}
              A Perm does not embed advertising, fingerprinting, or behavioral
              analytics. Sign-in providers may use their own session storage
              and cookies. Fonts and puzzle assets are self-hosted.
            </li>
          </ul>

          <h2>3. When Data Leaves Your Device</h2>
          <ul>
            <li>
              <strong>Optional Account and Sync:</strong>{" "}
              Supabase handles sign-in and stores your account details, such as
              your email address and username. If you sign in, your solves,
              sessions, favorites and practice history can sync to your account.
              Guest records stay separate unless you choose to import them.
              Signing in does not publish solves to Community.
            </li>
            <li>
              <strong>Social Profiles:</strong> Your username, display name and
              optional photo, bio or status can be shown to other cubers. If
              you enable a public profile, anyone can see its shared statistics,
              practice calendar and activity status. Under the private profile
              setting, only mutual followers can see the full profile. Search
              visibility is a separate setting. Your sign-in email and raw
              synced solve history are not shown on your Social profile.
            </li>
            <li>
              <strong>Opt-In Community Highlights (Off by Default):</strong>{" "}
              Only enabled if you switch on <em>Share qualifying solves publicly</em>{" "}
              in Settings. Past solves are never uploaded automatically, and DNF
              solves are excluded. Published records include event ID, scramble,
              solve duration/penalties, highlight classification, timestamp, and a{" "}
              <strong>generated pseudonymous handle</strong> (no free-text names).
              Community retains at most the newest 500 solves and prunes entries
              after 90 days.
            </li>
            <li>
              <strong>Live Multiplayer Battles:</strong> When you create or join
              a 1v1 Battle room, your room handle, event choice, round scrambles,
              live solve status, and round results are sent to our backend and
              visible to the opponent in that room. Idle or closed rooms are
              automatically purged from server storage shortly after closure.
            </li>
            <li>
              <strong>Portable Share Links:</strong> Challenge and Ghost Race
              share links (<code>#aperm-share=…</code>) encode data client-side
              in the URL fragment and are not uploaded to A Perm servers.
            </li>
          </ul>

          <h2>4. Infrastructure &amp; Network Processing</h2>
          <p>
            Vercel serves the app, Cloudflare runs Battles and Community, and
            Supabase provides account, sync and Social services. These services
            receive standard connection data, such as IP addresses and request
            headers, when you connect to them. WebSocket rooms authenticate
            after connecting rather than putting room tokens in the URL.
          </p>

          <h2>5. Backups &amp; Deleting Your Data</h2>
          <ul>
            <li>
              <strong>Exported JSON Backups:</strong> Backups generated in
              Settings are unencrypted JSON files stored wherever you save them
              (they may contain local battle handles of past opponents, and
              intentionally exclude Community deletion tokens).
            </li>
            <li>
              <strong>Delete Local Data:</strong> Open{" "}
              <button
                type="button"
                className="text-button legal-inline-link"
                onClick={onOpenSettings}
              >
                Settings
              </button>{" "}
              → <em>Data &amp; application</em> → <em>Clear local data…</em> to
              clear records stored on this device. This is separate from
              deleting a cloud account.
            </li>
            <li>
              <strong>Export or Delete Your Cloud Account:</strong> Open the
              account menu to export your account data, or choose{" "}
              <em>Manage account &amp; deletion</em> and{" "}
              <em>Delete cloud account…</em>. Deletion requires a fresh
              verification code and leaves separate guest records alone.
            </li>
            <li>
              <strong>Delete Community Highlights:</strong> Use the Delete button
              on your highlights in Community while the deletion token remains
              in this browser. If you cleared browser storage, switched devices,
              or exceeded 100 tokens, contact us via{" "}
              <button
                type="button"
                className="text-button legal-inline-link"
                onClick={() => onNavigateSection("contact")}
              >
                Contact &amp; Removal
              </button>{" "}
              to request operator removal.
            </li>
          </ul>

          <h2>6. Teenagers &amp; Minors</h2>
          <p>
            Do not share personal information in public profiles, Battle
            handles or Community. Parents or guardians can use Contact &amp;
            Removal to raise a privacy concern or request removal of content
            involving a minor.
          </p>
        </article>
      )}

      {section === "terms" && (
        <article className="legal-card" data-testid="legal-section-terms">
          <h2>1. Public Beta</h2>
          <p>
            A Perm is provided as a public beta tool for speedcubing timing,
            algorithm study, and casual multiplayer. It is offered on an
            &ldquo;as-is&rdquo; and &ldquo;as-available&rdquo; basis without
            warranties of uninterrupted uptime or permanent server storage.
            Always export local JSON backups for records you want to keep.
          </p>

          <h2>2. Unofficial Results &amp; WCA Independence</h2>
          <p>
            A Perm is an independent, unofficial speedcubing application and is{" "}
            <strong>
              not affiliated with, endorsed by, or sponsored by the World Cube
              Association (WCA)
            </strong>
            . Scrambles (including unofficial events such as FTO), Community
            highlights, Challenges, and Battle results are informal practice
            data and are not official competition records. Community and Battle
            solve times remain self-reported casual results.
          </p>

          <h2>3. Prohibited Conduct &amp; Moderation</h2>
          <p>You agree not to:</p>
          <ul>
            <li>
              Submit automated floods, malformed payloads, spam, URLs, or
              impossible protocol inputs to Community or Battle endpoints;
            </li>
            <li>
              Share another person&apos;s private information or post
              harassing or abusive material in Social, Community or Battles;
            </li>
            <li>
              Scrape, probe, disrupt, or attempt unauthorized access or denial
              of service against A Perm infrastructure.
            </li>
          </ul>
          <p>
            We may delete Community highlights, terminate Battle rooms, or limit
            abusive traffic at any time without notice to protect service safety.
          </p>

          <h2>4. Governing Law</h2>
          <p>
            These beta Terms are governed by the laws of{" "}
            <strong>{cfg.governingJurisdiction}</strong>, without prejudice to
            mandatory consumer or data protection rights applicable in your
            jurisdiction.
          </p>

          <p className="legal-notice" role="note">
            <strong>Legal Review Note (Pre-Commercial Launch):</strong> Liability
            limitations, minor-user applicability (including India DPDP Act
            Section 9), and finalized court/venue jurisdiction terms are pending
            qualified legal review prior to any non-beta commercial launch.
          </p>
        </article>
      )}

      {section === "community" && (
        <article className="legal-card" data-testid="legal-section-community">
          <h2>Community &amp; Battle Guidelines</h2>
          <ol>
            <li>
              <strong>Generated handles for Community:</strong> Public
              Community highlights display generated pseudonymous handles only.
              You can regenerate a new handle in Settings at any time.
            </li>
            <li>
              <strong>Keep Battle handles anonymous:</strong> In 1v1 Battles,
              use a casual pseudonym. Never enter your real name, email address,
              phone number, or social media handle.
            </li>
            <li>
              <strong>Honest casual times &amp; valid scrambles:</strong>{" "}
              Community and Battle times are unverified casual records.
              Automated submissions or invalid scrambles are rejected.
            </li>
            <li>
              <strong>Respectful conduct:</strong> Harassment or abusive Battle
              handles are prohibited and may result in rate-limiting or room
              termination.
            </li>
            <li>
              <strong>Deletion &amp; reporting:</strong> You can delete your own
              Community highlights directly while deletion tokens remain in this
              browser, or use <em>Report highlight</em> on any Community card to
              request moderator removal.
            </li>
          </ol>
        </article>
      )}

      {section === "licenses" && (
        <article className="legal-card" data-testid="legal-section-licenses">
          <h2>1. Main Application &amp; Permissive / Weak-Copyleft Packages</h2>
          <p>
            Runtime libraries retain their respective open-source licenses: React (<code>MIT</code>), React Router (<code>MIT</code>),
            Tailwind CSS (<code>MIT</code>), Lucide Icons (<code>ISC</code>),
            IBM Plex Sans fonts (<code>SIL OFL-1.1</code>),{" "}
            <code>cubing.js</code> v0.63.8 (used unmodified under{" "}
            <code>MPL-2.0</code>), and OLL move sequences adapted from{" "}
            <code>tao-yu/Alg-Trainer</code> (<code>MIT</code>).
          </p>
          <p className="legal-links-row">
            <a
              className="legal-inline-link"
              href="/THIRD_PARTY_NOTICES.txt"
              target="_blank"
              rel="noreferrer"
            >
              View THIRD_PARTY_NOTICES.txt
            </a>
          </p>

          <div className="legal-gpl-box">
            <h2>2. Separated GPL-3.0-only Algorithm Datasets</h2>
            <p>
              The static algorithm collection files served under{" "}
              <code>public/algorithms/</code> (<code>f2l-v1.json</code>,{" "}
              <code>cmll-v1.json</code>, <code>coll-v1.json</code>,{" "}
              <code>oll-v1.json</code>, and <code>pll-v1.json</code>) include
              curated literal datasets derived from{" "}
              <a
                className="legal-inline-link"
                href="https://github.com/Logiqx/cubing-algs"
                target="_blank"
                rel="noreferrer"
              >
                Logiqx/cubing-algs
              </a>{" "}
              under the <strong>GNU General Public License v3.0 (GPL-3.0-only)</strong>.
            </p>
            <p>
              Serving GPL-3.0 JSON datasets separately over HTTP does{" "}
              <strong>not</strong> by itself eliminate GPL-3.0 obligations. A
              Perm keeps these datasets clearly separated in{" "}
              <code>public/algorithms/</code>, preserves the full license text
              and attribution, and makes the exact modified GPL-covered datasets
              and provenance manifest available under GPL-3.0. Replacing these
              JSON datasets with independently curated or permissively licensed
              data is flagged as a future licensing-cleanup option.
            </p>
            <p className="legal-links-row">
              <a
                className="legal-inline-link"
                href="/algorithms/LICENSE-Logiqx.txt"
                target="_blank"
                rel="noreferrer"
              >
                View GPL-3.0 License (LICENSE-Logiqx.txt)
              </a>
            </p>
          </div>

          <h2>3. World Cube Association (WCA) Independence</h2>
          <p>
            A Perm is an independent, unofficial speedcubing tool and is not
            affiliated with, endorsed by, or sponsored by the World Cube
            Association (WCA). No official WCA trademarks or logos are used.
          </p>
        </article>
      )}

      {section === "contact" && (
        <article className="legal-card" data-testid="legal-section-contact">
          <h2>Operator &amp; Dedicated Channels</h2>
          <p>
            <strong>Brand:</strong> {cfg.brandName}
            <br />
            <strong>Operator:</strong> {cfg.operatorName}
            <br />
            <strong>Privacy &amp; Data Deletion:</strong>{" "}
            {isValidContactEmail(cfg.privacyEmail) ? (
              <a
                className="legal-inline-link"
                href={`mailto:${cfg.privacyEmail}`}
              >
                {cfg.privacyEmail}
              </a>
            ) : (
              <code>{cfg.privacyEmail}</code>
            )}
            <br />
            <strong>Abuse &amp; Content Reports:</strong>{" "}
            {isValidContactEmail(cfg.abuseEmail) ? (
              <a
                className="legal-inline-link"
                href={`mailto:${cfg.abuseEmail}`}
              >
                {cfg.abuseEmail}
              </a>
            ) : (
              <code>{cfg.abuseEmail}</code>
            )}
          </p>

          {configIssues.length > 0 && (
            <div className="legal-notice" role="note" data-testid="legal-placeholder-warning">
              <strong>Pre-Launch Configuration Pending:</strong> Production
              release checks block launch until operator and dedicated contact
              environment variables are finalized:
              <ul>
                {configIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          <h2>Abuse Report &amp; Orphaned Highlight Removal</h2>
          <p>
            To report abusive Community content or request removal of an older
            published highlight whose browser deletion token was cleared (or to
            request minor-data removal), copy the details below and send them to{" "}
            <code>{cfg.abuseEmail}</code> or <code>{cfg.privacyEmail}</code>:
          </p>

          <div className="legal-report-box">
            <pre className="legal-report-text" data-testid="legal-report-template">
              {reportTemplate}
            </pre>
            <div>
              <button
                type="button"
                className="data-transfer-btn"
                onClick={() => void copyReportTemplate()}
              >
                {copiedReport ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedReport ? "Copied details" : "Copy report details"}</span>
              </button>
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
