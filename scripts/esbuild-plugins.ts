// Passed to `email build`/`email dev` via --esbuild-plugins. Applied only
// when react-email's preview app bundles our *.tsx templates for its own
// Next.js process — never when scripts/export-emails.ts or anything else
// imports them.
//
// Every template imports 'web-streams-polyfill/polyfill' for its side
// effect of installing Web Streams globals (see CONTRIBUTING.md). Inside
// the preview app's single Next.js process, that clobbers the native
// ReadableStream Next's own Turbopack prerendering and `fetch()` rely on:
// whichever template's module happens to load first in a given worker
// corrupts the process for the rest of it, surfacing as a one-time
// `ReadableStream.prototype.pipeTo` error page in `pnpm dev`, and as a
// fatal "Cannot `asStream()` on a ReactServerPrerenderResult that has
// already been consumed" prerender failure in `pnpm build` (issue #123).
//
// Stubbing the import to a no-op only for this bundling context removes
// the conflict at its source, rather than working around its symptoms.
export default [
  {
    name: 'stub-web-streams-polyfill',
    setup(build: {
      onResolve: (
        options: { filter: RegExp },
        callback: (args: { path: string }) => { path: string; namespace: string },
      ) => void;
      onLoad: (
        options: { filter: RegExp; namespace: string },
        callback: () => { contents: string; loader: string },
      ) => void;
    }) {
      build.onResolve(
        { filter: /^web-streams-polyfill\/polyfill$/ },
        (args) => ({ path: args.path, namespace: 'stub-web-streams-polyfill' }),
      );
      build.onLoad(
        { filter: /.*/, namespace: 'stub-web-streams-polyfill' },
        () => ({ contents: '', loader: 'js' }),
      );
    },
  },
];
