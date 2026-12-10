import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed/i;
const RELOAD_FLAG = 'vg_chunk_reload';

class Boundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info?.componentStack);
    // After a new deploy, old lazy-route chunk names 404. Reload once to pick up the new build.
    if (CHUNK_ERROR.test(String(error?.message || error))) {
      try {
        const last = Number(sessionStorage.getItem(RELOAD_FLAG) || 0);
        if (Date.now() - last > 30000) {
          sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
          window.location.reload();
        }
      } catch {
        /* storage unavailable: fall through to the friendly message */
      }
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section
        role="alert"
        className="min-h-[70vh] flex flex-col items-center justify-center text-center px-6 pt-40 pb-24 bg-black text-white"
      >
        <p className="text-sm uppercase tracking-[0.3em] text-purple-400 mb-4">Feedback overload</p>
        <h1 className="text-3xl md:text-5xl font-extrabold text-green-400 mb-4">Something blew a fuse.</h1>
        <p className="max-w-md text-gray-300 mb-8">
          This page hit a wrong note. Try reloading. If it keeps happening, head back home and pick another track.
        </p>
        <div className="flex flex-wrap gap-4 justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-green-500 hover:bg-green-400 text-black font-bold px-6 py-3 rounded-full"
          >
            Reload the page
          </button>
          <Link
            to="/"
            className="border border-purple-500 hover:bg-purple-800 text-white font-bold px-6 py-3 rounded-full"
          >
            Back to home
          </Link>
        </div>
      </section>
    );
  }
}

/** Route-level error boundary; clears itself when the user navigates elsewhere. */
export default function ErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}
