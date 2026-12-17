import type { DataConnection } from "peerjs";
import type Peer from "peerjs";
import { writable } from "svelte/store";

export enum TabEnum {
  search = "search",
  jam = "jam",
  playlists = "playlists",
  library = "library",
  settings = "settings",
}

interface ViewT {
  sheets: {
    actions: boolean;
    selectPlaylist: boolean;
    queue: boolean;
    track: boolean;
    jam: boolean;
  };
  select: {
    track: any;
  };
  tab: TabEnum;
}

export const ViewInfo = writable<ViewT>({
  sheets: {
    actions: false,
    selectPlaylist: false,
    queue: false,
    track: false,
    jam: false,
  },
  select: {
    track: {},
  },
  tab: TabEnum.search,
});

export const P2PInfo = $state({
  peer: undefined as Peer | undefined,
  initialized: false,
  initiator: false,
  connected: false,
  connections: new Set<DataConnection>(),

  user: {
    name: "",
    id: "",
  },

  room: {
    id: undefined as string | undefined,
    name: "",
    activity: "",
    messages: [] as { username: string; content: string; time?: string }[],
  },

  jam: {
    active: false,
    queue: [] as any[],
    currentTrackIndex: 0,
    playing: false,
    currentTime: 0,
    duration: 0,
    // Track if we're currently syncing to prevent feedback loops
    isSyncing: false,
    // Track last broadcast time to prevent spam
    lastBroadcast: 0,
    // Track last heartbeat
    lastHeartbeat: 0,
  },
});
