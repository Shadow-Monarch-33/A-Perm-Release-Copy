import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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
  softRevision,
  onChanged,
  onDiscover,
  ...controls
}: {
  kind: ListKind;
  viewer: string | null;
  owner?: string;
  revision: number;
  softRevision: number;
  onChanged: () => void;
  onDiscover?: () => void;
} & SocialProps) {
  const inputNode = useRef<HTMLInputElement>(null);
  const listNode = useRef<HTMLUListElement>(null);
  function keys(e: KeyboardEvent<HTMLElement>) {
    if (
      kind !== "search" ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.nativeEvent.isComposing
    )
      return;
    if (e.key === "Escape") {
      if (e.target === inputNode.current) setInput("");
      inputNode.current?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    const links = Array.from(
      listNode.current?.querySelectorAll<HTMLAnchorElement>(
        "a.soc-person-link",
      ) ?? [],
    );
    if (!links.length) return;
    const index = links.indexOf(e.target as HTMLAnchorElement);
    if (e.target !== inputNode.current && index < 0) return;
    e.preventDefault();
    if (index === 0 && e.key === "ArrowUp") inputNode.current?.focus();
    else
      links[
        Math.max(
          0,
          Math.min(links.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)),
        )
      ]?.focus();
  }
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(input.trim());
      setPage(0);
    }, 220);
    return () => clearTimeout(t);
  }, [input]);
  const search = kind === "search";
  const dirty = search && input.trim() !== query;
  const short = search && input.trim().length < 2;
  const key = JSON.stringify([viewer, kind, owner, query, page, revision]);
  const [tick, setTick] = useState(0);
  const { data, error, retry } = useLoad(key, () =>
    search && query.length < 2
      ? Promise.resolve([])
      : socialApi.people(kind, query, page * 20, owner),
    softRevision + tick,
  );
  // Profile lists share their parent's refresh. Poll only a populated hub
  // list, without refreshing request counts or replacing the current rows.
  useEffect(() => {
    if (owner || !viewer || !data?.length || !["following", "followers", "friends", "search"].includes(kind)) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && navigator.onLine) setTick(n => n + 1);
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [data, kind, owner, viewer]);
  return (
    <div className="soc-people" data-testid="social-people" onKeyDown={keys}>
      {search && (
        <label className="soc-search">
          <Search size={18} />
          <input
            ref={inputNode}
            type="search"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            enterKeyHint="search"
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
          <strong>Who are you looking for?</strong>
          <span>Search by name or handle, starting with two characters.</span>
        </div>
      ) : dirty ? (
        <div className="soc-state" role="status">
          Searching…
        </div>
      ) : error || !data ? (
        <LoadState error={error} retry={retry} />
      ) : !data.length ? (
        <div className="soc-state">
          <UsersRound size={23} />
          <strong>{empty[kind]}</strong>
          {onDiscover && !search && (
            <button onClick={onDiscover}>Search by name or handle</button>
          )}
        </div>
      ) : (
        <ul
          className="soc-list"
          ref={listNode}
          aria-label={search ? "Search results" : "People"}
          data-testid="social-people-results"
        >
          {data.map((person) => (
            <li key={person.id} data-testid="social-person-row">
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
      {!dirty && !short && data && (
        <Pages page={page} onPage={setPage} hasNext={data.length === 20} />
      )}
    </div>
  );
}
