import Peer from "peerjs";
import type { DataConnection } from "peerjs";

import { P2PInfo } from "./store.svelte";

export const INTEGRATIONS_URL = "https://svara-integrations.vercel.app";
// export const INTEGRATIONS_URL = "http://localhost:3000";
export const PROXY_URL = `${INTEGRATIONS_URL}/api/proxy?url=`;

export const dataFetch = async (
  endpoint: string,
  body: BodyInit | null = null,
) => {
  let resp = await fetch(
    endpoint,
    body ? { body, method: "POST" } : { method: "GET" },
  );
  let data = await resp.json();

  if (resp.status != 200) throw Error("something went wrong");

  return data;
};

export const helpers = {
  cookieExtractor: (cookieHeader: string, cookie: string): string | null => {
    if (!cookieHeader) return null;

    const cookies = cookieHeader.split(/,(?=\s*\w+=)/);

    const target = cookies
      .reverse()
      .find((c) => c.trim().startsWith(`${cookie}=`));

    return target?.split(";")[0]?.split("=")[1]?.trim() || null;
  },
};

export const masterServices = {
  proxy: PROXY_URL,
  host: "",
  headers: {
    Host: "www.saavn.com",
    Accept: "*/*",
    "User-Agent":
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36",
    // "Accept-Language": "en-IN;q=1.0, ml-IN;q=0.9, hi-IN;q=0.8",
    // "Accept-Encoding": "br;q=1.0, gzip;q=0.9, deflate;q=0.8",
    Connection: "keep-alive",
    Cookie:
      "ssid=did_v1_79D9162F-4F77-4B42-8D86-5EC214467860.1741341828.67317; _pl=iphoneapp-",
  },

  auth: {
    validateEmail: async (email: string) => {
      let data = await dataFetch(
        `${masterServices.host}${encodeURIComponent(
          `?_format=json&ctx=iphoneapp&api_version=4&__call=user.isRegisteredEmail&email=${email}`,
        )}`,
        JSON.stringify({ headers: masterServices.headers, method: "GET" }),
      );

      return data.status;
    },
    requestOTP: async (email: string, password: string) => {
      let data = await dataFetch(
        `${masterServices.host}${encodeURIComponent(
          `?app_version=9.16.1&v=1003&device_type=iPhone_15&_marker=false&_format=json&ctx=iphoneapp&api_version=4&dolby_support=true&is_jio_user=false&r_device=false&network_type=WIFI&network_subtype=wifi&cc=91&__call=user.login`,
        )}`,

        JSON.stringify({
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            ...masterServices.headers,
          },
          method: "POST",
          body: new URLSearchParams({
            username: email,
            password: password,
            user_exist: "True",
          }).toString(),
        }),
      );

      return data.status && data.status == "success";
    },
    validateOTP: async (email: string, otp: string) => {
      let resp = await fetch(
        `${masterServices.host}${encodeURIComponent(
          `?app_version=9.16.1&v=1003&device_type=iPhone_15&_marker=false&_format=json&ctx=iphoneapp&api_version=4&dolby_support=true&is_jio_user=false&r_device=false&network_type=WIFI&network_subtype=wifi&cc=91&__call=user.validateOTP`,
        )}`,
        {
          method: "POST",
          body: JSON.stringify({
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              ...masterServices.headers,
            },
            method: "POST",
            body: new URLSearchParams({
              username: email,
              otp: otp,
            }).toString(),
          }),
        },
      );

      let data = await resp.json();
      let sessionToken = helpers.cookieExtractor(
        resp.headers.get("x-sscookies") as string,
        "I",
      );

      return {
        ...data,
        sessionToken: sessionToken ? decodeURIComponent(sessionToken) : null,
      };
    },
  },
};

masterServices.host = `${masterServices.proxy}${encodeURIComponent(
  "https://www.jiosaavn.com/api.php",
)}`;

const _roomServices = {
  host: import.meta.env.DEV
    ? "http://localhost:8000"
    : "https://carter-65v1.onrender.com",
  api: { room: "" },

  createRoom: async (id: string, username: string, roomName: string) => {
    let data = await dataFetch(
      `${_roomServices.api.room}/new?id=${id}&username=${username}&room_name=${roomName}`,
    );

    return data;
  },

  joinRoom: async (id: string, roomId: string, username: string) => {
    let data = await dataFetch(
      `${_roomServices.api.room}/join?id=${id}&room_id=${roomId}&username=${username}`,
    );
    return data;
  },

  infoRoom: async (roomId: string) => {
    let data = await dataFetch(
      `${_roomServices.api.room}/info?room_id=${roomId}`,
    );
    return data;
  },

  listenRoom: async (
    id: string,
    onmessage: (ev: MessageEvent) => void,
    onerror: (ev: Event) => void,
  ) => {
    const source = new EventSource(`${_roomServices.api.room}/listen?id=${id}`);
    source.onmessage = onmessage;
    source.onerror = onerror;
  },

  broadcastRoom: async (id: string, roomId: string, msg: string) => {
    let data = await dataFetch(
      `${_roomServices.api.room}/broadcast?id=${id}&room_id=${roomId}&msg=${msg}`,
    );
    return data;
  },
};

