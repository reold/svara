// Storage module that handles OPFS and Caches
import { useOPFS } from "reold-opfs/opfs";
import opfsWorker from "reold-opfs/opfsWorker?worker";
import { writable, get } from "svelte/store";
import type { TrackT } from "./player.svelte";

// initialize reold-opfs
import.meta.env.DEV ? useOPFS.setDebug(true) : null;
useOPFS.setWorker(new opfsWorker());

const CONFIG_VERSION = 0;

export const opfs = $state({
  root: {} as FileSystemDirectoryHandle,
  app: {} as FileSystemDirectoryHandle,
  config: {} as FileSystemFileHandle,
  configDebounce: 0,
});

enum DownloadStatus {
  NONE,
  COMPLETE,
}

export let config = writable({
  version: CONFIG_VERSION,
  connections: {
    jiosaavn: {
      active: false,
      data: {
        meta: undefined,
        token: "",
      },
    },
  },

  preferences: {
    notifications: false,
  },

  library: {
    playlists: [],
    recentlyPlayed: [],
    liked: [],
  },
} as {
  version: number;
  connections: {
    jiosaavn: {
      active: boolean;
      data: {
        meta?: {
          username: string;
          uid: string;
          email: string;
          status: string;
          firstname: string;
          lastname: string;
        };
        token: string;
      };
    };
  };
  preferences?: {
    notifications: boolean;
  };
  library: {
    playlists: {
      id: string;
      title: string;
      description: string;
      tracks: TrackT[];
      download: DownloadStatus;
    }[];
    recentlyPlayed: TrackT[];
    liked: TrackT[];
  };
});

export const useStorage = {
  init: async () => {
    try {
      opfs.root = await navigator.storage.getDirectory();
      opfs.app = await opfs.root.getDirectoryHandle("reold-app-ammp", {
        create: true,
      });
      opfs.config = await opfs.app.getFileHandle("config.json", {
        create: true,
      });
    } catch (e) {
      console.error("OPFS unavailable", e);
      return;
    }

    const configFile = await opfs.config.getFile();
    let nukeConfigFile = false;

    if (configFile.size > 0) {
      try {
        const existingConfig = JSON.parse(await configFile.text());

        if (existingConfig && existingConfig.version < CONFIG_VERSION) {
          console.warn(
            `Configuration version mismatch: Expected ${CONFIG_VERSION}, got ${existingConfig.version}; Proceeding to rewrite`
          );
          nukeConfigFile = true;
        } else {
          // use existing config information
          config.set(existingConfig);
        }
      } catch (e) {
        console.error("Corrupt config, rewriting", e);
        nukeConfigFile = true;
      }
    } else nukeConfigFile = true;

    // create new config information
    if (nukeConfigFile) {
      await useOPFS.write(
        "reold-app-ammp/config.json",
        JSON.stringify(get(config))
      );
    }

    const syncConfig = () => {
      if (Date.now() - opfs.configDebounce < 10) return;

      opfs.configDebounce = Date.now();
      setTimeout(async () => {
        await useOPFS.write(
          "reold-app-ammp/config.json",
          JSON.stringify(get(config))
        );
      }, 10);
    };

    config.subscribe(syncConfig);
  },
};

