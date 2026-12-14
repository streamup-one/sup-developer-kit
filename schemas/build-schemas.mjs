// Writes the JSON Schemas in this folder. Edit here, then run
// node build-schemas.mjs. Each schema describes what sUP reads; the checker
// (../checker) also tests what a schema can't, such as live answers.
import { writeFile } from "node:fs/promises";

const id = name => `https://raw.githubusercontent.com/streamup-one/sup-developer-kit/main/schemas/${name}.schema.json`;
const https = { type: "string", format: "uri", pattern: "^https://" };
const link = { type: "string", format: "uri", pattern: "^https?://" };
const schema = (name, title, description, body) => ({ $schema: "https://json-schema.org/draft/2020-12/schema", $id: id(name), title, description, ...body });

const extra = {
  type: "object", required: ["name"],
  properties: {
    name: { type: "string", description: "sUP sends genre, skip, search and date. A catalog that requires any other extra can't be opened." },
    isRequired: { type: "boolean" },
    options: { type: "array", items: { type: "string" }, description: "For genre: the choices. A required genre needs at least one; sUP opens the first." },
    optionsLimit: { type: "integer", minimum: 1 },
  },
};
const catalog = {
  type: "object", required: ["type", "id"],
  properties: {
    type: { type: "string", description: "movie, series, or a live type: tv, sport, sports or events." },
    id: { type: "string", minLength: 1 },
    name: { type: "string" },
    extra: { type: "array", items: extra },
    extraSupported: { type: "array", items: { type: "string" }, description: "Older spelling of extra names." },
    extraRequired: { type: "array", items: { type: "string" }, description: "Older spelling of required extra names." },
  },
};
const resource = {
  oneOf: [
    { type: "string", enum: ["catalog", "meta", "stream", "subtitles", "addon_catalog"] },
    { type: "object", required: ["name"], properties: {
      name: { type: "string" },
      types: { type: "array", items: { type: "string" } },
      idPrefixes: { type: "array", items: { type: "string" }, description: "For playback sUP asks with IMDb ids (tt…) or, when only tmdb prefixes are listed, tmdb: ids." },
    } },
  ],
};

