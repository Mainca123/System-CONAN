import React from "react";

const paths = {
  book: <><path d="M12 6.5C9.8 4.3 6.2 3.7 3 4.6V19c3.2-.9 6.8-.3 9 1.8 2.2-2.1 5.8-2.7 9-1.8V4.6c-3.2-.9-6.8-.3-9 1.9Z"/><path d="M12 6.5v14.3M6 8.5c1.4-.1 2.6.2 3.5.6m5 .1c1-.5 2.3-.7 3.5-.6"/></>,
  bag: <><path d="M5 8h14l1.3 12H3.7L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
  back: <path d="M20 12H5m6 6-6-6 6-6"/>,
  external: <path d="M6 18 18 6M7 6h11v11"/>,
  down: <path d="M12 5v14m-6-6 6 6 6-6"/>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  search: <><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.4 15.4 4.1 4.1"/></>,
  user: <><circle cx="12" cy="7.4" r="3.5"/><path d="M5 21v-1.6a7 7 0 0 1 14 0V21"/></>,
  box: <><path d="m3.5 7.5 8.5-4 8.5 4V17L12 21l-8.5-4V7.5Z"/><path d="m3.5 7.5 8.5 4 8.5-4M12 11.5V21M8 5.4l8.5 4"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/></>,
  spark: <><path d="M12 2.5 14.4 9.6l7.1 2.4-7.1 2.4-2.4 7.1-2.4-7.1L2.5 12l7.1-2.4L12 2.5Zm6 2.5h3m-1.5-1.5v3"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  location: <><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
  check: <path d="m5 12 4.5 4.5L19 7"/>,
  refresh: <><path d="M20 10a8 8 0 1 0-1.9 7.4M20 4v6h-6"/></>,
  trash: <><path d="M4 6h16M9 6V3.5h6V6m3.5 0-1 14h-11l-1-14M10 10v6m4-6v6"/></>,
  send: <><path d="m21 3-6.8 18-3.4-8-7.8-3.3L21 3ZM11 13 21 3"/></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>,
  eyeOff: <><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.3 4.3M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/></>,
};

export default function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" focusable="false">
    {paths[name]}
  </svg>;
}