export const useLibrary = {
  // download: {
  //   playlist: async (playlist: any) => {
  //     const fileHandle = await opfs.app.getFileHandle(
  //       `playlists/${playlist.title}.json`,
  //       { create: true }
  //     );
  //     const writable = await fileHandle.createWritable();
  //     await writable.write(JSON.stringify(playlist));
  //     await writable.close();
  //   },
  //   delete: async (playlist: any) => {},
  // },
  playlist: {
    getAll: () => {
      const playlists = get(config).library.playlists;

      return playlists.map((playlist) => ({
        ...playlist,
        tracks: playlist.tracks.filter((track) => !!track?.meta?.id),
      }));
    },

    create: (title: string, description: string = "", tracks: TrackT[]) => {
      const playlists = get(config).library.playlists;
      const newPlaylist = {
        id: crypto.randomUUID(),
        title,
        description,
        tracks,
        download: DownloadStatus.NONE,
      };
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: [...playlists, newPlaylist],
        },
      }));

      return newPlaylist;
    },
    delete: (id: string) => {
      const playlists = get(config).library.playlists;
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: playlists.filter((playlist) => playlist.id !== id),
        },
      }));
    },
    update: (id: string, title: string, description: string = "") => {
      const playlists = get(config).library.playlists;
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: playlists.map((playlist) =>
            playlist.id === id ? { ...playlist, title, description } : playlist
          ),
        },
      }));
    },
    move: (id: string, from: number, to: number) => {
      if (from === to) return;
      const playlists = get(config).library.playlists;
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: playlists.map((playlist) => {
            if (playlist.id !== id) return playlist;
            if (
              from < 0 ||
              to < 0 ||
              from >= playlist.tracks.length ||
              to >= playlist.tracks.length
            )
              return playlist;
            const tracks = [...playlist.tracks];
            const [track] = tracks.splice(from, 1);
            tracks.splice(to, 0, track);
            return { ...playlist, tracks };
          }),
        },
      }));
    },
    reorder: (id: string, tracks: TrackT[]) => {
      const playlists = get(config).library.playlists;
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: playlists.map((playlist) =>
            playlist.id === id ? { ...playlist, tracks } : playlist
          ),
        },
      }));
    },
    add: (id: string, track: TrackT) => {
      const playlists = get(config).library.playlists;
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: playlists.map((playlist) =>
            playlist.id === id
              ? { ...playlist, tracks: [...playlist.tracks, track] }
              : playlist
          ),
        },
      }));
    },
    remove: (id: string, trackId: string) => {
      const playlists = get(config).library.playlists;
      config.update((prev) => ({
        ...prev,
        library: {
          ...prev.library,
          playlists: playlists.map((playlist) =>
            playlist.id === id
              ? {
                  ...playlist,
                  tracks: playlist.tracks.filter(
                    (track) => track?.meta?.id !== trackId
                  ),
                }
              : playlist
          ),
        },
      }));
    },
  },
  recent: {
    getAll: () => get(config).library.recentlyPlayed ?? [],
    add: (track: TrackT) => {
      const list = get(config).library.recentlyPlayed ?? [];
      const filtered = list.filter((t) => t?.meta?.id !== track?.meta?.id);
      const next = [track, ...filtered].slice(0, 50);
      config.update((prev) => ({
        ...prev,
        library: { ...prev.library, recentlyPlayed: next },
      }));
    },
    clear: () => {
      config.update((prev) => ({
        ...prev,
        library: { ...prev.library, recentlyPlayed: [] },
      }));
    },
  },
  liked: {
    getAll: () => get(config).library.liked ?? [],
    isLiked: (id: string) =>
      (get(config).library.liked ?? []).some((t) => t?.meta?.id === id),
    toggle: (track: TrackT) => {
      const list = get(config).library.liked ?? [];
      const exists = list.some((t) => t?.meta?.id === track?.meta?.id);
      const next = exists
        ? list.filter((t) => t?.meta?.id !== track?.meta?.id)
        : [track, ...list];
      config.update((prev) => ({
        ...prev,
        library: { ...prev.library, liked: next },
      }));
      return !exists;
    },
  },
  download: {
    playlist: async (playlist: any) => {
      try {
        const fileHandle = await opfs.app.getFileHandle(
          `playlists/${playlist.id}.json`,
          { create: true },
        );
        const writable = await fileHandle.createWritable();
        await writable.write(JSON.stringify(playlist));
        await writable.close();
        // mark downloaded
        const playlists = get(config).library.playlists;
        config.update((prev) => ({
          ...prev,
          library: {
            ...prev.library,
            playlists: playlists.map((p) =>
              p.id === playlist.id ? { ...p, download: DownloadStatus.COMPLETE } : p
            ),
          },
        }));
      } catch (e) {
        console.error("download failed", e);
      }
    },
    downloadedTracks: () => {
      const playlists = get(config).library.playlists ?? [];
      const downloaded = playlists.filter((p) => p.download === DownloadStatus.COMPLETE);
      const seen = new Set<string>();
      const tracks: TrackT[] = [];
      for (const p of downloaded) {
        for (const t of p.tracks ?? []) {
          if (!t?.meta?.id || seen.has(t.meta.id)) continue;
          seen.add(t.meta.id);
          tracks.push(t);
        }
      }
      return tracks;
    },
  },
};
