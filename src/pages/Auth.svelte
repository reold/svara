<script lang="ts">
  import { fade } from "svelte/transition";
  import SvaraLogo from "../lib/SvaraLogo.svelte";

  import { masterServices } from "../services.svelte";
  import { config } from "../storage.svelte";

  const inputs = $state({
    email: {
      ele: {} as HTMLInputElement,
      value: "",
    },
    password: {
      ele: {} as HTMLInputElement,
      value: "",
    },
    otp: {
      ele: {} as HTMLInputElement,
      value: "",
    },
  });

  const staging = $state({
    loading: false,
    phase: "email",
    infoBuild: {},
  } as {
    loading: boolean;
    phase: "email" | "password" | "otp" | "complete";
    infoBuild: {
      email: string;
      profile: {
        username: string;
        uid: string;
        email: string;
        firstname: string;
        status: string;
      };
      sessionToken: string;
    };
  });

  const handleContinue = () => {
    switch (staging.phase) {
      case "email":
        if (!inputs.email.ele.checkValidity()) {
          inputs.email.ele.reportValidity();
          return;
        }

        const email = inputs.email.value;
        if (email.length < 2) {
          alert("Please enter a valid email address.");
          return;
        }

        staging.loading = true;
        masterServices.auth.validateEmail(email).then((data) => {
          if (data == true) {
            staging.infoBuild.email = email;
            staging.phase = "password";
            inputs.password.value = "";
          } else {
            alert("Unable to continue with that email address.");
          }
        }).catch(() => {
          alert("Unable to validate that email address.");
        }).finally(() => {
          staging.loading = false;
        });
        break;

      case "password":
        const password = inputs.password.value;
        if (!inputs.password.ele.checkValidity()) {
          inputs.password.ele.reportValidity();
          return;
        }
        if (password.length < 7) return;

        staging.loading = true;
        masterServices.auth
          .requestOTP(staging.infoBuild.email, password)
          .then((data) => {
            if (data == true) {
              staging.phase = "otp";
              inputs.password.value = "";
            } else {
              alert("The provided password is incorrect.");
            }
          }).catch(() => {
            alert("Unable to request OTP.");
          }).finally(() => {
            staging.loading = false;
          });
        break;

      case "otp":
        const otp = inputs.otp.value;
        if (!inputs.otp.ele.checkValidity()) {
          inputs.otp.ele.reportValidity();
          return;
        }

        staging.loading = true;
        masterServices.auth
          .validateOTP(staging.infoBuild.email, otp)
          .then((data) => {
            if (data.status && data.status == "success") {
              staging.infoBuild = {
                ...staging.infoBuild,
                profile: data.data,
                sessionToken: data.sessionToken,
              };
              staging.phase = "complete";

              $config.connections.jiosaavn = {
                data: {
                  meta: data.data,
                  token: data.sessionToken,
                },
                active: true,
              };

              inputs.otp.value = "";
              staging.infoBuild.sessionToken = "";
            } else {
              alert("The provided OTP is incorrect.");
            }
          }).catch(() => {
            alert("Unable to validate OTP.");
          }).finally(() => {
            staging.loading = false;
          });
        break;
      default:
        window.location.href = "#dash";
    }
  };
</script>

<svelte:head>
  <meta name="theme-color" content="#000" />
  <title>Auth - Svara</title>
</svelte:head>

