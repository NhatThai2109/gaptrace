// Single-color interface glyphs. The parent control supplies the accessible name.
const circle = "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z";
const paths = {
  CircleHelp: `${circle}M9 9a3 3 0 1 1 4.3 2.7Q12 12.4 12 14m0 3v.1`,
  CircleAlert: `${circle}M12 7v6m0 4v.1`,
  CheckCircle2: `${circle}M7 12l3 3 7-7`,
  X: "M6 6l12 12M6 18 18 6",
  Download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  ArrowRight: "M3 12h18m-7-7 7 7-7 7",
  ArrowLeft: "M21 12H3m7-7-7 7 7 7",
  ChevronRight: "M9 5l7 7-7 7",
  ArrowLeftRight: "M3 7h18l-4-4m4 14H3l4 4",
  ShieldCheck: "M12 2Q8 5 3 5v6q0 7 9 11 9-4 9-11V5q-5 0-9-3ZM8 12l3 3 5-6",
  LockKeyhole: "M5 10h14q1 0 1 1v9q0 1-1 1H5q-1 0-1-1v-9q0-1 1-1M7 10V7a5 5 0 0 1 10 0v3m-5 4v3",
  ClipboardPaste: "M8 4H5q-2 0-2 2v13q0 2 2 2h2M8 3h8v4H8zM16 4h2q2 0 2 2v1m-9 4h10v11H11z",
  Play: "M6 4q0-2 2-1l13 8q1 1 0 2L8 21q-2 1-2-1Z",
  FileSpreadsheet: "M5 2h10l5 5v15H5ZM15 2v6h5M8 12h9M8 16h9m-5-4v7",
  AlertTriangle: "M12 2 1 21h22L12 2Zm0 7v5m0 3v.2",
  Settings2:
    "M3 7h4m6 0h8M7 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM3 17h9m6 0h3m-9 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z",
  LoaderCircle: "M12 2a10 10 0 1 1-10 10",
  RotateCcw: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
};
export function Icon({ name, className }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
