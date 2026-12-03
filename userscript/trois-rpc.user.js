// ==UserScript==
// @name         TROIS.ID -> Discord RPC bridge
// @namespace    trois-rpc
// @downloadURL  https://github.com/finism/trois-rpc/raw/main/userscript/trois-rpc.user.js
// @updateURL    https://github.com/finism/trois-rpc/raw/main/userscript/trois-rpc.user.js
// @version      1.2.1
// @description  Capture le morceau en cours d'écoute sur trois.id et l'envoie à un bridge local pour piloter la Rich Presence Discord
// @match        https://trois.id/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// ==/UserScript==

(function () {
  "use strict";

  const BRIDGE_URL = "http://127.0.0.1:9877";

  // Marqueur visible dans l'inspecteur (<html data-trois-rpc>) pour vérifier que le script tourne.
  document.documentElement.dataset.troisRpc = "1.2.1";

  let current = {
    track: null,
    alias: null,
    album: null,
  };

  let lastSentAt = 0;
  const MIN_INTERVAL_MS = 4000; // on n'envoie pas plus souvent que ça sauf évènement important

  function post(path, body) {
    try {
      GM_xmlhttpRequest({
        method: "POST",
        url: BRIDGE_URL + path,
        data: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        // Le bridge local peut ne pas tourner : on ignore silencieusement l'échec
        onerror: () => {},
        ontimeout: () => {},
      });
    } catch (e) {
      // Bridge probablement non lancé, on ignore
    }
  }

  function sendUpdate(force) {
    const audio = getAudioEl();
    if (!audio || !current.track) return;

    const now = Date.now();
    if (!force && now - lastSentAt < MIN_INTERVAL_MS) return;
    lastSentAt = now;

    post("/update", {
      track: current.track,
      alias: current.alias,
      album: current.album,
      currentTime: audio.currentTime,
      duration: Number.isFinite(audio.duration) ? audio.duration : null,
      paused: audio.paused,
    });
  }

  function sendStop() {
    post("/stop", {});
  }

  // fetch() est patché avant le chargement du site (run-at document-start) pour lire
  // titre, artiste et album dans les heartbeats envoyés à /api/live/heartbeat
  const win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  const originalFetch = win.fetch;

  win.fetch = function (input, init) {
    try {
      // input peut être une string, un objet URL ou un Request
      const url = input?.url ?? String(input);
      const method = (init?.method || (typeof input === "object" && input?.method) || "GET").toUpperCase();

      if (url && url.includes("/api/live/heartbeat") && method === "POST") {
        let bodyText = init?.body;
        if (bodyText && typeof bodyText === "string") {
          try {
            const payload = JSON.parse(bodyText);
            if (payload && payload.track) {
              current = {
                track: payload.track,
                alias: payload.alias ?? null,
                album: payload.album ?? null,
              };
              sendUpdate(true);
            }
          } catch (e) {
            // JSON non parsable, on ignore
          }
        }
      }
    } catch (e) {
      // On ne doit jamais casser le fetch du site à cause de ce script
    }

    return originalFetch.apply(this, arguments);
  };

  // Le son passe par un new Audio() qui n'est jamais ajouté à la page : on intercepte
  // play() pour récupérer l'élément et écouter ses events
  let boundAudio = null;

  function getAudioEl() {
    return boundAudio || document.querySelector("audio");
  }

  function bindAudio(audio) {
    if (audio === boundAudio) return;
    boundAudio = audio;
    audio.addEventListener("play", () => sendUpdate(true));
    audio.addEventListener("pause", () => sendUpdate(true));
    audio.addEventListener("seeked", () => sendUpdate(true));
    audio.addEventListener("loadedmetadata", () => sendUpdate(true));
    audio.addEventListener("timeupdate", () => sendUpdate(false));
    audio.addEventListener("ended", () => {
      // On oublie le morceau fini : le suivant ne s'affichera qu'à son heartbeat,
      // au lieu d'afficher l'ancien titre avec la progression du nouveau.
      current.track = null;
      sendStop();
    });
  }

  const mediaProto = win.HTMLMediaElement.prototype;
  const originalPlay = mediaProto.play;
  mediaProto.play = function () {
    try {
      if (this.tagName === "AUDIO") bindAudio(this);
    } catch (e) {
      // Ne jamais empêcher la lecture à cause de ce script
    }
    return originalPlay.apply(this, arguments);
  };

  // En quittant la page, on prévient le bridge pour effacer la présence sans attendre le délai
  window.addEventListener("pagehide", sendStop);
})();
