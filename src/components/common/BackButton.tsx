import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

/** Compact, accessible history navigation with a safe in-app fallback. */
export function BackButton({ fallbackTo }: { fallbackTo?: string }) {
  const navigate = useNavigate();
  const location = useLocation();

  const defaultFallback = location.pathname.startsWith("/operations/")
    ? "/operations"
    : location.pathname === "/playback"
      ? "/live-fleet"
      : "/dashboard";

  const goBack = () => {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === "number" && historyIndex > 0) navigate(-1);
    else navigate(fallbackTo ?? defaultFallback, { replace: true });
  };

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Go back to previous page"
      title="Go back"
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-navy-200 bg-white text-navy-700 transition-colors hover:border-electric-300 hover:bg-electric-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-500"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
    </button>
  );
}
