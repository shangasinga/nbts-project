import { createRoot } from "react-dom/client";
import "./index.css";

const root = createRoot(document.getElementById("root")!);

const required = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_APP_ID",
] as const;
const missing = required.filter((k) => !import.meta.env[k]);

if (missing.length > 0) {
  // Show the problem on screen instead of a blank page.
  root.render(
    <div className="mx-auto mt-10 max-w-lg space-y-3 p-4">
      <h1 className="text-xl font-semibold text-red-700">Firebase config missing</h1>
      <p>
        Copy <code>.env.example</code> to <code>.env.local</code> (next to <code>package.json</code>), fill in the
        values from Firebase console → Project settings → Your apps, then restart <code>npm run dev</code>.
      </p>
      <p className="text-sm text-slate-600">Missing: {missing.join(", ")}</p>
    </div>,
  );
} else {
  // Load Firebase and the app only once the config is present.
  import("./root")
    .then(({ AppRoot }) => root.render(<AppRoot />))
    .catch((e: unknown) =>
      root.render(
        <div className="mx-auto mt-10 max-w-lg space-y-3 p-4">
          <h1 className="text-xl font-semibold text-red-700">The app failed to start</h1>
          <pre className="whitespace-pre-wrap rounded bg-slate-100 p-3 text-sm">{String(e)}</pre>
          <p className="text-sm text-slate-600">
            Try: <code>rm -rf node_modules package-lock.json &amp;&amp; npm install &amp;&amp; npm run dev -- --force</code>
          </p>
        </div>,
      ),
    );
}
