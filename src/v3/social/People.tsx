import { useEffect, useState } from "react";
import { Search, UsersRound, ChevronLeft, ChevronRight } from "lucide-react";
import { socialApi, type ListKind } from "./socialApi";
import {
  LoadState,
  PersonName,
  RelationshipControls,
  useLoad,
  type SocialProps,
} from "./shared";
const empty: Record<ListKind, string> = {
  search: "No cubers match that search.",
  friends: "No friends yet.",
  following: "Not following anyone yet.",
  followers: "No followers yet.",
  incoming_friends: "No incoming friend requests.",
  outgoing_friends: "No sent friend requests.",
  incoming_follows: "No pending followers.",
  outgoing_follows: "No pending follow requests.",
  blocked: "No blocked cubers.",
};
export function Pages({
  page,
  hasNext,
  onPage,
}: {
  page: number;
  hasNext: boolean;
  onPage: (n: number) => void;
}) {
  return page > 0 || hasNext ? (
    <nav className="soc-pages" aria-label="Result pages">
      <button disabled={page === 0} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={15} />
        Previous
      </button>
      <span>Page {page + 1}</span>
      <button disabled={!hasNext} onClick={() => onPage(page + 1)}>
        Next
        <ChevronRight size={15} />
      </button>
    </nav>
  ) : null;
}
export function People({
  kind,
  viewer,
  owner,
  revision,
  onChanged,
  onDiscover,
  ...controls
}: {
  kind: ListKind;
  viewer: string | null;
  owner?: string;
  revision: number;
  onChanged: () => void;
  onDiscover?: () => void;
} & SocialProps) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(input.trim());
      setPage(0);
    }, 320);
    return () => clearTimeout(t);
  }, [input]);
  const search = kind === "search";
  const short = search && query.length < 2;
  const key = JSON.stringify([viewer, kind, owner, query, page, revision]);
  const { data, error, retry } = useLoad(key, () =>
    short
      ? Promise.resolve([])
      : socialApi.people(kind, query, page * 20, owner),
  );
  return (
    <div className="soc-people">
      {search && (
        <label className="soc-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Name or @handle"
            aria-label="Search cubers"
            maxLength={60}
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/^@/, ""))}
          />
        </label>
      )}
      {short ? (
        <div className="soc-state">
          <Search size={22} />
          <span>Enter at least two characters to find a cuber.</span>
        </div>
      ) : error || !data ? (
        <LoadState error={error} retry={retry} />
      ) : !data.length ? (
        <div className="soc-state">
          <UsersRound size={23} />
          <strong>{empty[kind]}</strong>
          {onDiscover && !search && (
            <button onClick={onDiscover}>Find cubers</button>
          )}
        </div>
      ) : (
        <ul className="soc-list">
          {data.map((person) => (
            <li key={person.id}>
              <PersonName
                person={person}
                viewer={viewer}
                linked={kind !== "blocked"}
              />
              <RelationshipControls
                person={person}
                viewer={viewer}
                refresh={onChanged}
                kind={owner ? undefined : kind}
                {...controls}
              />
            </li>
          ))}
        </ul>
      )}
      {data && (
        <Pages page={page} onPage={setPage} hasNext={data.length === 20} />
      )}
    </div>
  );
}
