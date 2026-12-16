import { useEffect, useRef } from "react";
import { Link } from "react-router";
import "./routeProblem.css";

/** Keep routing errors navigable without showing stack traces or clearing data. */
export function RouteProblem({ missing = false }: { missing?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const title = missing ? "Page not found" : "This screen couldn’t open";
  useEffect(() => {
    document.title = `A Perm · ${title}`;
    heading.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <main className="aperm-problem" aria-labelledby="route-problem-title">
      <section>
        <p className="aperm-problem-brand">A Perm</p>
        <h1 id="route-problem-title" tabIndex={-1} ref={heading}>{title}</h1>
        <p>{missing
          ? "This link doesn’t go to an A Perm screen. You can still open the timer."
          : "Refresh to try this screen again, or return to the timer."}</p>
        <div className="aperm-problem-actions">
          {!missing && <button type="button" onClick={() => window.location.reload()}>Refresh page</button>}
          <Link to="/solve" replace>Go to Solve</Link>
        </div>
      </section>
    </main>
  );
}
