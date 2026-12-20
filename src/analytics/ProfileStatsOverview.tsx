import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export function ProfileStatsOverview({ primary, details, recap }: {
  primary: readonly { label: string; value: string }[];
  details: readonly (readonly [string, string])[];
  recap?: ReactNode;
}) {
  return (
    <section className="profile-analytics-overview" aria-label="Summary statistics">
      <dl className="profile-analytics-essentials" data-testid="profile-analytics-essentials">
        {primary.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details className="profile-analytics-more">
        <summary>
          More stats <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <div className="profile-analytics-more-body">
          <dl className="profile-analytics-detail-list">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {recap}
        </div>
      </details>
    </section>
  );
}
