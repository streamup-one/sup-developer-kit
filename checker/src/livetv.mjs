// Live TV playlists (M3U) and guides (XMLTV), read the way sUP's apps read
// them.

const lines = text => String(text).replace(/^﻿/, "").split(/\r?\n/);

// key="value" or key=value attributes, keys lowercased.
export function extinfAttributes(line) {
  const attributes = {};
  for (const match of line.matchAll(/([\w-]+)=(?:"([^"]*)"|([^\s,"]+))/g)) attributes[match[1].toLowerCase()] = match[2] ?? match[3];
  return attributes;
}

// The channel name: the text after the first comma outside quotes.
export function extinfName(line) {
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    if (line[index] === '"') quoted = !quoted;
    else if (line[index] === "," && !quoted) return line.slice(index + 1).trim();
  }
  return "";
}


export function checkPlaylist(text) {
  const report = { kind: "live TV playlist", name: null, errors: [], warnings: [], parts: [], channels: [] };
  const all = lines(text);
  if (!all[0]?.trim().startsWith("#EXTM3U")) { report.errors.push("A playlist starts with #EXTM3U on its first line."); return report; }
  const header = extinfAttributes(all[0]);
  const guide = (header["x-tvg-url"] ?? header["url-tvg"])?.split(",")[0].trim();
  let pending = null;
  let skippedLinks = 0;
  const groups = new Set();
  for (const raw of all.slice(1)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      const attributes = extinfAttributes(line);
      pending = { name: extinfName(line) || attributes["tvg-name"] || "Channel", attributes };
    } else if (line.startsWith("#")) {
      continue;
    } else if (pending) {
      const [link] = line.split("|");
      if (!/^https?:\/\//i.test(link)) skippedLinks++;
      else {
        const group = pending.attributes["group-title"]?.split(";")[0].trim() || "Other";
        groups.add(group);
        report.channels.push({ name: pending.name, id: pending.attributes["tvg-id"] ?? null, group,
          logo: pending.attributes["tvg-logo"] ?? null, https: /^https:/i.test(link) });
      }
      pending = null;
    }
  }
  if (skippedLinks) report.warnings.push(`${skippedLinks} ${skippedLinks === 1 ? "channel isn't" : "channels aren't"} an http(s) link and ${skippedLinks === 1 ? "is" : "are"} skipped.`);
  if (!report.channels.length) { report.errors.push("No channels: each needs an #EXTINF line followed by its http(s) link."); return report; }
  const withoutID = report.channels.filter(channel => !channel.id).length;
  if (withoutID) report.warnings.push(`${withoutID} ${withoutID === 1 ? "channel has" : "channels have"} no tvg-id, so sUP matches the guide by name.`);
  const http = report.channels.filter(channel => !channel.https).length;
  if (http) report.warnings.push(`${http} ${http === 1 ? "channel uses" : "channels use"} plain http. Prefer https.`);
  if (!guide) report.warnings.push("No guide: add x-tvg-url=\"https://…\" to the #EXTM3U line, or viewers type one in.");
  report.parts.push({ verdict: "works", headline: "sUP can read it", notes: guide ? [`Guide: ${guide}`] : [],
    detail: `${report.channels.length} ${report.channels.length === 1 ? "channel" : "channels"} in ${groups.size} ${groups.size === 1 ? "group" : "groups"}.` });
  return report;
}

// XMLTV times: yyyyMMdd[HH[mm[ss]]] and an optional ±hhmm, ±hh:mm or ±hh.
export function xmltvTime(value) {
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?\s*(?:([+-])(\d{2}):?(\d{2})?)?$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const [, y, mo, d, h = "00", mi = "00", s = "00", sign, zh = "00", zm = "00"] = match;
  const offset = sign ? (sign === "-" ? -1 : 1) * (Number(zh) * 60 + Number(zm)) : 0;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)) - offset * 60_000;
}

const attribute = (tag, name) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag)?.slice(1).find(value => value !== undefined);

export function checkGuide(text, now = Date.now()) {
  const report = { kind: "live TV guide", name: null, errors: [], warnings: [], parts: [] };
  const source = String(text);
  if (!/<tv[\s>]/.test(source)) { report.errors.push("An XMLTV guide has a <tv> root. (A .gz guide must be unpacked to check it here.)"); return report; }
  const channels = new Map();
  for (const match of source.matchAll(/<channel\b([^>]*)>([\s\S]*?)<\/channel>/g)) {
    const id = attribute(match[1], "id");
    const names = [...match[2].matchAll(/<display-name\b[^>]*>([\s\S]*?)<\/display-name>/g)].map(name => name[1].trim());
    if (id) channels.set(id, names);
  }
  let programmes = 0, untitled = 0, badTimes = 0, unknownChannel = 0, inWindow = 0;
  for (const match of source.matchAll(/<programme\b([^>]*)>([\s\S]*?)<\/programme>/g)) {
    programmes++;
    const start = xmltvTime(attribute(match[1], "start"));
    const stopRaw = attribute(match[1], "stop");
    const stop = stopRaw === undefined ? (start === null ? null : start + 30 * 60_000) : xmltvTime(stopRaw);
    if (start === null || stop === null) badTimes++;
    else if (stop > now - 3 * 3_600_000 && start < now + 36 * 3_600_000) inWindow++;
    if (!/<title\b[^>]*>\s*\S[\s\S]*?<\/title>/.test(match[2])) untitled++;
    const channel = attribute(match[1], "channel");
    if (channel && !channels.has(channel)) unknownChannel++;
  }
  if (!programmes) { report.errors.push("No <programme> entries."); return report; }
  if (badTimes) report.warnings.push(`${badTimes} ${badTimes === 1 ? "programme has" : "programmes have"} a start or stop sUP can't read (yyyyMMddHHmmss ±hhmm).`);
  if (untitled) report.warnings.push(`${untitled} ${untitled === 1 ? "programme has" : "programmes have"} no <title> and ${untitled === 1 ? "is" : "are"} skipped.`);
  if (unknownChannel) report.warnings.push(`${unknownChannel} ${unknownChannel === 1 ? "programme is" : "programmes are"} for a channel with no <channel> entry; sUP can still match it by tvg-id.`);
  if (!inWindow) report.warnings.push("Nothing airs between 3 hours ago and 36 hours from now, so sUP would show an empty guide today.");
  report.parts.push({ verdict: "works", headline: "sUP can read it", notes: [],
    detail: `${channels.size} ${channels.size === 1 ? "channel" : "channels"}, ${programmes} ${programmes === 1 ? "programme" : "programmes"} (${inWindow} on now or soon).` });
  return report;
}