const schemas = {
  "addon-manifest": schema("addon-manifest", "Add-on manifest", "An add-on's manifest.json, as sUP reads it.", {
    type: "object", required: ["id", "version", "name", "types", "resources"],
    properties: {
      id: { type: "string", minLength: 1, description: "Reverse-domain id, unique to your add-on." },
      version: { type: "string", description: "Must be a string, such as \"1.0.0\"." },
      name: { type: "string", minLength: 1 },
      description: { type: "string" },
      logo: { ...https, description: "Shown beside your add-on; https." },
      background: https,
      types: { type: "array", items: { type: "string" } },
      resources: { type: "array", items: resource },
      idPrefixes: { type: "array", items: { type: "string" } },
      catalogs: { type: "array", items: catalog, maxItems: 250 },
      behaviorHints: { type: "object", properties: {
        configurable: { type: "boolean" },
        configurationRequired: { type: "boolean", description: "The add-on does nothing until set up (its /configure page)." },
        adult: { type: "boolean" },
        epgProvider: { type: "boolean", description: "Live catalogs that declare a date extra serve a programme guide." },
      } },
    },
  }),
  "addon-catalog": schema("addon-catalog", "Catalog answer", "The answer to /catalog/{type}/{id}.json (or …/{extras}.json).", {
    type: "object",
    properties: {
      metas: { type: "array", maxItems: 250, items: { type: "object", required: ["id", "type", "name"], properties: {
        id: { type: "string", description: "An IMDb id (tt…) lets sUP match the title everywhere." },
        type: { type: "string" }, name: { type: "string" },
        poster: https, background: https, logo: https,
        description: { type: "string" }, releaseInfo: { type: "string" }, genres: { type: "array", items: { type: "string" } },
      } } },
      metasDetailed: { type: "array", description: "Guide pages of live catalogs: channels with their programmes in videos.", items: { type: "object", required: ["id"], properties: {
        id: { type: "string" }, name: { type: "string" }, poster: link, logo: link, genres: { type: "array", items: { type: "string" } },
        videos: { type: "array", items: { type: "object", required: ["id", "startTime", "endTime"], properties: {
          id: { type: "string" }, title: { type: "string" }, name: { type: "string" },
          overview: { type: "string" }, description: { type: "string" },
          startTime: { type: "string", format: "date-time" }, endTime: { type: "string", format: "date-time", description: "Later than startTime." },
        } } },
      } } },
    },
  }),
  "addon-streams": schema("addon-streams", "Stream answer", "The answer to /stream/{type}/{id}.json. sUP plays https links to files and HLS; see docs/addons.md for what it leaves out.", {
    type: "object", required: ["streams"],
    properties: { streams: { type: "array", items: { type: "object", properties: {
      url: { ...https, description: "A direct https link: no port, no IP address, no user:password." },
      name: { type: "string", description: "Shown first. Don't start it with 🚫 ℹ ⚠ ❌ 🔄 ⛔ 🛑 📊: sUP reads those as notices, not files." },
      title: { type: "string" }, description: { type: "string" },
      behaviorHints: { type: "object", properties: {
        filename: { type: "string", maxLength: 600 },
        videoSize: { type: "integer", minimum: 1 },
        bingeGroup: { type: "string", maxLength: 200, description: "Keeps the next episode on the same source." },
        videoHash: { type: "string", pattern: "^[0-9a-fA-F]{16}$" },
        notWebReady: { type: "boolean" },
        proxyHeaders: { type: "object", properties: { request: { $ref: "#/$defs/headers" } } },
      } },
      headers: { $ref: "#/$defs/headers" },
      subtitles: { type: "array", maxItems: 20, items: { $ref: "#/$defs/subtitle" } },
    } } } },
    $defs: {
      headers: { type: "object", description: "Only these headers are allowed; any other drops the link.",
        propertyNames: { enum: ["referer", "origin", "user-agent", "accept", "accept-language", "sec-fetch-dest", "sec-fetch-mode", "sec-fetch-site", "dnt", "Referer", "Origin", "User-Agent", "Accept", "Accept-Language", "Sec-Fetch-Dest", "Sec-Fetch-Mode", "Sec-Fetch-Site", "DNT"] },
        additionalProperties: { type: "string", minLength: 1, maxLength: 1024 } },
      subtitle: { type: "object", required: ["url", "lang"], properties: { id: { type: "string" }, url: https, lang: { type: "string", minLength: 1, maxLength: 40 } } },
    },
  }),
  "addon-subtitles": schema("addon-subtitles", "Subtitles answer", "The answer to /subtitles/{type}/{id}.json.", {
    type: "object", required: ["subtitles"],
    properties: { subtitles: { type: "array", items: { type: "object", required: ["url"], properties: {
      id: { type: "string" }, url: { ...link, description: "https works everywhere; Android TV reads only https." },
      lang: { type: "string", description: "A language code such as eng or en." }, lang_code: { type: "string", description: "Read when lang is missing." },
    } } } },
  }),
  "badge-pack": schema("badge-pack", "Badge pack", "Quality badges: art drawn for releases whose name matches a pattern.", {
    type: "object", required: ["filters"],
    properties: {
      name: { type: "string", maxLength: 120 },
      groups: { type: "array", maxItems: 60, items: { type: "object", required: ["id"], properties: {
        id: { type: "string", maxLength: 80, description: "Decides the tint: resolution/video gold, codec green, audio/channel white, source blue, bit silver." },
        name: { type: "string", maxLength: 80 } } } },
      filters: { type: "array", minItems: 1, maxItems: 500, items: { type: "object", required: ["name", "pattern", "imageURL"], properties: {
        id: { type: "string" },
        groupId: { type: "string" },
        name: { type: "string", maxLength: 120 },
        pattern: { type: "string", minLength: 1, maxLength: 512, description: "ICU regular expression; start with (?i) to ignore case." },
        imageURL: { type: "string", description: "https PNG/JPEG/WebP, or data: art (SVG, PNG, JPEG, GIF, WebP up to 512 KB) when the pack is added by its link." },
        isEnabled: { type: "boolean", default: true },
      } } },
    },
  }),
  "rating-icon-pack": schema("rating-icon-pack", "Rating icon pack", "Icons sUP draws beside each rating. The name says which rating an icon is for.", {
    type: "object", required: ["icons"],
    properties: {
      name: { type: "string", maxLength: 120 },
      icons: { type: "array", minItems: 1, maxItems: 300, items: { type: "object", required: ["name", "url"], properties: {
        name: { type: "string", description: "Include a code: IM, RT, PC, MC, LB, TM, TR, AN, ML or RE, as in \"IMDb (IM)\"." },
        url: https,
      } } },
    },
  }),
  "poster-pack": schema("poster-pack", "Poster pack", "Posters (how sUP dresses its poster cards), added from a link. Each joins the viewer's saved posters.", {
    type: "object", required: ["format", "name", "posters"],
    properties: {
      format: { const: "sup.posters" },
      version: { const: 1 },
      id: { type: "string", minLength: 1, maxLength: 100, description: "Keep it stable: each poster's id comes from it and the poster's key, so adding the pack again changes its posters in place." },
      name: { type: "string", minLength: 1, maxLength: 40, description: "Shown beside each of the pack's posters." },
      author: { type: "string", maxLength: 60 },
      homepage: https,
      posters: { type: "array", minItems: 1, maxItems: 25, items: { type: "object", required: ["key", "look"], properties: {
        key: { type: "string", pattern: "^[A-Za-z0-9._-]{1,40}$", description: "Names the poster for good." },
        name: { type: "string", minLength: 1, maxLength: 40, description: "Without one, the pack's name." },
        look: { enum: ["portrait", "editorial", "square", "appleWide", "appleWideTrailer"] },
        style: { enum: ["pills", "infoBar", "edge"], default: "pills", description: "Edge needs a tall card: appleWide draws an Info Bar." },
        title: { enum: ["logo", "text", "hidden"], default: "logo" },
        artwork: { enum: ["original", "clean"], default: "original" },
        titlePlacement: { enum: ["onPoster", "underPoster"], description: "A text title's place. Leave it out to follow each device." },
        fields: { type: "array", uniqueItems: true, items: { enum: ["rating", "genre", "releaseDate", "language"] }, default: ["rating"] },
        ratings: { type: "array", minItems: 1, maxItems: 3, uniqueItems: true, default: ["tmdb"], items: { enum: ["tmdb", "imdb", "tomatoes",
          "tomatoesaudience", "metacritic", "metacriticuser", "trakt", "letterboxd", "rogerebert", "myanimelist", "average"] },
          description: "In order. A caption shows the first, an Info Bar all. Sites past TMDB need the viewer's MDBList connection; TMDB stands in until then." },
        showsWatchStatus: { type: "boolean", default: true },
        showsBadge: { type: "boolean", description: "The award and trending badge. Default: on for appleWideTrailer, off for the others." },
        showsStatus: { type: "boolean", description: "New episodes and release dates. Default: on for appleWideTrailer, off for the others." },
        frame: { enum: ["none", "hairline", "accent", "gold"], default: "none" },
        logoSize: { enum: ["small", "standard", "large"], default: "standard" },
        titleFont: { enum: ["system", "serif", "rounded", "condensed"], default: "system" },
        dimsWatched: { type: "boolean", default: false },
        colorsRatings: { type: "boolean", default: false },
        ratingTint: { enum: ["score", "artwork"], default: "score" },
        ratingMark: { enum: ["logo", "star"], default: "logo" },
        badgeStyle: { enum: ["ribbon", "tab"], default: "ribbon" },
        shade: { enum: ["black", "artwork"], default: "black" },
        alignment: { enum: ["standard", "centered"], default: "standard" },
      } } },
      looks: { type: "object", description: "The poster (by key) each look uses once the pack is added. Without it, every look the pack has posters for uses its first.",
        propertyNames: { enum: ["portrait", "editorial", "square", "appleWide", "appleWideTrailer"] },
        additionalProperties: { type: "string" } },
    },
  }),
  "skin-pack": schema("skin-pack", "Skin pack", "Player skins for Apple TV and Android TV: each picks one of the player's layouts and sets its accent, title type and shade.", {
    type: "object", required: ["format", "name", "skins"],
    properties: {
      format: { const: "sup.skins" },
      version: { const: 1 },
      id: { type: "string", minLength: 1, maxLength: 100, description: "Keep it stable: each skin's id comes from it and the skin's key, so adding the pack again changes its skins in place." },
      name: { type: "string", minLength: 1, maxLength: 40, description: "Shown beside each of the pack's skins." },
      author: { type: "string", maxLength: 60 },
      homepage: https,
      skins: { type: "array", minItems: 1, maxItems: 12, items: { type: "object", required: ["key", "layout"], properties: {
        key: { type: "string", pattern: "^[A-Za-z0-9._-]{1,40}$", description: "Names the skin for good." },
        name: { type: "string", minLength: 1, maxLength: 40, description: "Without one, the pack's name." },
        layout: { enum: ["filmstrip", "headliner", "matinee"] },
        accent: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$", description: "The progress bar, the playhead and anything switched on. It has to read on black (a contrast of 4.5 to 1); without one, the viewer's accent." },
        titleFont: { enum: ["system", "serif", "rounded", "condensed"], default: "system" },
        shade: { enum: ["light", "standard", "deep"], default: "standard" },
      } } },
    },
  }),
  "addon-submission": schema("addon-submission", "Add-on submission", "What a developer posts to an add-on repository (see addon-repository-bot). A bare manifest link works too.", {
    type: "object", required: ["manifestURL"],
    properties: {
      id: { type: "string", maxLength: 120 },
      manifestURL: { ...https, pattern: "^https://.+/manifest\\.json$" },
      name: { type: "string", maxLength: 120 },
      description: { type: "string", maxLength: 600 },
      author: { type: ["string", "null"], maxLength: 120 },
      tags: { type: "array", maxItems: 20, items: { type: "string", maxLength: 40 } },
      iconURL: { oneOf: [https, { type: "null" }] },
      sourceURL: { oneOf: [https, { type: "null" }] },
      setup: { oneOf: [{ type: "null" }, { type: "object", properties: {
        required: { type: "boolean", default: true },
        kind: { enum: ["configuration", "debrid"] },
        usesStreamUpDebrid: { type: "boolean", description: "The setup page takes the viewer's own debrid key, which sUP can fill in." },
        configurationURL: https,
      } }] },
    },
  }),
  "extension-repository": schema("extension-repository", "Extension repository", "A repository of JavaScript sources (the Nuvio repository format). sUP runs them on its servers, never on the device.", {
    type: "object", required: ["scrapers"],
    properties: {
      name: { type: "string" },
      scrapers: { type: "array", maxItems: 250, items: { type: "object", required: ["id", "filename"], properties: {
        id: { type: "string", maxLength: 140, description: "Keep it stable: a new id is a new source." },
        name: { type: "string", maxLength: 120 },
        filename: { type: "string", pattern: "\\.js$", description: "The script, relative to this file or an https link." },
        supportedTypes: { type: "array", items: { enum: ["movie", "movies", "film", "series", "tv", "show", "shows", "anime"] } },
        disabledPlatforms: { type: "array", items: { type: "string" } },
      } } },
    },
  }),
};

for (const [name, body] of Object.entries(schemas)) await writeFile(new URL(`./${name}.schema.json`, import.meta.url), `${JSON.stringify(body, null, 2)}\n`);
console.log(`Wrote ${Object.keys(schemas).length} schemas.`);
