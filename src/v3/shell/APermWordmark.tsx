/** The emblem supplies the first letter; the rest of the name is custom vector lettering. */
export function APermWordmark() {
  return (
    <svg className="v3-brand-wordmark" viewBox="0 0 116 36" fill="none" aria-hidden="true" focusable="false">
      <image href={`${import.meta.env.BASE_URL}aperm-mark.svg`} width="36" height="36" />
      <g fill="currentColor" transform="translate(3.8 1.8) scale(.9) translate(1 0) skewX(-6)">
        <path fillRule="evenodd" d="M41 7.5h10.4c5.31 0 8.3 2.89 8.3 7.39 0 4.56-3.11 7.54-8.26 7.54h-5.12v6.14H41Zm5.32 4.3v6.34h4.45c2.33 0 3.54-1.13 3.54-3.23 0-2.05-1.23-3.11-3.54-3.11Z"/>
        <path fillRule="evenodd" d="M67.1 12.8c4.78 0 7.81 3.07 7.81 8.14v1.15H64.07c.36 1.87 1.7 2.91 3.86 2.91 1.55 0 2.93-.48 4.05-1.37l2.09 2.9a10.2 10.2 0 0 1-6.61 2.39c-5.01 0-8.31-3.16-8.31-7.99 0-4.71 3.33-8.13 7.95-8.13Zm-3.07 6.35h5.99c-.24-1.72-1.3-2.65-2.95-2.65-1.6 0-2.74 1.01-3.04 2.65Z"/>
        <path d="M77.48 13.18h4.68v2.6c.92-1.78 2.48-2.98 4.62-2.98h1.08v4.44H86.5c-2.62 0-4.13 1.45-4.13 3.97v7.36h-4.89Z"/>
        <path d="M90 13.18h4.63v2.05c1.08-1.5 2.59-2.43 4.64-2.43 2.09 0 3.67.91 4.47 2.58 1.27-1.7 2.95-2.58 5.15-2.58 3.48 0 5.38 2.1 5.38 5.85v9.92h-4.9v-8.91c0-1.81-.76-2.72-2.19-2.72-1.63 0-2.59 1.16-2.59 3.05v8.58h-4.9v-8.91c0-1.81-.76-2.72-2.19-2.72-1.63 0-2.59 1.16-2.59 3.05v8.58H90Z"/>
      </g>
    </svg>
  );
}