export const p2pServices = {
  init: (
    initiator: boolean = false,
    invitation: { id: string } | undefined = undefined,
  ) => {
    P2PInfo.initiator = initiator;

    P2PInfo.peer = new Peer({
      config: {
        iceServers: [{ urls: "stun:stun1.l.google.com:19302" }],
      },
    });

    P2PInfo.peer.on("open", (id) => {
      P2PInfo.user.id = id;

      if (P2PInfo.initiator) {
        P2PInfo.room.id = id;
      } else {
        if (!invitation) {
          throw new Error("Invitation is required");
        }
        P2PInfo.room.id = invitation?.id;
      }
    });

    P2PInfo.peer.on("connection", p2pServices.handleConnection);
    P2PInfo.initialized = true;

    // Start heartbeat for initiator
    if (initiator) {
      p2pServices.playback.startHeartbeat();
    }
  },

  close: () => {
    P2PInfo.connections.forEach((conn) => conn.close());
    P2PInfo.peer?.destroy();
    P2PInfo.initialized = false;
    p2pServices.playback.stopHeartbeat();
  },

  create: (name: string) => {
    P2PInfo.room.name = name;
    P2PInfo.connected = true;

    p2pServices.updateActivity();

    P2PInfo.room.messages = [
      ...P2PInfo.room.messages,
      {
        username: "svara",
        content: "created session successfully, invite your friends",
        time: String(Date.now() / 1000),
      },
    ];
  },

  join: () => {
    if (!P2PInfo.room.id) throw new Error("Room ID is required");

    const conn = P2PInfo.peer?.connect(P2PInfo.room.id, {
      metadata: { username: P2PInfo.user.name },
    });
    if (!conn) throw new Error("Connection to Peer failed");

    conn.on("open", () => {
      p2pServices.handleConnection(conn);

      P2PInfo.connected = true;
      P2PInfo.room.name = "Untitled Session";
      p2pServices.updateActivity();

      P2PInfo.room.messages = [
        ...P2PInfo.room.messages,
        {
          username: "svara",
          content: "joined session successfully, invite your friends",
          time: String(Date.now() / 1000),
        },
      ];
    });
  },

  chat: {
    send: (content: string) => {
      const messageData = {
        type: "msg",
        username: P2PInfo.user.name,
        content,
        time: String(Date.now() / 1000),
      };

      P2PInfo.room.messages = [...P2PInfo.room.messages, messageData];

      P2PInfo.connections.forEach((conn) => {
        conn.send(messageData);
      });
    },
  },

  playback: {
    heartbeatInterval: null as number | null,

    startHeartbeat: () => {
      // Only initiator sends heartbeats
      if (!P2PInfo.initiator) return;

      p2pServices.playback.heartbeatInterval = window.setInterval(() => {
        if (!P2PInfo.jam.active || P2PInfo.connections.size === 0) return;

        const now = Date.now();
        if (now - P2PInfo.jam.lastHeartbeat < 5000) return;

        P2PInfo.jam.lastHeartbeat = now;

        // Send lightweight heartbeat with current state
        P2PInfo.connections.forEach((conn) => {
          conn.send({
            messageType: "heartbeat",
            currentTime: P2PInfo.jam.currentTime,
            playing: P2PInfo.jam.playing,
            currentTrackIndex: P2PInfo.jam.currentTrackIndex,
          });
        });
      }, 5000);
    },

    stopHeartbeat: () => {
      if (p2pServices.playback.heartbeatInterval !== null) {
        clearInterval(p2pServices.playback.heartbeatInterval);
        p2pServices.playback.heartbeatInterval = null;
      }
    },

    broadcastPlayback: (playbackState: {
      type: "play" | "pause" | "seek" | "next" | "previous" | "queue_update";
      queue?: any[];
      currentTrackIndex?: number;
      currentTime?: number;
      duration?: number;
      playing?: boolean;
      initiatedBy?: string; // Track who initiated the action
    }) => {
      if (!P2PInfo.jam.active || P2PInfo.jam.isSyncing) return;

      // Rate limit to prevent spam (except for critical events)
      const now = Date.now();
      const criticalEvents = ["play", "pause", "queue_update"];
      if (
        !criticalEvents.includes(playbackState.type) &&
        now - P2PInfo.jam.lastBroadcast < 1000
      ) {
        return;
      }

      const playbackData = {
        messageType: "playback",
        subtype: playbackState.type,
        queue: playbackState.queue,
        currentTrackIndex: playbackState.currentTrackIndex,
        currentTime: playbackState.currentTime,
        duration: playbackState.duration,
        playing: playbackState.playing,
        initiatedBy: playbackState.initiatedBy || P2PInfo.user.id,
      };


      P2PInfo.jam.lastBroadcast = now;

      P2PInfo.connections.forEach((conn) => {
        conn.send(playbackData);
      });
    },

    broadcastTrackChange: (track: any, index: number, duration: number) => {
      if (!P2PInfo.jam.active) return;

      p2pServices.playback.broadcastPlayback({
        type: "play",
        queue: P2PInfo.jam.queue,
        currentTrackIndex: index,
        duration,
        playing: true,
      });
    },

    broadcastPause: () => {
      if (!P2PInfo.jam.active) return;

      p2pServices.playback.broadcastPlayback({
        type: "pause",
        playing: false,
      });
    },

    broadcastResume: () => {
      if (!P2PInfo.jam.active) return;

      p2pServices.playback.broadcastPlayback({
        type: "play",
        playing: true,
      });
    },

    broadcastSeek: (currentTime: number) => {
      if (!P2PInfo.jam.active) return;

      p2pServices.playback.broadcastPlayback({
        type: "seek",
        currentTime,
      });
    },

    broadcastQueueUpdate: (queue: any[]) => {
      if (!P2PInfo.jam.active) return;

      P2PInfo.jam.queue = queue;

      p2pServices.playback.broadcastPlayback({
        type: "queue_update",
        queue,
      });
    },
  },

  handleConnection: (conn: DataConnection) => {
    P2PInfo.connections.add(conn);

    // broadcast room name
    if (P2PInfo.initiator) {
      conn.on("open", () => {
        conn.send({
          type: "meta",
          roomname: P2PInfo.room.name,
        });

        // Send current playback state to new joiner
        if (P2PInfo.jam.active && P2PInfo.jam.queue.length > 0) {
          conn.send({
            messageType: "playback",
            subtype: "play",
            queue: P2PInfo.jam.queue,
            currentTrackIndex: P2PInfo.jam.currentTrackIndex,
            currentTime: P2PInfo.jam.currentTime,
            duration: P2PInfo.jam.duration,
            playing: P2PInfo.jam.playing,
            initiatedBy: P2PInfo.user.id,
          });
        }
      });
    }

    P2PInfo.room.messages = [
      ...P2PInfo.room.messages,
      {
        username: "server",
        content: `${conn.metadata?.username || "A user"} has connected`,
        time: String(Date.now() / 1000),
      },
    ];

    p2pServices.updateActivity();

    conn.on("data", (data: any) => {
      if (data.type === "msg") {
        P2PInfo.room.messages = [
          ...P2PInfo.room.messages,
          {
            username: data.username,
            content: data.content,
            time: String(Date.now() / 1000),
          },
        ];
      }

      if (data.type == "meta") {
        P2PInfo.room.name = data.roomname;
      }

      // Handle heartbeat (lightweight sync)
      if (data.messageType === "heartbeat") {
        // Only sync if drift is significant (>3 seconds)
        const timeDiff = Math.abs(P2PInfo.jam.currentTime - data.currentTime);
        if (timeDiff > 3) {
          window.dispatchEvent(
            new CustomEvent("jamPlaybackSync", {
              detail: {
                type: "seek",
                currentTime: data.currentTime,
              },
            }),
          );
        }
      }

      // Handle full playback sync messages
      if (data.messageType === "playback") {
        // Update JAM state
        if (data.queue) {
          P2PInfo.jam.queue = data.queue;
        }
        if (data.currentTrackIndex !== undefined) {
          P2PInfo.jam.currentTrackIndex = data.currentTrackIndex;
        }
        if (data.currentTime !== undefined) {
          P2PInfo.jam.currentTime = data.currentTime;
        }
        if (data.duration !== undefined) {
          P2PInfo.jam.duration = data.duration;
        }
        if (data.playing !== undefined) {
          P2PInfo.jam.playing = data.playing;
        }

        // Dispatch event for player to handle
        window.dispatchEvent(
          new CustomEvent("jamPlaybackSync", {
            detail: {
              type: data.subtype,
              queue: data.queue,
              currentTrackIndex: data.currentTrackIndex,
              currentTime: data.currentTime,
              duration: data.duration,
              playing: data.playing,
              initiatedBy: data.initiatedBy,
            },
          }),
        );
      }
    });

    conn.on("close", () => {
      P2PInfo.connections.delete(conn);
      P2PInfo.room.messages = [
        ...P2PInfo.room.messages,
        {
          username: "server",
          content: `${conn.metadata?.username || "A user"} has disconnected`,
          time: String(Date.now() / 1000),
        },
      ];
      p2pServices.updateActivity();
    });
  },
  updateActivity: () => {
    P2PInfo.room.activity = `(${P2PInfo.connections.size + 1})`;
  },
};

_roomServices.api.room = `${_roomServices.host}/room`;

export type RoomServices = typeof _roomServices;
export const roomServices: RoomServices = _roomServices;
