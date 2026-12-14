// sup-check: checks things made for sUP the way sUP reads them. Everything
// here runs in Node and in browsers; node-network.mjs adds the DNS check
// that only Node can do.
export { checkAddon, overall, manifestParts, manifestWarnings, isBrowsable } from "./addon.mjs";
export { playableRows, streamVerdict, isNoticeRow, checkTitles } from "./streams.mjs";
export { httpsURL, linkProblem, manifestURL } from "./links.mjs";
export { checkBadgePack, checkIconPack, iconCode, imageLink, inlineImage, testablePattern, sampleNames } from "./packs.mjs";
export { checkPosterPack, posterLooks, posterValues, posterFields, posterRatings } from "./posters.mjs";
export { checkSkinPack, contrastOnBlack, skinLayouts, skinValues } from "./skins.mjs";
export { checkSubmission, isManifest } from "./submission.mjs";
export { checkPlaylist, checkGuide, xmltvTime } from "./livetv.mjs";
