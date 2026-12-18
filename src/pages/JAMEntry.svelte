<script lang="ts">
  import Sheet from "../components/Sheet.svelte";
  import { onMount } from "svelte";
  import Peer from "peerjs";
  import type { DataConnection } from "peerjs";
  import { P2PInfo } from "../store.svelte";
  import { usePlayer } from "../player.svelte";
  import { p2pServices } from "../services.svelte";

  let { visible = $bindable(false), info = { create: true, roomId: "" } } =
    $props();

  let form = $state({
    username: "",
    sessionName: "",
    warning: "",
    pendingOp: false,
  });

  let msgsDiv: HTMLDivElement | undefined = $state(undefined);
  let peer: Peer | undefined = $state(undefined);
  let connections = $state(new Set<DataConnection>());

  let room = $state({
    connected: false,
    activity: "",
    id: "",
    clientid: "",
    name: "",
    messages: [] as { username: string; content: string; time?: string }[],
  });

  // auto-scroll to bottom of chat
  $effect(() => {
    room.messages;
    msgsDiv?.scrollTo({
      top: msgsDiv.scrollHeight,
      behavior: "smooth",
    });
  });

  $effect(() => {
    if (visible && !peer) {
      peer = new Peer({
        config: {
          iceServers: [
            { urls: "stun:stun1.l.google.com:19302" },
            { urls: "stun:stun2.l.google.com:19302" },
            { urls: "stun:stun3.l.google.com:19302" },
            { urls: "stun:stun4.l.google.com:19302" },
          ],
        },
      });

      peer.on("open", (id) => {
        room.clientid = id;

        // set room id for the session
        if (info.create) {
          room.id = id;
        } else {
          room.id = info.roomId;
        }

        // Set P2PInfo peer for playback syncing
        P2PInfo.peer = peer;
      });

      peer.on("connection", setupConnection);

      peer.on("close", () => {});

      peer.on("disconnected", () => {});

      peer.on("error", () => {});

      // Start heartbeat if creator
      if (info.create) {
        p2pServices.playback.startHeartbeat();
      }
    }
  });

  // Set up global playback sync listener - runs once and persists
  let syncListenerAttached = false;
  $effect(() => {
    if (syncListenerAttached) return;
    syncListenerAttached = true;

    const handleJamPlaybackSync = (event: any) => {
      const data = event.detail;
      const playerInfo = usePlayer.info;

      if (!P2PInfo.jam.active) return;

      // Set syncing flag to prevent broadcast loops
      P2PInfo.jam.isSyncing = true;

      try {
        // Handle queue updates
        if (
          data.type === "queue_update" &&
          data.queue &&
          JSON.stringify(playerInfo.queue) !== JSON.stringify(data.queue)
        ) {
          playerInfo.queue = data.queue;
          P2PInfo.jam.queue = data.queue;
        }

        // Handle track changes - THIS IS THE KEY FIX
        if (
          data.type === "play" &&
          data.queue &&
          data.currentTrackIndex !== undefined
        ) {
          const currentTrack = data.queue[data.currentTrackIndex];

          if (currentTrack) {
            // Always play the track if it's different OR if we're not currently playing anything
            const needsTrackChange =
              playerInfo.qi !== data.currentTrackIndex ||
              !playerInfo.meta.id ||
              playerInfo.meta.id !== currentTrack.meta.id;

            if (needsTrackChange) {
              playerInfo.qi = data.currentTrackIndex;
              usePlayer.playback.play(
                currentTrack.meta,
                currentTrack.url,
                false,
              );
            } else if (data.playing !== undefined) {
              // Same track, just sync play/pause state
              if (data.playing && !playerInfo.playing) {
                usePlayer.playback.resume();
              } else if (!data.playing && playerInfo.playing) {
                usePlayer.playback.pause();
              }
            }

            // Sync time if provided
            if (data.currentTime !== undefined) {
              const timeDiff = Math.abs(playerInfo.t - data.currentTime);
              if (timeDiff > 2) {
                usePlayer.playback.seekTo(data.currentTime, false);
              }
            }
          }
        }
        // Handle standalone pause (when no track info is sent)
        else if (data.type === "pause" && playerInfo.playing) {
          usePlayer.playback.pause();
        }
        // Handle standalone resume (when no track info is sent)
        else if (
          data.type === "play" &&
          data.playing &&
          !playerInfo.playing &&
          !data.queue // Only if it's not a track change event
        ) {
          usePlayer.playback.resume();
        }
        // Handle seek - only sync if drift is significant (>2 seconds)
        else if (data.type === "seek" && data.currentTime !== undefined) {
          const timeDiff = Math.abs(playerInfo.t - data.currentTime);
          if (timeDiff > 2) {
            usePlayer.playback.seekTo(data.currentTime, false);
          }
        }
      } finally {
        // Clear syncing flag after a short delay
        setTimeout(() => {
          P2PInfo.jam.isSyncing = false;
        }, 100);
      }
    };

    window.addEventListener("jamPlaybackSync", handleJamPlaybackSync);

    return () => {
      window.removeEventListener("jamPlaybackSync", handleJamPlaybackSync);
    };
  });

  onMount(() => {
    return () => {
      connections.forEach((conn) => conn.close());
      peer?.destroy();
      p2pServices.playback.stopHeartbeat();
    };
  });

  function setupConnection(conn: DataConnection) {
    connections.add(conn);

    conn.on("open", () => {});

    conn.on("close", () => {});

    conn.on("error", () => {});

    // Sync to P2PInfo for playback broadcasting
    P2PInfo.connections.add(conn);

    // broadcast room name and current state
    if (info.create) {
      conn.once("open", () => {
        conn.send({
          type: "meta",
          roomname: room.name,
        });

        // Send current playback state to new joiner
        if (P2PInfo.jam.active && P2PInfo.jam.queue.length > 0) {
          const playerInfo = usePlayer.info;

          conn.send({
            messageType: "playback",
            subtype: "play",
            queue: playerInfo.queue,
            currentTrackIndex: playerInfo.qi,
            currentTime: playerInfo.t,
            duration: playerInfo.dur,
            playing: playerInfo.playing,
            initiatedBy: P2PInfo.user.id,
          });
        }
      });
    }

    room.messages = [
      ...room.messages,
      {
        username: "server",
        content: `${conn.metadata?.username || "A user"} has connected`,
        time: String(Date.now() / 1000),
      },
    ];

    updateActivity();

    conn.on("data", (data: any) => {
      if (data.type === "msg") {
        room.messages = [
          ...room.messages,
          {
            username: data.username,
            content: data.content,
            time: String(Date.now() / 1000),
          },
        ];
      }

      if (data.type == "meta") {
        room.name = data.roomname;
      }

      // Handle heartbeat (lightweight periodic sync from host)
      if (data.messageType === "heartbeat") {
        const timeDiff = Math.abs(P2PInfo.jam.currentTime - data.currentTime);
        // Only sync if drift is significant (>3 seconds)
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

        // Sync playing state
        if (
          data.playing !== undefined &&
          P2PInfo.jam.playing !== data.playing
        ) {
          window.dispatchEvent(
            new CustomEvent("jamPlaybackSync", {
              detail: {
                type: data.playing ? "play" : "pause",
                playing: data.playing,
              },
            }),
          );
        }
      }

      // Handle full playback sync messages
      if (data.messageType === "playback") {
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
      connections.delete(conn);
      P2PInfo.connections.delete(conn);
      room.messages = [
        ...room.messages,
        {
          username: "server",
          content: `${conn.metadata?.username || "A user"} has disconnected`,
          time: String(Date.now() / 1000),
        },
      ];
      updateActivity();
    });
  }

  function updateActivity() {
    room.activity = `(${connections.size + 1})`;
  }

  const handleCreate = () => {
    form.username = form.username.trim();
    if (form.username.length < 4) {
      form.warning = "username must be more than 3 characters in length";
      return;
    }

    if (form.sessionName.length == 0) {
      form.sessionName = `${form.username}'s session`;
    }

    form.pendingOp = true;

    room.name = form.sessionName;
    room.connected = true;
    updateActivity();

    // Set user name in P2PInfo
    P2PInfo.user.name = form.username;

    // Activate JAM playback syncing
    P2PInfo.jam.active = true;

    room.messages = [
      ...room.messages,
      {
        username: "svara",
        content: "created session successfully, invite your friends",
        time: String(Date.now() / 1000),
      },
    ];

    form.pendingOp = false;
  };

  const handleJoin = () => {
    if (!info.roomId) {
      form.warning = "room id is required";
      return;
    }

    form.username = form.username.trim();
    if (form.username.length < 4) {
      form.warning = "username must be more than 3 characters in length";
      return;
    }

    if (!info.roomId || !peer) {
      form.warning = "Invalid room ID or peer not initialized";
      return;
    }

    form.pendingOp = true;

    // Set user name in P2PInfo
    P2PInfo.user.name = form.username;

    // Activate JAM playback syncing
    P2PInfo.jam.active = true;

    const conn = peer.connect(info.roomId, {
      metadata: { username: form.username },
    });

    conn.on("open", () => {
      setupConnection(conn);
      room.connected = true;
      room.name = "Untitled Session";
      updateActivity();

      room.messages = [
        ...room.messages,
        {
          username: "svara",
          content: "joined session successfully, invite your friends",
          time: String(Date.now() / 1000),
        },
      ];

      form.pendingOp = false;
    });
  };

  const handleCloseSession = () => {
    // Deactivate JAM playback syncing
    P2PInfo.jam.active = false;

    // Send close notification to all peers
    const closeMessage = {
      type: "session_close",
      username: "server",
      content: `${form.username} has closed the session`,
      time: String(Date.now() / 1000),
    };

    connections.forEach((conn) => {
      conn.send(closeMessage);
      conn.close();
    });

    // Close all connections and sync with P2PInfo
    connections.clear();
    P2PInfo.connections.clear();

    // Stop heartbeat
    p2pServices.playback.stopHeartbeat();

    // Destroy peer if initiator
    if (info.create && peer) {
      peer.destroy();
      peer = undefined;
      P2PInfo.peer = undefined;
    }

    // Reset room state
    room.connected = false;
    room.messages = [];
    form.username = "";
    form.sessionName = "";
    form.warning = "";

    // Close the sheet
    visible = false;
  };

  const handleSendMessage = () => {
    if (!messageContent.length) return;

    const messageData = {
      type: "msg",
      username: form.username,
      content: messageContent,
      time: String(Date.now() / 1000),
    };

    // Add own message to chat
    room.messages = [...room.messages, messageData];

    // Broadcast to all peers
    connections.forEach((conn) => {
      conn.send(messageData);
    });

    messageContent = "";
  };

  const handleShare = () => {
    navigator.clipboard.writeText(
      `${window.location.host + window.location.pathname}#join${room.id}`,
    );
    room.messages = [
      ...room.messages,
      {
        username: "svara",
        content: "invite copied to clipboard",
        time: String(Date.now() / 1000),
      },
    ];
  };

  let messageContent = $state("");
</script>

<style>
  .je2-input-left { background: transparent; border: none; outline: none; box-shadow: none; width: 100%; padding: 0.25rem 0 0.25rem 0.5rem; }
  .je2-input-right { background: transparent; border: none; outline: none; box-shadow: none; width: 100%; padding: 0.25rem 0.5rem 0.25rem 0; }
  .je2-input-room { background: rgba(255,255,255,0.05); border: none; outline: none; box-shadow: none; border-radius: 0.375rem; padding: 0.25rem 0.5rem; color: #fff; }
  .je2-form { display: flex; flex-direction: column; gap: 0.5rem; width: 95dvw; margin-top: 5dvh; }
  .je2-row-center { display: flex; flex-direction: row; align-items: center; justify-content: center; width: 100%; }
  .je2-icon-sm { height: 0.8em; display: inline; margin-right: -0.25rem; }
  .je2-icon-ml { height: 1.2em; margin-left: 0.5rem; }
  .je2-icon-mr { height: 1.2em; margin-right: 0.5rem; }
  .je2-icon-lg { height: 1.5em; }
  .je2-icon-spin { height: 1em; display: inline; }
  .je2-icon-spin.spin { animation: spin 0.75s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .je2-btn-send { padding: 0; margin: 0; user-select: none; background: transparent; border: none; cursor: pointer; }
  .je2-msg-text { padding: 0 0.5rem; color: #000; margin-top: -0.2em; font-size: 1rem; }
  :global(.dark) .je2-msg-text { color: #fff; }
  .je2-bubble { border-radius: 0.5rem; padding: 0.25rem; background: rgba(255,255,255,0.05); display: flex; flex-direction: column; align-items: flex-start; justify-content: center; width: fit-content; min-width: 20dvw; max-width: 80dvw; }
  .je2-bubble-own { margin-left: auto; margin-right: 0.25rem; border-bottom-right-radius: 0; }
  .je2-bubble-other { margin-left: 0.25rem; border-bottom-left-radius: 0; }
  .je2-bubble-tight { margin-top: 0.25em; }
  .je2-bubble-loose { margin-top: 0.5em; }
  .je2-username { font-size: 1.125rem; font-weight: 500; padding: 0 0.25rem; border-radius: 0 0 0.375rem 0; display: inline-block; max-width: 95%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .je2-username-server { color: #f87171; }
  .je2-username-user { color: #c084fc; }
  .je2-sticky { position: sticky; top: 0; display: flex; flex-direction: row; justify-content: flex-end; border-bottom: none; width: 100%; height: 5dvh; }
  .je2-muted-inline { color: rgba(0,0,0,0.58); }
  :global(.dark) .je2-muted-inline { color: rgba(255,255,255,0.5); }
  .je2-muted { color: rgba(0,0,0,0.58); }
  :global(.dark) .je2-muted { color: rgba(255,255,255,0.5); }
  .je2-muted-sm { color: rgba(0,0,0,0.58); font-size: 0.875rem; }
  :global(.dark) .je2-muted-sm { color: rgba(255,255,255,0.5); }
  .je2-title { color: #000; user-select: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 60dvw; }
  :global(.dark) .je2-title { color: #fff; }
  .je2-sub { color: #000; font-size: 0.875rem; user-select: none; }
  :global(.dark) .je2-sub { color: #fff; }
  .je2-warn-sel { color: #ef4444; user-select: none; }
  .je2-warn-xs { color: #ef4444; font-size: 0.75rem; }
  .je2-logo { color: #7c3aed; aspect-ratio: 1; padding: 0.1em; height: 2em; display: inline-block; }
  .je2-btn-create { color: #fff; background: #7c3aed; border-radius: 0.375rem; font-weight: 700; user-select: none; padding: 0.25rem 0.5rem; border: none; cursor: pointer; }
  .je2-btn-create:disabled { filter: brightness(0.75); }
  .je2-input-row { color: #000; display: flex; flex-direction: row; align-items: center; background: rgba(0,0,0,0.05); border-radius: 0.375rem; }
  :global(.dark) .je2-input-row { color: #fff; background: rgba(255,255,255,0.05); }
  .je2-input-row-wide { color: #000; display: flex; flex-direction: row; align-items: center; background: rgba(0,0,0,0.05); border-radius: 0.375rem; width: 95dvw; }
  :global(.dark) .je2-input-row-wide { color: #fff; background: rgba(255,255,255,0.05); }
  .je2-xs { font-size: 0.75rem; }
  .je2-xs-auto { font-size: 0.75rem; margin-left: auto; }
  .je2-typing { color: #71717a; display: flex; flex-direction: row; align-items: center; gap: 0.5rem; height: 2ch; overflow: hidden; }
  .je2-typing-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: 75dvw; display: inline-block; font-size: 0.75rem; }
  .je2-cover { width: 15%; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 0 0 0 0.375rem; overflow: hidden; padding: 0; margin: 0; max-height: 3em; user-select: none; background: linear-gradient(to bottom, rgba(0,0,0,0.1), rgba(0,0,0,0.05)); backdrop-filter: blur(24px); }
  :global(.dark) .je2-cover { background: linear-gradient(to bottom, rgba(255,255,255,0.1), rgba(255,255,255,0.05)); }
  .je2-msgs { width: 100%; height: 80dvh; max-height: 70dvh; overflow-y: auto; overflow-x: hidden; color: #000; box-shadow: 0 0 0 1px rgba(0,0,0,0.05); margin-bottom: 0.5rem; }
  :global(.dark) .je2-msgs { color: #fff; box-shadow: 0 0 0 1px rgba(255,255,255,0.05); }
</style>


<Sheet bind:visible id="jam-entry">
  {#snippet title()}
    <div class="je2-row-center">
      {#if room.connected}
        <button
          class="je2-warn-sel"
          onclick={() => handleCloseSession()}
          aria-label="close jam session"
          title="End JAM Session"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="je2-icon-lg"
          >
            <path
              fill-rule="evenodd"
              d="M7.5 3.75A1.5 1.5 0 0 0 6 5.25v13.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5V15a.75.75 0 0 1 1.5 0v3.75a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3V5.25a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3V9A.75.75 0 0 1 15 9V5.25a1.5 1.5 0 0 0-1.5-1.5h-6Zm5.03 4.72a.75.75 0 0 1 0 1.06l-1.72 1.72h10.94a.75.75 0 0 1 0 1.5H10.81l1.72 1.72a.75.75 0 1 1-1.06 1.06l-3-3a.75.75 0 0 1 0-1.06l3-3a.75.75 0 0 1 1.06 0Z"
              clip-rule="evenodd"
            />
          </svg>
        </button>
      {/if}
      <h1 class="je2-title">
        {#if !room.connected}
          <span class="je2-muted">
            {!info.create ? "Join:" : "Create:"}
          </span>
          JAM Session
        {:else}
          <span class="je2-muted-sm">
            {room.activity}
          </span>
          {room.name}
        {/if}
      </h1>
    </div>
  {/snippet}
  {#snippet body()}
    {#if !room.connected}
      <p class="je2-sub">
        JAM Sessions let you and your friends enjoy music together, no matter
        where you are in the world. <span
          class="je2-muted-inline"
        >
          Your client ID is unique to your browser. If you switch browsers,
          you'll need to start a new session, as your previous one cannot be
          resumed.
        </span>
      </p>
      <div class="je2-form">
        <p class="je2-warn-xs">
          {form.warning}
        </p>
        <div
          class="je2-input-row"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="je2-icon-ml"
          >
            <path
              fill-rule="evenodd"
              d="M17.834 6.166a8.25 8.25 0 1 0 0 11.668.75.75 0 0 1 1.06 1.06c-3.807 3.808-9.98 3.808-13.788 0-3.808-3.807-3.808-9.98 0-13.788 3.807-3.808 9.98-3.808 13.788 0A9.722 9.722 0 0 1 21.75 12c0 .975-.296 1.887-.809 2.571-.514.685-1.28 1.179-2.191 1.179-.904 0-1.666-.487-2.18-1.164a5.25 5.25 0 1 1-.82-6.26V8.25a.75.75 0 0 1 1.5 0V12c0 .682.208 1.27.509 1.671.3.401.659.579.991.579.332 0 .69-.178.991-.579.3-.4.509-.99.509-1.671a8.222 8.222 0 0 0-2.416-5.834ZM15.75 12a3.75 3.75 0 1 0-7.5 0 3.75 3.75 0 0 0 7.5 0Z"
              clip-rule="evenodd"
            />
          </svg>

          <input
            type="text"
            name="username"
            id="username"
            bind:value={form.username}
            placeholder="Username"
            class="je2-input-right"
          />
        </div>
        {#if info.create}
          <input
            type="text"
            name="room title"
            id="room title"
            bind:value={form.sessionName}
            placeholder="Session Name, e.g., Varun's Party Music"
            class="je2-input-room"
          />
        {/if}
        <p
          class="je2-typing"
        >
          <span class="je2-xs">room-id: </span>
          <span
            class="je2-typing-text"
            >{room.id}</span
          >
        </p>
        <button
          class="je2-btn-create"
          disabled={form.pendingOp}
          onclick={() => {
            if (info.create) {
              handleCreate();
            } else {
              handleJoin();
            }
          }}
          aria-label="{info.create ? 'create' : 'join'} jam session"
          ><svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="je2-icon-spin {form.pendingOp ? 'spin' : ''}"
          >
            {#if form.pendingOp}
              <path
                fill-rule="evenodd"
                d="M4.755 10.059a7.5 7.5 0 0 1 12.548-3.364l1.903 1.903h-3.183a.75.75 0 1 0 0 1.5h4.992a.75.75 0 0 0 .75-.75V4.356a.75.75 0 0 0-1.5 0v3.18l-1.9-1.9A9 9 0 0 0 3.306 9.67a.75.75 0 1 0 1.45.388Zm15.408 3.352a.75.75 0 0 0-.919.53 7.5 7.5 0 0 1-12.548 3.364l-1.902-1.903h3.183a.75.75 0 0 0 0-1.5H2.984a.75.75 0 0 0-.75.75v4.992a.75.75 0 0 0 1.5 0v-3.18l1.9 1.9a9 9 0 0 0 15.059-4.035.75.75 0 0 0-.53-.918Z"
                clip-rule="evenodd"
              />
            {:else}
              <path
                fill-rule="evenodd"
                d="M9 4.5a.75.75 0 0 1 .721.544l.813 2.846a3.75 3.75 0 0 0 2.576 2.576l2.846.813a.75.75 0 0 1 0 1.442l-2.846.813a3.75 3.75 0 0 0-2.576 2.576l-.813 2.846a.75.75 0 0 1-1.442 0l-.813-2.846a3.75 3.75 0 0 0-2.576-2.576l-2.846-.813a.75.75 0 0 1 0-1.442l2.846-.813A3.75 3.75 0 0 0 7.466 7.89l.813-2.846A.75.75 0 0 1 9 4.5ZM18 1.5a.75.75 0 0 1 .728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 0 1 0 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 0 1-1.456 0l-.258-1.036a2.625 2.625 0 0 0-1.91-1.91l-1.036-.258a.75.75 0 0 1 0-1.456l1.036-.258a2.625 2.625 0 0 0 1.91-1.91l.258-1.036A.75.75 0 0 1 18 1.5ZM16.5 15a.75.75 0 0 1 .712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 0 1 0 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 0 1-1.422 0l-.395-1.183a1.5 1.5 0 0 0-.948-.948l-1.183-.395a.75.75 0 0 1 0-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0 1 16.5 15Z"
                clip-rule="evenodd"
              />
            {/if}
          </svg>
          {info.create ? "create" : "join"}</button
        >
      </div>
    {:else}
      <div
        class="je2-msgs"
        bind:this={msgsDiv}
      >
        <div
          class="je2-sticky"
        >
          <button
            aria-label="copy session invite link"
            class="je2-cover"
            onclick={() => handleShare()}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="je2-logo"
            >
              <path
                fill-rule="evenodd"
                d="M15.75 4.5a3 3 0 1 1 .825 2.066l-8.421 4.679a3.002 3.002 0 0 1 0 1.51l8.421 4.679a3 3 0 1 1-.729 1.31l-8.421-4.678a3 3 0 1 1 0-4.132l8.421-4.679a3 3 0 0 1-.096-.755Z"
                clip-rule="evenodd"
              />
            </svg></button
          >
        </div>
        {#each room.messages as msg, mi}
          <div
            class="je2-bubble {msg.username == form.username ? 'je2-bubble-own' : 'je2-bubble-other'} {mi - 1 !== -1 && room.messages[mi - 1]['username'] === msg['username'] ? 'je2-bubble-tight' : 'je2-bubble-loose'}"
          >
            {#if room.messages[mi - 1]?.username !== msg.username}
              <p
                class="je2-username {['server', 'svara'].includes(msg.username) ? 'je2-username-server' : 'je2-username-user'}"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  class="je2-icon-sm"
                >
                  <path
                    fill-rule="evenodd"
                    d="M17.834 6.166a8.25 8.25 0 1 0 0 11.668.75.75 0 0 1 1.06 1.06c-3.807 3.808-9.98 3.808-13.788 0-3.808-3.807-3.808-9.98 0-13.788 3.807-3.808 9.98-3.808 13.788 0A9.722 9.722 0 0 1 21.75 12c0 .975-.296 1.887-.809 2.571-.514.685-1.28 1.179-2.191 1.179-.904 0-1.666-.487-2.18-1.164a5.25 5.25 0 1 1-.82-6.26V8.25a.75.75 0 0 1 1.5 0V12c0 .682.208 1.27.509 1.671.3.401.659.579.991.579.332 0 .69-.178.991-.579.3-.4.509-.99.509-1.671a8.222 8.222 0 0 0-2.416-5.834ZM15.75 12a3.75 3.75 0 1 0-7.5 0 3.75 3.75 0 0 0 7.5 0Z"
                    clip-rule="evenodd"
                  />
                </svg>
                {msg.username}
              </p>
            {/if}

            <p class="je2-msg-text">{msg.content}</p>
            {#if msg.time}
              <p class="je2-xs-auto">
                {new Date(Number(msg.time) * 1000).toLocaleTimeString(
                  undefined,
                  {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  },
                )}
              </p>
            {/if}
          </div>
        {/each}
      </div>
      <div
        class="je2-input-row-wide"
      >
        <input
          type="text"
          name="message"
          id="message"
          placeholder="send a message"
          bind:value={messageContent}
          class="je2-input-left"
          onkeyup={(e: KeyboardEvent) => {
            if (e.key == "Enter") {
              handleSendMessage();
            }
          }}
        />
        <button
          class="je2-btn-send"
          aria-label="send message"
          onclick={() => handleSendMessage()}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="je2-icon-mr"
          >
            <path
              d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z"
            />
          </svg>
        </button>
      </div>
    {/if}
  {/snippet}
</Sheet>
