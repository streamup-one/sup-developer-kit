// The films this sample serves: Blender Foundation's open movies, which
// anyone may watch and share under Creative Commons Attribution licenses.
// Posters come from TMDB.

const blender = "https://download.blender.org";
const tmdb = "https://image.tmdb.org/t/p";
const tearsSubtitles = [["en", "eng"], ["es", "spa"], ["fr-orig", "fre"], ["de", "ger"], ["it", "ita"], ["nl", "dut"]]
  .map(([file, lang]) => ({ id: `tos-${file}`, lang, url: `${blender}/demo/movies/ToS/subtitles/TOS-${file}.srt` }));

export const films = [
  {
    id: "tt1727587", name: "Sintel", year: 2010, license: "CC BY 3.0",
    description: "A young woman searches a harsh world for the baby dragon she rescued and lost.",
    poster: `${tmdb}/w500/l98Zns4oQe1BSvbF4hJ8oL6VSf0.jpg`, background: `${tmdb}/original/msqeiEyIRpPAtrCeRGFNZQ9tkJL.jpg`,
    file: { url: `${blender}/durian/movies/Sintel.2010.1080p.mkv`, quality: "1080p", container: "MKV" },
  },
  {
    id: "tt2285752", name: "Tears of Steel", year: 2012, license: "CC BY 3.0",
    description: "Scientists in Amsterdam restage a moment from the past to stop an army of robots.",
    poster: `${tmdb}/w500/8qy3jRmaHR7f8VZh3iXCqCWfFsH.jpg`, background: `${tmdb}/original/fOy6SL5Zs2PFcNXwqEPIDPrLB1q.jpg`,
    file: { url: `${blender}/demo/movies/ToS/tears_of_steel_720p.mov`, quality: "720p", container: "MOV" },
    subtitles: tearsSubtitles,
  },
  {
    id: "tt0807840", name: "Elephants Dream", year: 2006, license: "CC BY 2.5",
    description: "Two travellers wander an endless, strange machine that may exist only in their minds.",
    poster: `${tmdb}/w500/9zROtU9TkpZQrOuEaMAp68FOWLK.jpg`, background: `${tmdb}/original/9bJDwuhza19HQcYA99FeslLYmUm.jpg`,
    file: { url: `${blender}/ED/elephantsdream-720-h264-st-aac.mov`, quality: "720p", container: "MOV" },
  },
];
