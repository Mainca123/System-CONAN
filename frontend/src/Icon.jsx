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
  megaphone: <><path d="M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2Z"/><path d="M16 9a5 5 0 0 1 0 6M19 6.5a8.5 8.5 0 0 1 0 11"/></>,
  ticket: <><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a1.5 1.5 0 0 0 0 3V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a1.5 1.5 0 0 0 0-3V8Z"/><path d="M10 6v12"/></>,
  receipt: <><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3Z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4.5"/></>,
  returnBox: <><path d="M3 10h11a5 5 0 0 1 0 10H9"/><path d="m7 6-4 4 4 4"/></>,
  chart: <><path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  edit: <><path d="M12 20h9"/><path d="m16.5 3.5 4 4L8 20l-5 1 1-5L16.5 3.5Z"/></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></>,
  tag: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a2 2 0 0 1 0 .8Z"/><circle cx="7.5" cy="8.5" r="1.2"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></>,
};

export default function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" focusable="false">
    {paths[name]}
  </svg>;
}
