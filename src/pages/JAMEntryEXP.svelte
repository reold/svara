<script lang="ts">
  import Sheet from "../components/Sheet.svelte";
  import { onMount } from "svelte";
  import { p2pServices } from "../services.svelte";
  import { P2PInfo } from "../store.svelte";

  let { visible = $bindable(false), info = { create: true, roomId: "" } } =
    $props();

  let form = $state({
    username: "",
    sessionName: "",
    warning: "",
  });

  let msgsDiv: HTMLDivElement | undefined = $state(undefined);

  // auto-scroll to bottom of chat
  $effect(() => {
    P2PInfo.room.messages;
    msgsDiv?.scrollTo({
      top: msgsDiv.scrollHeight,
      behavior: "smooth",
    });
  });

  $effect(() => {
    if (visible && !P2PInfo.initialized) {
      if (info.create) {
        p2pServices.init(true);
      } else {
        p2pServices.init(false, { id: info.roomId });
      }
      P2PInfo.peer?.on("error", (err) => {
        console.error("PeerJS error:", err);
        P2PInfo.room.messages = [
          ...P2PInfo.room.messages,
          {
            username: "server",
            content: `Error: ${err.type}`,
            time: String(Date.now() / 1000),
          },
        ];
      });
    }
  });

  onMount(() => {
    // // prettier-ignore
    // room = JSON.parse(` {"connected":true,"activity":"(1/1)","id":"9801ad8f-46df-4a21-b7e1-b4c2a75e2967","name":"reold's Music Session is the best in the world","messages":[{"type":"msg","username":"reold","content":"Hell owordl","time":"1745439165.127"},{"type":"msg","username":"reold","content":"my name is aadhi","time":"1745439168.261"},{"type":"msg","username":"reold","content":"wow","time":"1745439168.831"},{"type":"msg","username":"reold","content":"nice ","time":"1745439170.461"},{"type":"msg","username":"reold","content":"indigo","time":"1745439172.156"}]}`);
    // return;

    return () => {
      p2pServices.close();
    };
  });

  const handleCreate = () => {
    form.username = form.username.trim();
    if (form.username.length < 4) {
      form.warning = "username must be more than 3 characters in length";
      return;
    }

    if (form.sessionName.length == 0) {
      form.sessionName = `${form.username}'s session`;
    }

    P2PInfo.user.name = form.username;
    p2pServices.create(form.sessionName);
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

    if (!info.roomId || !P2PInfo.initialized) {
      form.warning =
        "Invalid room ID or peer not initialized. Please try again.";
      return;
    }

    P2PInfo.user.name = form.username;
    p2pServices.join();
  };

  const handleSendMessage = () => {
    if (!messageContent.length) return;

    p2pServices.chat.send(messageContent);

    messageContent = "";
    // console.log(JSON.stringify(room));
  };

  const handleShare = () => {
    navigator.clipboard.writeText(
      `${window.location.host + window.location.pathname}#join${P2PInfo.room.id}`,
    );
    P2PInfo.room.messages = [
      ...P2PInfo.room.messages,
      {
        username: "svara",
        content: `invite link copied to clipboard`,
        time: String(Date.now() / 1000),
      },
    ];
  };

  let messageContent = $state("");
</script>

