import type { ReactNode } from "react";

export function CollectionBrowser({
  toolbar,
  practiceAction,
  statusMessage,
  emptyState,
  children,
}: {
  toolbar: ReactNode;
  practiceAction?: ReactNode;
  statusMessage?: ReactNode;
  emptyState?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="collection-browser">
      {toolbar}
      {practiceAction}
      {statusMessage}
      {children}
      {emptyState}
    </div>
  );
}
