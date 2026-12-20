import { colorHelpers } from "./utils.svelte";
import { P2PInfo } from "./store.svelte";
import { p2pServices } from "./services.svelte";

interface MetaT {
  id: string;
  title: string;
  img: string;
  artist: string;
  album: string;
  colors: {
    primary: string;
    secondary: string;
  };
  lyrics?: {
    type: "plain" | "synced";
    content: { time: number; text: string }[];
    id: number;
  };
}

export interface TrackT {
  url: string;
  meta: MetaT;
}

const PlayerInfo = $state({
  init: false as Boolean,
  queue: [] as TrackT[],
  qi: 0,
  playing: false,
  controls: {
    loop: false,
    shuffle: false,
  },
  fetch: 0,
  t: 0,
  dur: 0,
  audioElm: new Audio(),
  prevColors: { primary: "#7008e7", secondary: "#7008e7" },
  colorFade: false,
  lyricsLoading: false,
  meta: {
    id: "",
    title: "Nothing playing",
    img: "",
    artist: "",
    album: "",
    colors: { primary: "#7008e7", secondary: "#7008e7" },
    lyrics: {
      type: "plain",
      content: [],
      id: 0,
    },
  } as MetaT,
});

export const usePlayer = {
  get info() {
    return PlayerInfo;
  },

  meta: {
    init: () => {
      if (!("mediaSession" in navigator)) return;

      navigator.mediaSession.setActionHandler("play", () => {
        usePlayer.playback.resume();
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        usePlayer.playback.pause();
      });
      navigator.mediaSession.setActionHandler("seekbackward", () => {
        PlayerInfo.audioElm.currentTime -= 10;
      });
      navigator.mediaSession.setActionHandler("seekforward", () => {
        PlayerInfo.audioElm.currentTime += 10;
      });

      navigator.mediaSession.setActionHandler(
        "previoustrack",
        usePlayer.playback.previous,
      );
      navigator.mediaSession.setActionHandler(
        "nexttrack",
        usePlayer.playback.next,
      );

      navigator.mediaSession.setActionHandler("stop", () => {
        PlayerInfo.audioElm.pause();
        usePlayer.info.playing = false;
      });
    },
    sync: () => {
      if (!("mediaSession" in navigator)) return;

      navigator.mediaSession.metadata = new MediaMetadata({
        title: PlayerInfo.meta.title,
        artist: PlayerInfo.meta.artist,
        album: PlayerInfo.meta.album,
        artwork: [
          {
            src: PlayerInfo.meta.img,
            sizes: "150x150",
            type: "image/png",
          },
        ],
      });
    },
  },

  playback: {
    play: async (
      meta: MetaT,
      url: string,
      immediate: boolean = true,
      autoplay: boolean = true,
    ) => {
      if (PlayerInfo.init === false) {
        PlayerInfo.init = true;
        usePlayer.meta.init();
      }

      if (immediate) {
        PlayerInfo.queue = [...PlayerInfo.queue, { url, meta }];
        PlayerInfo.qi = PlayerInfo.queue.length - 1;

        // Sync queue to JAM state and broadcast
        if (P2PInfo.jam.active) {
          P2PInfo.jam.queue = PlayerInfo.queue;
          P2PInfo.jam.currentTrackIndex = PlayerInfo.qi;
          p2pServices.playback.broadcastQueueUpdate(PlayerInfo.queue);
        }
      }

      url = url.replace("http://", "https://");

      const previousColors = PlayerInfo.meta.colors;
      PlayerInfo.prevColors = previousColors;
      PlayerInfo.colorFade = false;
      PlayerInfo.meta = { ...PlayerInfo.meta, ...meta, colors: previousColors };
      // Track recently played (best-effort, lazy import to avoid circular deps).
      try {
        const { useLibrary } = await import("./storage.svelte");
        useLibrary.recent.add({ meta, url } as any);
      } catch {}


      // set color meta
      {
        const img = new Image();
        const trackId = meta.id;

        img.addEventListener(
          "load",
          async function () {
            if (PlayerInfo.meta.id !== trackId) return;
            try {
              const ColorThiefMod = (await import("colorthief")) as unknown as {
                default: new () => {
                  getColor: (
                    source: HTMLCanvasElement | HTMLImageElement,
                    quality?: number,
                  ) => [number, number, number] | null;
                };
              };
              const canvas = document.createElement("canvas");
              canvas.width = 50;
              canvas.height = 50;
              const ctx = canvas.getContext("2d");
              if (!ctx) return;
              ctx.drawImage(img, 0, 0, 50, 50);
              const colorThief = new ColorThiefMod.default();
              const RGB = colorThief.getColor(canvas, 5);
              if (!RGB) return;
            let HSL = colorHelpers.rgb.toHsl(...RGB);

            const secondary = colorHelpers.hsl.toHex(...HSL);

            HSL[2] = 0.3;
            const primary = colorHelpers.hsl.toHex(...HSL);

                        // Ignore results for a track that is no longer playing.
            if (PlayerInfo.meta.id !== trackId) return;

            PlayerInfo.prevColors = PlayerInfo.meta.colors;
            PlayerInfo.meta = {
              ...PlayerInfo.meta,
              colors: { primary, secondary },
            };
            PlayerInfo.colorFade = true;
            setTimeout(() => {
              if (PlayerInfo.meta.id === trackId) PlayerInfo.colorFade = false;
            }, 4000);
          } catch (err) {
            console.error("Color extraction failed:", err);
          }
        },
          { once: true },
        );

        img.addEventListener(
          "error",
          () => {
            /* ignore */
          },
          { once: true },
        );

        img.crossOrigin = "Anonymous";
        img.src = PlayerInfo.meta.img;
      }

      // Reset audio element
      PlayerInfo.audioElm.load();
      PlayerInfo.audioElm.pause();
      PlayerInfo.audioElm.src = url;
      PlayerInfo.audioElm.controls = true;
      PlayerInfo.fetch = 0;
      PlayerInfo.dur = 0;
      PlayerInfo.t = 0;

      // Add metadata handler
      PlayerInfo.audioElm.onloadedmetadata = () => {
        PlayerInfo.dur = PlayerInfo.audioElm.duration;
        usePlayer.playback.loadLyrics();

        // Sync playback state to JAM (only broadcast, don't set isSyncing)
        if (P2PInfo.jam.active) {
          P2PInfo.jam.currentTrackIndex = PlayerInfo.qi;
          P2PInfo.jam.duration = PlayerInfo.dur;
          P2PInfo.jam.playing = autoplay;
          if (autoplay) {
            p2pServices.playback.broadcastTrackChange(
              PlayerInfo.queue[PlayerInfo.qi],
              PlayerInfo.qi,
              PlayerInfo.dur,
            );
          }
        }
      };

      // Enable progressive playback. A restored track (deep-link reload) must
      // stay paused: browsers block unmuted autoplay without a gesture, and
      // reload should never start audio on its own.
      if (autoplay) {
        PlayerInfo.audioElm
          .play()
          .catch((err) => console.error("Playback failed:", err));
      }
      PlayerInfo.audioElm.currentTime = 0;

      // REMOVED: Periodic time broadcasting - now handled by heartbeat
      PlayerInfo.audioElm.ontimeupdate = () => {
        PlayerInfo.t = PlayerInfo.audioElm.currentTime;

        // Update local JAM state only (no broadcasting)
        if (P2PInfo.jam.active) {
          P2PInfo.jam.currentTime = PlayerInfo.t;
        }
      };

      PlayerInfo.audioElm.onprogress = () => {
        const buffered = PlayerInfo.audioElm.buffered;
        const duration = PlayerInfo.audioElm.duration;

        if (buffered.length > 0 && duration > 0) {
          const bufferedEnd = buffered.end(buffered.length - 1);
          PlayerInfo.fetch = (bufferedEnd / duration) * 100;
        }
      };

      PlayerInfo.audioElm.onended = () => {
        usePlayer.playback.next();
      };

      usePlayer.info.playing = autoplay;
      usePlayer.meta.sync();
    },

    seekTo: (time: number, broadcast: boolean = true) => {
      if (time < 0) time = 0;
      if (time > PlayerInfo.dur) time = PlayerInfo.dur;

      PlayerInfo.audioElm.currentTime = time;
      PlayerInfo.t = time;

      // Broadcast user-initiated seeks (not syncs from peers)
      if (P2PInfo.jam.active && broadcast && !P2PInfo.jam.isSyncing) {
        P2PInfo.jam.currentTime = time;
        p2pServices.playback.broadcastSeek(time);
      }
    },

    appendQueue: async (
      meta: {
        id: string;
        title: string;
        img: string;
        artist: string;
        album: string;
      },
      url: string,
    ) => {
      url = url.replace("http://", "https://");
      const fullMeta = {
        colors: { primary: "#7008e7", secondary: "#7008e7" },
        lyrics: { type: "plain" as const, content: [], id: 0 },
        ...meta,
      } as MetaT;
      PlayerInfo.queue = [...PlayerInfo.queue, { url, meta: fullMeta }];

      // Sync queue to JAM state and broadcast
      if (P2PInfo.jam.active) {
        P2PInfo.jam.queue = PlayerInfo.queue;
        p2pServices.playback.broadcastQueueUpdate(PlayerInfo.queue);
      }
    },

    loadLyrics: () => {
      PlayerInfo.lyricsLoading = true;
      const metaTitle = PlayerInfo.meta.title
        ? PlayerInfo.meta.title.trim().toLowerCase()
        : "";
      const metaAlbum = PlayerInfo.meta.album
        ? PlayerInfo.meta.album.trim().toLowerCase()
        : "";
      const metaArtist = PlayerInfo.meta.artist
        ? PlayerInfo.meta.artist.trim().toLowerCase()
        : "";

      fetch(
        `https://lrclib.net/api/search?track_name=${encodeURIComponent(
          PlayerInfo.meta.title,
        )}`,
      )
        .then((res) => res.json())
        .then((data) => {
          if (!Array.isArray(data) || data.length === 0) {
            console.warn("No lyrics found.");
            PlayerInfo.lyricsLoading = false;
            return;
          }

          const validCandidates = data.filter(
            (candidate) =>
              candidate.syncedLyrics && candidate.syncedLyrics.trim() !== "",
          );
          if (validCandidates.length === 0) {
            console.warn("No candidates with synced lyrics found.");
            PlayerInfo.lyricsLoading = false;
            return;
          }

          const exactCandidates = validCandidates.filter((candidate) => {
            const candidateTitle = (
              candidate.title ||
              candidate.name ||
              candidate.trackName ||
              ""
            )
              .trim()
              .toLowerCase();
            const candidateAlbum = (
              candidate.album ||
              candidate.albumName ||
              ""
            )
              .trim()
              .toLowerCase();
            let candidateArtist = "";
            if (candidate.artist) {
              candidateArtist = candidate.artist.trim().toLowerCase();
            } else if (candidate.artistName) {
              candidateArtist = candidate.artistName.trim().toLowerCase();
            } else if (
              candidate.artistMap &&
              candidate.artistMap.primary_artists &&
              candidate.artistMap.primary_artists.length
            ) {
              candidateArtist = candidate.artistMap.primary_artists[0].name
                .trim()
                .toLowerCase();
            }
            return (
              candidateTitle === metaTitle &&
              candidateAlbum === metaAlbum &&
              candidateArtist === metaArtist
            );
          });

          let bestCandidate;
          if (exactCandidates.length > 0) {
            bestCandidate = exactCandidates.reduce((best, candidate) =>
              Math.abs(candidate.duration - PlayerInfo.dur) <
              Math.abs(best.duration - PlayerInfo.dur)
                ? candidate
                : best,
            );
          } else {
            const DURATION_WEIGHT = 1;
            const ALBUM_PENALTY = 20;
            const ARTIST_PENALTY = 20;
            const TITLE_PENALTY = 20;

            const scoredCandidates = validCandidates.map((candidate) => {
              let score =
                Math.abs(candidate.duration - PlayerInfo.dur) * DURATION_WEIGHT;
              const candidateTitle = (
                candidate.title ||
                candidate.name ||
                candidate.trackName ||
                ""
              )
                .trim()
                .toLowerCase();
              const candidateAlbum = (
                candidate.album ||
                candidate.albumName ||
                ""
              )
                .trim()
                .toLowerCase();
              let candidateArtist = "";
              if (candidate.artist) {
                candidateArtist = candidate.artist.trim().toLowerCase();
              } else if (candidate.artistName) {
                candidateArtist = candidate.artistName.trim().toLowerCase();
              } else if (
                candidate.artistMap &&
                candidate.artistMap.primary_artists &&
                candidate.artistMap.primary_artists.length
              ) {
                candidateArtist = candidate.artistMap.primary_artists[0].name
                  .trim()
                  .toLowerCase();
              }
              if (metaAlbum && candidateAlbum !== metaAlbum) {
                score += ALBUM_PENALTY;
              }
              if (metaArtist && candidateArtist !== metaArtist) {
                score += ARTIST_PENALTY;
              }
              if (metaTitle && candidateTitle !== metaTitle) {
                score += TITLE_PENALTY;
              }
              return { candidate, score };
            });
            bestCandidate = scoredCandidates.reduce((best, curr) =>
              curr.score < best.score ? curr : best,
            ).candidate;
          }

          const lyricsContent = bestCandidate.syncedLyrics
            .split("\n")
            .map((line: string) => {
              const match = /^\[(\d{2}):(\d{2}\.\d{2})\]\s*(.*)$/.exec(line);
              if (match) {
                const minutes = parseInt(match[1], 10);
                const seconds = parseFloat(match[2]);
                return { time: minutes * 60 + seconds, text: match[3] };
              }
              return { time: 0, text: line };
            })
            .filter(
              (entry: { text: string }) =>
                entry.text && entry.text.trim() !== "",
            )
            .filter((entry: { text: string }, i: number, arr: { text: string }[]) => {
              // Remove consecutive duplicate lyric lines.
              if (i === 0) return true;
              return entry.text.trim() !== arr[i - 1].text.trim();
            });

          PlayerInfo.meta.lyrics = {
            type: "synced",
            content: lyricsContent,
            id: bestCandidate.id,
          };
          PlayerInfo.lyricsLoading = false;
        })
        .catch((err) => {
          console.error("Lyrics fetch failed:", err);
          PlayerInfo.lyricsLoading = false;
        });
    },

    pause: () => {
      PlayerInfo.audioElm.pause();
      usePlayer.info.playing = false;

      // Broadcast pause to JAM peers
      if (P2PInfo.jam.active && !P2PInfo.jam.isSyncing) {
        P2PInfo.jam.playing = false;
        p2pServices.playback.broadcastPause();
      }
    },

    resume: () => {
      PlayerInfo.audioElm
        .play()
        .catch((err) => console.error("Resume failed:", err));
      usePlayer.info.playing = true;

      // Broadcast resume to JAM peers
      if (P2PInfo.jam.active && !P2PInfo.jam.isSyncing) {
        P2PInfo.jam.playing = true;
        p2pServices.playback.broadcastResume();
      }
    },

    next: () => {
      if (PlayerInfo.qi < PlayerInfo.queue.length - 1) {
        PlayerInfo.qi++;
        usePlayer.playback.play(
          PlayerInfo.queue[PlayerInfo.qi].meta,
          PlayerInfo.queue[PlayerInfo.qi].url,
          false,
        );
      } else if (PlayerInfo.controls.loop) {
        PlayerInfo.qi = 0;
        usePlayer.playback.play(
          PlayerInfo.queue[PlayerInfo.qi].meta,
          PlayerInfo.queue[PlayerInfo.qi].url,
          false,
        );
      }
    },

    previous: () => {
      if (PlayerInfo.audioElm && PlayerInfo.audioElm.currentTime > 3) {
        PlayerInfo.audioElm.currentTime = 0;
        return;
      }
      if (PlayerInfo.qi > 0) {
        PlayerInfo.qi--;
        usePlayer.playback.play(
          PlayerInfo.queue[PlayerInfo.qi].meta,
          PlayerInfo.queue[PlayerInfo.qi].url,
          false,
        );
      } else if (PlayerInfo.controls.loop && PlayerInfo.queue.length > 0) {
        PlayerInfo.qi = PlayerInfo.queue.length - 1;
        usePlayer.playback.play(
          PlayerInfo.queue[PlayerInfo.qi].meta,
          PlayerInfo.queue[PlayerInfo.qi].url,
          false,
        );
      }
    },

    removeFromQueue: (index: number) => {
      if (index < 0 || index >= PlayerInfo.queue.length) return;

      const wasCurrent = index === PlayerInfo.qi;
      const next = PlayerInfo.queue.filter((_, i) => i !== index);
      PlayerInfo.queue = next;

      if (wasCurrent) {
        const nextIndex = Math.min(index, next.length - 1);
        if (nextIndex >= 0) {
          PlayerInfo.qi = nextIndex;
          usePlayer.playback.play(
            next[nextIndex].meta,
            next[nextIndex].url,
            false,
          );
        } else {
          PlayerInfo.qi = 0;
          PlayerInfo.playing = false;
          PlayerInfo.audioElm.pause();
        }
      } else if (index < PlayerInfo.qi) {
        PlayerInfo.qi--;
      }

      if (P2PInfo.jam.active) {
        P2PInfo.jam.queue = PlayerInfo.queue;
        P2PInfo.jam.currentTrackIndex = PlayerInfo.qi;
        p2pServices.playback.broadcastQueueUpdate(PlayerInfo.queue);
      }
    },

    moveInQueue: (from: number, to: number) => {
      if (
        from === to ||
        from < 0 ||
        to < 0 ||
        from >= PlayerInfo.queue.length ||
        to >= PlayerInfo.queue.length
      )
        return;

      const currentTrack = PlayerInfo.queue[PlayerInfo.qi];
      const next = [...PlayerInfo.queue];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      PlayerInfo.queue = next;

      const newCurrent = next.indexOf(currentTrack);
      if (newCurrent !== -1) PlayerInfo.qi = newCurrent;

      if (P2PInfo.jam.active) {
        P2PInfo.jam.queue = PlayerInfo.queue;
        P2PInfo.jam.currentTrackIndex = PlayerInfo.qi;
        p2pServices.playback.broadcastQueueUpdate(PlayerInfo.queue);
      }
    },
  },
};
