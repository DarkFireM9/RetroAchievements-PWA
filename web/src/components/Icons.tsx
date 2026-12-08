import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P): P => ({ width: 24, height: 24, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true, ...p });

export const StarIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" />
  </svg>
);

export const ListIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="5" width="2.5" height="2.5" rx="1" />
    <rect x="3" y="10.75" width="2.5" height="2.5" rx="1" />
    <rect x="3" y="16.5" width="2.5" height="2.5" rx="1" />
    <rect x="8" y="5" width="13" height="2.5" rx="1.25" />
    <rect x="8" y="10.75" width="13" height="2.5" rx="1.25" />
    <rect x="8" y="16.5" width="13" height="2.5" rx="1.25" />
  </svg>
);

export const UserIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="7.5" r="4.5" />
    <path d="M3.5 21c0-4.4 3.8-7.5 8.5-7.5s8.5 3.1 8.5 7.5z" />
  </svg>
);

export const EyeIcon = (p: P) => (
  <svg {...base({ fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", ...p })}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const EyeOffIcon = (p: P) => (
  <svg {...base({ fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", ...p })}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    <path d="M3 3l18 18" />
  </svg>
);

export const ChevronIcon = (p: P) => (
  <svg {...base({ fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round", ...p })}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/** Logo propio: trofeo pixel-art. */
export const LogoIcon = (p: P) => (
  <svg {...base({ viewBox: "0 0 16 16", shapeRendering: "crispEdges", ...p })}>
    <path d="M3 2h10v1h2v4h-1v1h-2v1h-1v1H9v2h2v2H5v-2h2v-2H5V9H4V8H2V7H1V3h2zM2 4v2h1V4zm11 0v2h1V4z" />
  </svg>
);
