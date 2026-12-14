import { films } from "./films.mjs";

// Every answer this add-on gives, by path. The same answers are served live
// by server.mjs and written out as plain files by build.mjs.

export const manifest = {
  id: "community.sup-sample.open-movies",
  version: "1.0.0",
  name: "Open Movies (sample)",
  description: "Blender Foundation's open movies, free to watch and share. A sample add-on from the sUP Developer Kit.",
  types: ["movie"],
  // The catalog lists the films; the stream resource plays them. Its
  // idPrefixes say it only answers IMDb ids, so sUP doesn't ask it about
  // anything else.
  resources: ["catalog", { name: "stream", types: ["movie"], idPrefixes: ["tt"] }],
  catalogs: [{ type: "movie", id: "open-movies", name: "Open Movies" }],
  behaviorHints: { configurable: false, configurationRequired: false },
};

const preview = film => ({
  id: film.id, type: "movie", name: film.name, poster: film.poster, background: film.background,
  description: film.description, releaseInfo: String(film.year),
});

// One playable row per film. `title` carries the quality, which sUP reads for
// its badges; `bingeGroup` keeps a viewer on the same source; `filename`
// helps subtitle add-ons match the file.
const streams = film => [{
  name: "Open Movies",
  title: `${film.name} · ${film.file.quality} ${film.file.container}\n${film.license}, Blender Foundation`,
  url: film.file.url,
  behaviorHints: { bingeGroup: "sup-sample-open-movies", filename: film.file.url.split("/").pop() },
  ...(film.subtitles && { subtitles: film.subtitles }),
}];

export function routes() {
  return {
    "/manifest.json": manifest,
    "/catalog/movie/open-movies.json": { metas: films.map(preview) },
    ...Object.fromEntries(films.map(film => [`/stream/movie/${film.id}.json`, { streams: streams(film) }])),
  };
}

// The answer for a request path, or null. Unknown titles get an empty list,
// as the add-on protocol expects, rather than an error.
export function answer(path) {
  const known = routes()[path];
  if (known) return known;
  if (/^\/stream\/(?:movie|series)\/[^/]+\.json$/.test(path)) return { streams: [] };
  return null;
}
