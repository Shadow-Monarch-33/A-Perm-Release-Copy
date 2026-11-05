import { ChevronRight, ArrowLeft, ArrowUpRight } from "lucide-react";
import { methods } from "../data/methods";
import { families } from "../data/families";
import type { SolvingMethod } from "../types";
export function MethodExplorer({
  query,
  selected,
  select,
  openFamily,
}: {
  query: string;
  selected: string | null;
  select: (id: string | null) => void;
  openFamily: (id: string, variant?: "full" | "two") => void;
}) {
  const method = methods.find((m) => m.id === selected);
  if (method)
    return (
      <MethodDetail
        method={method}
        back={() => select(null)}
        openFamily={openFamily}
      />
    );
  const matches = methods.filter((m) =>
    [
      m.name,
      ...m.aliases,
      ...(m.variantFamilyIds ?? []),
      m.description,
      ...m.stages.flatMap((s) => [s.name, s.description, ...s.familyIds]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="library-section-heading">
        <h2>Choose your approach</h2>
        <span>{matches.length} documented methods</span>
      </div>
      {matches.length === 0 ? (
        <p className="library-empty">
          No methods match “{query}”. Try a method, stage or family name.
        </p>
      ) : (
        <div className="method-columns">
          {(["Common", "Alternative", "Advanced & experimental"] as const)
            .filter((category) => matches.some((m) => m.category === category))
            .map((category) => (
              <section className="method-group" key={category}>
                <h3>{category}</h3>
                <div>
                  {matches
                    .filter((m) => m.category === category)
                    .map((m) => (
                      <button
                        key={m.id}
                        className="method-row"
                        onClick={() => select(m.id)}
                      >
                        <span>
                          <strong>{m.name}</strong>
                          <span>{m.description}</span>
                        </span>
                        <ChevronRight size={17} />
                      </button>
                    ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </>
  );
}
function MethodDetail({
  method,
  back,
  openFamily,
}: {
  method: SolvingMethod;
  back: () => void;
  openFamily: (id: string, variant?: "full" | "two") => void;
}) {
  return (
    <article className="method-detail">
      <button className="text-button back-control" onClick={back}>
        <ArrowLeft size={16} />
        All methods
      </button>
      <div className="method-intro">
        <h2>{method.name}</h2>
        {method.aliases.length > 0 && (
          <span className="method-aliases">
            Also known as {method.aliases.join(" · ")}
          </span>
        )}
        <p>{method.description}</p>
        {method.note && <p className="method-note">{method.note}</p>}
      </div>
      <div className="method-detail-layout">
        <section>
          <h3>Solving stages</h3>
          <ol className="stage-list">
            {method.stages.map((s) => (
              <li key={s.id}>
                <div className="stage-title">
                  <h4>{s.name}</h4>
                  <span>{s.approach}</span>
                </div>
                <p>{s.description}</p>
                {s.familyIds.length > 0 && (
                  <div className="stage-families">
                    {s.familyIds.map((id) => {
                      const f = families.find((f) => f.id === id)!;
                      return (
                        <span key={id}>
                        <button
                          className="text-button"
                          key={id}
                          onClick={() => openFamily(id)}
                        >
                          {f.name}
                          <span>
                            {f.availability === "available"
                              ? `${f.caseIds.length} cases`
                              : "Overview only"}
                          </span>
                          <ChevronRight size={13} />
                        </button>
                        {method.id === "cfop" && (id === "oll" || id === "pll") && <button className="text-button" onClick={()=>openFamily(id,"two")}>2-Look {f.name}<ChevronRight size={13}/></button>}
                        </span>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
        <aside className="method-resources">
          <h3>Variants & routes</h3>
          <ul>
            {method.variants.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
          <h3>References</h3>
          {method.references.map((r) => (
            <a key={r.url} href={r.url} target="_blank" rel="noreferrer">
              {r.title} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
          <p>
            Method and stage descriptions are documented. PLL and OLL include
            verified case data and playback.
          </p>
        </aside>
      </div>
    </article>
  );
}
