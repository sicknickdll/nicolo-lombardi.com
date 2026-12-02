// One-time: connects Music Corner (/archive/music-corner/) to your Spotify account.
//
//   1. developer.spotify.com/dashboard → Create app. Redirect URI: http://127.0.0.1:8888/callback
//      (tick "Web API"). Copy the Client ID and Client secret.
//   2. node tools/spotify-connect.mjs    (it asks for the Client ID, then the secret, hidden)
//   3. Open the link it prints, log in, press Agree.
//
// It saves the three keys in .env.spotify (never committed: it is in .gitignore) for
// `node tools/spotify.mjs`. It never prints the secret or the refresh token: the GitHub
// repository secrets for the weekly update (.github/workflows/spotify.yml) are copied from
// .env.spotify (see the README). Run it in a plain terminal, not inside an AI chat session.
// The permissions asked are read-only: "user-top-read" (your most played tracks and artists, for
// the albums) and "user-read-currently-playing" + "user-read-recently-played" (what is playing now
// or was last played, for the now-playing disc). Nothing is ever posted or changed.
import { createServer } from "node:http";
import { createInterface } from "node:readline";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Asks on the terminal; hidden: nothing is echoed (so the secret never shows on screen or in the
// shell history, as it would as an argument).
let rl = null;
function ask(question, hidden = false) {
  if (!rl) {
    rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
    rl.on("close", () => (rl.closed = true));
    rl.on("SIGINT", () => process.exit(130));
  }
  if (rl.closed) return Promise.resolve("");
  return new Promise((ok) => {
    rl._writeToOutput = hidden ? (s) => s.includes(question) && rl.output.write(question) : (s) => rl.output.write(s);
    rl.once("close", () => ok(""));
    rl.question(question, (answer) => {
      if (hidden) process.stdout.write("\n");
      ok(answer.trim());
    });
  });
}
const args = process.argv.slice(2);
const id = args[0] || process.env.SPOTIFY_CLIENT_ID || (await ask("Client ID: "));
const secret = args[1] || process.env.SPOTIFY_CLIENT_SECRET || (await ask("Client secret (hidden): ", true));
rl?.close();
if (!id || !secret) {
  console.error("Needs the Client ID and Client secret of your Spotify app (developer.spotify.com/dashboard).");
  process.exit(1);
}
const PORT = 8888;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const state = randomBytes(12).toString("hex");
const auth = new URL("https://accounts.spotify.com/authorize");
auth.search = new URLSearchParams({ client_id: id, response_type: "code", redirect_uri: REDIRECT, scope: "user-top-read user-read-currently-playing user-read-recently-played", state, show_dialog: "true" });

const page = (title, text) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="background:#000;color:#ddd;font:15px/1.5 system-ui;display:grid;place-items:center;height:100vh;margin:0"><div style="max-width:30em;text-align:center"><h1 style="font-weight:500;font-size:20px">${title}</h1><p>${text}</p></div>`;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT);
  if (url.pathname !== "/callback") return res.writeHead(404).end();
  const done = (ok, title, text) => {
    res.writeHead(ok ? 200 : 400, { "content-type": "text/html; charset=utf-8" }).end(page(title, text));
    server.close();
    if (!ok) process.exitCode = 1;
  };
  if (url.searchParams.get("state") !== state) return done(false, "Something went wrong", "The answer didn't match the request. Run the script again.");
  if (url.searchParams.get("error")) return done(false, "Not connected", `Spotify said: ${url.searchParams.get("error")}.`);
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64") },
    body: new URLSearchParams({ grant_type: "authorization_code", code: url.searchParams.get("code"), redirect_uri: REDIRECT }),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok || !json.refresh_token) {
    console.error("Spotify refused the code:", json);
    return done(false, "Not connected", "Spotify refused the code. Check the client secret and the redirect URI, then run the script again.");
  }
  writeFileSync(
    join(root, ".env.spotify"),
    `SPOTIFY_CLIENT_ID=${id}\nSPOTIFY_CLIENT_SECRET=${secret}\nSPOTIFY_REFRESH_TOKEN=${json.refresh_token}\n`,
    { mode: 0o600 },
  );
  done(true, "Connected", "You can close this tab and go back to the terminal.");
  console.log(`
Connected. The three keys are saved in .env.spotify (not committed, not shown here).

Now:
  • node tools/spotify.mjs && node tools/build.mjs     fetch your albums now, rebuild the site
  • For the weekly update, copy them to GitHub without showing them (needs the gh CLI):

      set -a; . ./.env.spotify; set +a
      for k in SPOTIFY_CLIENT_ID SPOTIFY_CLIENT_SECRET SPOTIFY_REFRESH_TOKEN; do printenv $k | gh secret set $k; done

    or add them by hand (Settings → Secrets and variables → Actions), each value from .env.spotify.
`);
});
server.listen(PORT, "127.0.0.1", () => {
  console.log(`\nOpen this link, log in to Spotify and press Agree:\n\n  ${auth}\n\n(waiting on ${REDIRECT} …)`);
});