<style>
  .je-input-left { background: transparent; border: none; outline: none; box-shadow: none; width: 100%; padding: 0.25rem 0 0.25rem 0.5rem; }
  .je-input-right { background: transparent; border: none; outline: none; box-shadow: none; width: 100%; padding: 0.25rem 0.5rem 0.25rem 0; }
  .je-input-room { background: rgba(255,255,255,0.05); border: none; outline: none; box-shadow: none; border-radius: 0.375rem; padding: 0.25rem 0.5rem; color: #fff; }
  .je-form { display: flex; flex-direction: column; gap: 0.5rem; width: 95dvw; margin-top: 5dvh; }
  .je-icon-sm { height: 0.8em; display: inline; margin-right: -0.25rem; }
  .je-icon-ml { height: 1.2em; margin-left: 0.5rem; }
  .je-icon-mr { height: 1.2em; margin-right: 0.5rem; }
  .je-icon-inline { height: 1em; display: inline; }
  .je-btn-send { padding: 0; margin: 0; user-select: none; background: transparent; border: none; cursor: pointer; }
  .je-msg-text { padding: 0 0.5rem; color: #fff; margin-top: -0.2em; font-size: 1rem; }
  .je-bubble { border-radius: 0.5rem; padding: 0.25rem; background: rgba(255,255,255,0.05); display: flex; flex-direction: column; align-items: flex-start; justify-content: center; width: fit-content; min-width: 20dvw; max-width: 80dvw; }
  .je-bubble-own { margin-left: auto; margin-right: 0.25rem; border-bottom-right-radius: 0; }
  .je-bubble-other { margin-left: 0.25rem; border-bottom-left-radius: 0; }
  .je-bubble-tight { margin-top: 0.25em; }
  .je-bubble-loose { margin-top: 0.5em; }
  .je-username { font-size: 1.125rem; font-weight: 500; padding: 0 0.25rem; border-radius: 0 0 0.375rem 0; display: inline-block; max-width: 95%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .je-username-server { color: #f87171; }
  .je-username-user { color: #c084fc; }
  .je-sticky { position: sticky; top: 0; display: flex; flex-direction: row; justify-content: flex-end; border-bottom: none; width: 100%; height: 5dvh; }
  .je-muted-inline { color: rgba(0,0,0,0.58); }
  :global(.dark) .je-muted-inline { color: rgba(255,255,255,0.5); }
  .je-muted { color: rgba(0,0,0,0.58); }
  :global(.dark) .je-muted { color: rgba(255,255,255,0.5); }
  .je-muted-sm { color: rgba(0,0,0,0.58); font-size: 0.875rem; }
  :global(.dark) .je-muted-sm { color: rgba(255,255,255,0.5); }
  .je-title { color: #000; user-select: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 80dvw; }
  :global(.dark) .je-title { color: #fff; }
  .je-sub { color: #000; font-size: 0.875rem; user-select: none; }
  :global(.dark) .je-sub { color: #fff; }
  .je-warn { color: #ef4444; font-size: 0.75rem; }
  .je-logo { color: #7c3aed; aspect-ratio: 1; padding: 0.1em; height: 2em; display: inline-block; }
  .je-btn-create { color: #fff; background: #7c3aed; border-radius: 0.375rem; font-weight: 700; user-select: none; padding: 0.25rem 0.5rem; border: none; cursor: pointer; }
  .je-btn-create:disabled { filter: brightness(0.75); }
  .je-input-row { color: #fff; display: flex; flex-direction: row; align-items: center; background: rgba(255,255,255,0.05); border-radius: 0.375rem; }
  .je-input-row-wide { color: #fff; display: flex; flex-direction: row; align-items: center; background: rgba(255,255,255,0.05); border-radius: 0.375rem; width: 95dvw; background: #ef4444; }
  .je-xs { font-size: 0.75rem; }
  .je-xs-auto { font-size: 0.75rem; margin-left: auto; }
  .je-typing { color: #71717a; display: flex; flex-direction: row; align-items: center; gap: 0.5rem; height: 2ch; overflow: hidden; }
  .je-typing-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: 75dvw; display: inline-block; font-size: 0.75rem; }
  .je-cover { width: 15%; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 0 0 0 0.375rem; overflow: hidden; padding: 0; margin: 0; max-height: 3em; user-select: none; background: linear-gradient(to bottom, rgba(0,0,0,0.1), rgba(0,0,0,0.05)); backdrop-filter: blur(24px); }
  :global(.dark) .je-cover { background: linear-gradient(to bottom, rgba(255,255,255,0.1), rgba(255,255,255,0.05)); }
  .je-msgs { width: 100%; height: 80dvh; max-height: 70dvh; overflow-y: auto; overflow-x: hidden; color: #fff; box-shadow: 0 0 0 1px rgba(255,255,255,0.05); margin-bottom: 0.5rem; }
</style>


<Sheet bind:visible id="jam-entry-exp">
  {#snippet title()}
    <h1 class="je-title">
      {#if !P2PInfo.connected}
        <span class="je-muted">
          {!info.create ? "Join:" : "Create:"}
        </span>
        JAM Session
      {:else}
        <span class="je-muted-sm">
          {P2PInfo.room.activity}
        </span>
        {P2PInfo.room.name}
      {/if}
    </h1>
  {/snippet}
  {#snippet body()}
    {#if !P2PInfo.connected}
      <p class="je-sub">
        JAM Sessions let you and your friends enjoy music together, no matter
        where you are in the world. <span
          class="je-muted-inline"
        >
          Your client ID is unique to your browser. If you switch browsers,
          you'll need to start a new session, as your previous one cannot be
          resumed.
        </span>
      </p>
      <div class="je-form">
        <p class="je-warn">
          {form.warning}
        </p>
        <div
          class="je-input-row"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="je-icon-ml"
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
            class="je-input-right"
            autocomplete="username"
          />
        </div>
        {#if info.create}
          <input
            type="text"
            name="room title"
            id="room title"
            bind:value={form.sessionName}
            placeholder="Session Name, e.g., Varun's Party Music"
            class="je-input-room"
            autocomplete="off"
          />
        {/if}
        <p
          class="je-typing"
        >
          <span class="je-xs">room-id: </span>
          <span
            class="je-typing-text"
            >{P2PInfo.room.id}</span
          >
        </p>
        <button
          class="je-btn-create"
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
            class="je-icon-inline"
          >
            <path
              fill-rule="evenodd"
              d="M9 4.5a.75.75 0 0 1 .721.544l.813 2.846a3.75 3.75 0 0 0 2.576 2.576l2.846.813a.75.75 0 0 1 0 1.442l-2.846.813a3.75 3.75 0 0 0-2.576 2.576l-.813 2.846a.75.75 0 0 1-1.442 0l-.813-2.846a3.75 3.75 0 0 0-2.576-2.576l-2.846-.813a.75.75 0 0 1 0-1.442l2.846-.813A3.75 3.75 0 0 0 7.466 7.89l.813-2.846A.75.75 0 0 1 9 4.5ZM18 1.5a.75.75 0 0 1 .728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 0 1 0 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 0 1-1.456 0l-.258-1.036a2.625 2.625 0 0 0-1.91-1.91l-1.036-.258a.75.75 0 0 1 0-1.456l1.036-.258a2.625 2.625 0 0 0 1.91-1.91l.258-1.036A.75.75 0 0 1 18 1.5ZM16.5 15a.75.75 0 0 1 .712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 0 1 0 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 0 1-1.422 0l-.395-1.183a1.5 1.5 0 0 0-.948-.948l-1.183-.395a.75.75 0 0 1 0-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0 1 16.5 15Z"
              clip-rule="evenodd"
            />
          </svg>
          {info.create ? "create" : "join"}</button
        >
      </div>
    {:else}
      <div
        class="je-msgs"
        bind:this={msgsDiv}
      >
        <div
          class="je-sticky"
        >
          <button
            aria-label="copy session invite link"
            class="je-cover"
            onclick={() => handleShare()}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="je-logo"
            >
              <path
                fill-rule="evenodd"
                d="M15.75 4.5a3 3 0 1 1 .825 2.066l-8.421 4.679a3.002 3.002 0 0 1 0 1.51l8.421 4.679a3 3 0 1 1-.729 1.31l-8.421-4.678a3 3 0 1 1 0-4.132l8.421-4.679a3 3 0 0 1-.096-.755Z"
                clip-rule="evenodd"
              />
            </svg></button
          >
        </div>
        {#each P2PInfo.room.messages as msg, mi}
          <div
            class="je-bubble {msg.username == P2PInfo.user.name ? 'je-bubble-own' : 'je-bubble-other'} {mi - 1 !== -1 && P2PInfo.room.messages[mi - 1]['username'] === msg['username'] ? 'je-bubble-tight' : 'je-bubble-loose'}"
          >
            {#if P2PInfo.room.messages[mi - 1]?.username !== msg.username}
              <p
                class="je-username {['server', 'svara'].includes(msg.username) ? 'je-username-server' : 'je-username-user'}"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  class="je-icon-sm"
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

            <p class="je-msg-text">{msg.content}</p>
            {#if msg.time}
              <p class="je-xs-auto">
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
        class="je-input-row-wide"
      >
        <input
          type="text"
          name="message"
          id="message"
          placeholder="send a message"
          autocomplete="off"
          bind:value={messageContent}
          class="je-input-left"
          onkeyup={(e: KeyboardEvent) => {
            if (e.key == "Enter") {
              handleSendMessage();
            }
          }}
        />
        <button
          class="je-btn-send"
          aria-label="send message"
          onclick={() => handleSendMessage()}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="je-icon-mr"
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
