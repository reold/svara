
import { dataFetch, PROXY_URL } from "./services.svelte";
import type { TrackT } from "./player.svelte";
import { AudioQuality } from "./library/constants";
import { lazyProp } from "./utils.svelte";
import { decodeHtml } from "./lib/text";

const BaseSource = {
  host: "" as string,
  headers: {},
  query: async (query: string, opt: { kind: "track" | "playlist" }) => {},
  getDownloadableURL: async (track: {}) => {},
  getStreamURL: async (track: {}) => {},
  helpers: {},
};

// JioSaavn as Source
const JioSaavnSource = Object.create(BaseSource);

JioSaavnSource.host = `${PROXY_URL}${encodeURIComponent(
  "https://www.jiosaavn.com/api.php",
)}`;

JioSaavnSource.headers = {
  Host: "www.saavn.com",
  Accept: "*/*",
  "User-Agent": "Saavn (iPhone)",
  "Accept-Language": "en-IN;q=1.0, ml-IN;q=0.9, hi-IN;q=0.8",
  "Accept-Encoding": "br;q=1.0, gzip;q=0.9, deflate;q=0.8",
  Connection: "keep-alive",
  Cookie: {
    ssid: "did_v1_79D9162F-4F77-4B42-8D86-5EC214467860.1741341828.67317",
    _pl: "iphoneapp-",
  },
  // "ssid=did_v1_79D9162F-4F77-4B42-8D86-5EC214467860.1741341828.67317; _pl=iphoneapp-",
  // "ssid=did_v1_79D9162F-4F77-4B42-8D86-5EC214467860.1741341828.673173; _pl=iphoneapp-",
};

let forgePromise: Promise<any> | null = null;
const getForge = () => (forgePromise ??= import("node-forge").then((m) => m.default));

JioSaavnSource.helpers.decryptURL = async (
  encryptedMediaUrl: string,
): Promise<{ quality: string; url: string }[]> => {
  if (!encryptedMediaUrl) return [];

  const crypto = await getForge();
  const key = "38346591";
  const iv = "00000000";
  const encrypted = crypto.util.decode64(encryptedMediaUrl);
  const decipher = crypto.cipher.createDecipher(
    "DES-ECB",
    crypto.util.createBuffer(key),
  );

  decipher.start({ iv: crypto.util.createBuffer(iv) });
  decipher.update(crypto.util.createBuffer(encrypted));
  decipher.finish();

  const decryptedLink = decipher.output.getBytes();
  return [
    { quality: AudioQuality.Q12, url: decryptedLink.replace("_96", "_12") },
    { quality: AudioQuality.Q48, url: decryptedLink.replace("_96", "_48") },
    { quality: AudioQuality.Q96, url: decryptedLink },
    { quality: AudioQuality.Q160, url: decryptedLink.replace("_96", "_160") },
    { quality: AudioQuality.Q320, url: decryptedLink.replace("_96", "_320") },
  ];
};

JioSaavnSource.helpers.toTrackT = async (
  track: any,
): Promise<TrackT | undefined> => {
  const mediaURLs = await JioSaavnSource.getDownloadableURLs(track);

  if (mediaURLs.length == 0) {
    console.error("no media url found for track");
    return;
  }

  const highestQURL = mediaURLs.at(-1)?.url;
  return {
    meta: {
      id: track.id,
      title: decodeHtml(track.title),
      img: track.image.replace("150x150", "500x500"),
      artist: decodeHtml(track.more_info.artistMap.primary_artists[0].name || ""),
      album: decodeHtml(track.more_info.album || ""),
      colors: { primary: "#7008e7", secondary: "#7008e7" },
      lyrics: { type: "plain", content: [], id: 0 },
    },
    url: highestQURL,
  };
};

JioSaavnSource.helpers.fetchPlaylist = async (id: string) => {
  let data = await dataFetch(
    `${JioSaavnSource.host}${encodeURIComponent(
      `?p=1&listid=${id}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=30&__call=playlist.getDetails`,
    )}`,
    JSON.stringify({ headers: JioSaavnSource.headers, method: "GET" }),
  );
  return data;
};

JioSaavnSource.helpers.fetchSong = async (id: string) => {
  let data = await dataFetch(
    `${JioSaavnSource.host}${encodeURIComponent(
      `?_format=json&__call=song.getDetails&pids=${id}`,
    )}`,
    JSON.stringify({ headers: JioSaavnSource.headers, method: "GET" }),
  );
  return data;
};

JioSaavnSource.query = async (
  query: string,
  opt: { kind: "track" | "playlist" } = { kind: "track" },
) => {
  let data;
  switch (opt.kind) {
    case "track":
      data = await dataFetch(
        `${JioSaavnSource.host}${encodeURIComponent(
          `?p=1&q=${query}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=30&__call=search.getResults`,
        )}`,
        JSON.stringify({ headers: JioSaavnSource.headers, method: "GET" }),
      );

      break;
    case "playlist":
      data = await dataFetch(
        `${JioSaavnSource.host}${encodeURIComponent(
          `?p=1&q=${query}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=30&__call=search.getPlaylistResults`,
        )}`,
        JSON.stringify({ headers: JioSaavnSource.headers, method: "GET" }),
      );

      break;
    default:
      throw new Error("Invalid query kind");
  }

  return JioSaavnSource.enhancements.responses.query(data, opt.kind);
};

JioSaavnSource.enhancements = {
  responses: {
    query: (data: any, kind: "track" | "playlist" = "track") => {
      switch (kind) {
        case "track":
          data.results = data.results.map((track: any) => {
            track.image = track.image.replace("http://", "https://");

            lazyProp(track, "urls", async () => {
              const mediaURLs = await JioSaavnSource.getDownloadableURLs(track);

              if (mediaURLs.length == 0) {
                console.error("no media url found for track");
                return;
              }

              return mediaURLs;
            });

            return track;
          });
          return data;
        case "playlist":
          data.results = data.results.map((track: any) => {
            track.image = track.image.replace("http://", "https://");

            return track;
          });
          return data;
      }
    },
  },
};

JioSaavnSource.getDownloadableURLs = async (
  track: any,
): Promise<{ quality: string; url: string }[]> => {
  const mediaURLs = await JioSaavnSource.helpers.decryptURL(
    track.more_info.encrypted_media_url,
  );

  return mediaURLs;
};

export { JioSaavnSource };