<style>
  .pointer-events-none { pointer-events: none; opacity: 0.6; }
  .animate-pulse { animation: pulse 1.5s ease-in-out infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
  .auth-root { width: 100%; height: 100dvh; padding-top: 10px; background: #000; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; background-size: 40px 40px; background-image: radial-gradient(circle, #fff 1px, rgba(0,0,0,0) 1px); }
  .auth-card { width: 90%; max-width: 30rem; background: #fff; color: #000; border-radius: 0.375rem; padding: 0.625rem; box-shadow: 0 0 0 1px rgba(0,0,0,0.58); }
  :global(.dark) .auth-card { background: #000; color: #fff; box-shadow: 0 0 0 1px rgba(255,255,255,0.5); }
  .auth-header { display: flex; flex-direction: row; align-items: center; justify-content: flex-end; gap: 2ch; position: relative; }
  .auth-sub { font-size: 0.75rem; position: absolute; left: 0; }
  .logo-sm { width: 5dvh; height: 5dvh; }
  .logo-jio { width: 5dvh; height: 5dvh; fill: #000; }
  :global(.dark) .logo-jio { fill: #fff; }
  .divider { height: 1px; width: 100%; background: rgba(0,0,0,0.58); margin: 1ch 0; }
  :global(.dark) .divider { background: rgba(255,255,255,0.5); }
  .auth-title { font-size: 1.875rem; font-weight: 700; margin-top: 2ch; }
  .auth-desc { margin-top: -0.125rem; color: rgba(0,0,0,0.75); }
  :global(.dark) .auth-desc { color: rgba(255,255,255,0.75); }
  .auth-link { color: rgba(37,99,235,0.85); }
  :global(.dark) .auth-link { color: rgba(59,130,246,0.85); }
  .auth-link::after { content: " ↗"; }
  .text-sm { font-size: 0.875rem; }
  .input-wrap { position: relative; margin-top: 4ch; }
  .auth-input { padding: 0.625rem 0.625rem 0.625rem 0.625rem; padding-top: 1rem; width: 100%; font-size: 16px; color: #000; background: transparent; border-radius: 0.5rem; outline: none; box-shadow: 0 0 0 1px rgba(0,0,0,0.58); }
  :global(.dark) .auth-input { color: #fff; box-shadow: 0 0 0 1px rgba(255,255,255,0.5); }
  .auth-input:focus { box-shadow: 0 0 0 2px #2563eb; }
  .auth-label { position: absolute; font-size: 0.875rem; color: rgba(0,0,0,0.75); transition: all 300ms; transform: translateY(-1rem) scale(0.85); padding: 0 0.375rem; top: 0.5rem; left: 0.25rem; z-index: 10; transform-origin: left; background: #fff; }
  :global(.dark) .auth-label { color: rgba(255,255,255,0.75); background: #000; }
  .profile-card { box-shadow: 0 0 0 1px rgba(0,0,0,0.58); margin-bottom: 1ch; padding: 0.25rem; border-radius: 0.375rem; }
  :global(.dark) .profile-card { box-shadow: 0 0 0 1px rgba(255,255,255,0.5); }
  .font-bold { font-weight: 700; }
  .status-badge { font-size: 0.75rem; background: #ca8a04; color: #fff; padding: 0.25rem; border-radius: 0.375rem; }
  :global(.dark) .status-badge { background: #eab308; color: #000; }
  .uid-badge { font-size: 0.625rem; background: rgba(0,0,0,0.58); color: #fff; padding: 0.125rem; }
  :global(.dark) .uid-badge { background: rgba(255,255,255,0.5); color: #000; }
  .btn-primary { width: 100%; font-size: 0.875rem; background: #2563eb; color: #fff; border-radius: 0.5rem; margin-top: 0.625rem; padding: 0.5rem; border: none; cursor: pointer; }
  :global(.dark) .btn-primary { background: #3b82f6; color: #000; }
  .btn-secondary { width: 100%; font-size: 0.875rem; background: rgba(0,0,0,0.25); color: #000; border-radius: 0.5rem; margin-top: 0.625rem; padding: 0.5rem; border: none; cursor: pointer; }
  :global(.dark) .btn-secondary { background: rgba(255,255,255,0.15); color: #fff; }
  .spinner { width: 1.2em; height: 1.2em; display: inline; animation: spin 0.75s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>


<div
  class="auth-root"
  style="background-size: 40px 40px;
  background-image: radial-gradient(circle, #FFF 1px, rgba(0, 0, 0, 0) 1px);"
>
  <div
    class="auth-card"
    class:pointer-events-none={staging.loading}
  >
    <div class="auth-header">
      <p class="auth-sub">
        Svara-JioSaavn Authenticator<br />development beta
      </p>
      <SvaraLogo class="logo-sm" />
      <svg
        role="img"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        class="logo-jio"
        ><title>Jio</title><path
          d="M12 0A12 12 0 1 1 0 12 12 12 0 0 1 12 0m5.587 14.559c-.883 0-1.49-.648-1.49-1.574 0-.912.62-1.56 1.49-1.56s1.491.648 1.491 1.573c0 .897-.634 1.56-1.49 1.56zm.03-5.152c-2.265 0-3.772 1.437-3.772 3.576 0 2.195 1.451 3.604 3.729 3.604 2.264 0 3.755-1.409 3.755-3.59 0-2.153-1.475-3.59-3.713-3.59zM11.78 6.272c-.856 0-1.395.483-1.395 1.243 0 .774.552 1.257 1.435 1.257.857 0 1.395-.483 1.395-1.257s-.552-1.243-1.435-1.243m.152 3.204h-.277c-.675 0-1.187.317-1.187 1.285v4.42c0 .98.496 1.284 1.216 1.284h.275c.677 0 1.16-.33 1.16-1.285v-4.419c0-.995-.47-1.285-1.187-1.285M8.316 7.392h-.4c-.76 0-1.174.43-1.174 1.285v4.13c0 1.063-.36 1.436-1.2 1.436-.662 0-1.201-.29-1.63-.816C3.87 13.373 3 13.786 3 14.81c0 1.104 1.035 1.781 2.955 1.781 2.334 0 3.563-1.173 3.563-3.742V8.675c0-.856-.413-1.283-1.202-1.283"
        /></svg
      >
    </div>
    <div class="divider"></div>
    <h1 class="auth-title">
      {#if staging.phase == "complete"}JioSaavn Link Success!{:else}Link
        JioSaavn{/if}
    </h1>
    <p class="auth-desc">
      {#if staging.phase == "complete"}Authorized Svara access to your JioSaavn
        account.{:else}
        Authorize Svara access to your JioSaavn account.{/if}
      {#if staging.phase == "email"}No JioSaavn email address?
        <a
          class="auth-link"
          href="https://help.jiosaavn.com/hc/en-us/articles/360020256612-How-do-I-change-or-add-my-name-email-ID-or-mobile-number-on-my-account"
          target="_blank"
        >
          Learn how to add one
        </a>{:else if staging.phase == "password"}<span class="text-sm"
          >Your credentials are used only for authentication and never stored.
          An OTP will be sent to {staging.infoBuild.email}.</span
        >{:else if staging.phase == "otp"}Continue with the OTP delivered to {staging
          .infoBuild.email}.
      {/if}
    </p>
    <div class="input-wrap">
      {#if staging.phase == "email"}
        <input
          type="email"
          autocomplete="email"
          spellcheck="false"
          inputmode="email"
          id="email-input"
          class="auth-input"
          placeholder=" "
          bind:this={inputs.email.ele}
          bind:value={inputs.email.value}
        />
        <label
          for="email-input"
          class="auth-label"
          >email address</label
        >
      {:else if staging.phase == "password"}
        <input
          type="password"
          autocomplete="current-password"
          inputmode="text"
          spellcheck="false"
          id="password-input"
          minlength="7"
          class="auth-input"
          placeholder=" "
          bind:this={inputs.password.ele}
          bind:value={inputs.password.value}
        />
        <label
          for="password-input"
          class="auth-label"
        >
          password</label
        >
      {:else if staging.phase == "otp"}
        <input
          type="text"
          id="otp-input"
          inputmode="numeric"
          autocomplete="one-time-code"
          aria-label="one-time password"
          pattern="\d*"
          maxlength="10"
          class="auth-input"
          placeholder=" "
          bind:this={inputs.otp.ele}
          bind:value={inputs.otp.value}
        />
        <label
          for="otp-input"
          class="auth-label"
        >
          one-time password</label
        >
      {:else if staging.phase == "complete"}
        <div
          class="profile-card"
        >
          <p class="font-bold">
            <span
              class="status-badge"
              >{staging.infoBuild.profile.status}</span
            >
            {staging.infoBuild.profile.firstname} ({staging.infoBuild.profile
              .username})
          </p>
          <span
            class="uid-badge"
            >SVARAJIOSAAVN_ {staging.infoBuild.profile.uid}</span
          >
        </div>
      {/if}
      {#if staging.phase === "complete"}
        <!-- no continue button needed -->
      {/if}
    </div>

    {#if staging.phase !== "complete"}
    <button
      onclick={handleContinue}
      type="button"
      class="btn-primary"
      class:animate-pulse={staging.loading}
      disabled={staging.loading}
    >
      {#if staging.loading}
        <svg
          transition:fade={{ duration: 500 }}
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          class="spinner"
          style="animation-duration: 0.75s;"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
          />
        </svg>
      {/if}

      <span>continue</span>
    </button>
    {/if}
    {#if staging.phase == "email" && staging.loading == false}
      <button
        transition:fade={{ duration: 500 }}
        onclick={() => {
          window.location.hash = "#dash";
        }}
        type="button"
        class="btn-secondary"
        class:animate-pulse={staging.loading}
      >
        <span>cancel</span>
      </button>
    {/if}
  </div>
</div>
