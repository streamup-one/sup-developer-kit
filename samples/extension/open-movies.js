// A sample sUP extension: it answers for Blender Foundation's open movies.
//
// sUP runs extensions on its servers (never on the viewer's device) and calls
// getStreams with the title's TMDB id. Return a list of streams, or [] when
// you have nothing for that title. A real extension would look the title up
// on a site with fetch(); see docs/extensions.md for what's available.

const blender = "https://download.blender.org";

// TMDB id → the film's file. Elephants Dream and Sintel are CC BY, Tears of
// Steel CC BY 3.0; credit the Blender Foundation when you show them.
const films = {
  45745: { name: "Sintel", quality: "1080p", url: `${blender}/durian/movies/Sintel.2010.1080p.mkv` },
  133701: {
    name: "Tears of Steel", quality: "720p", url: `${blender}/demo/movies/ToS/tears_of_steel_720p.mov`,
    subtitles: [
      { id: "tos-en", lang: "eng", url: `${blender}/demo/movies/ToS/subtitles/TOS-en.srt` },
      { id: "tos-es", lang: "spa", url: `${blender}/demo/movies/ToS/subtitles/TOS-es.srt` },
    ],
  },
  9761: { name: "Elephants Dream", quality: "720p", url: `${blender}/ED/elephantsdream-720-h264-st-aac.mov` },
};

// tmdbId: a string. mediaType: "movie" or "tv". season and episode are
// numbers for "tv" and undefined for "movie".
async function getStreams(tmdbId, mediaType, season, episode) {
  const film = mediaType === "movie" ? films[tmdbId] : undefined;
  if (!film) return [];
  return [{
    name: "Open Movies",
    title: `${film.name} · ${film.quality}\nBlender Foundation`,
    quality: film.quality,
    url: film.url,
    behaviorHints: { bingeGroup: "open-movies", filename: film.url.split("/").pop() },
    ...(film.subtitles && { subtitles: film.subtitles }),
  }];
}

module.exports = { getStreams };
