// Работает внутри страницы: находит плеер (у VK он не в DOM) и читает название трека
(() => {
  let media = null;
  let notice = "";
  const handlers = {};
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (!this.muted) media = this;
    return play.apply(this, args);
  };
  document.addEventListener("playing", e => { if (!e.target.muted) media = e.target; }, true);
  if (navigator.mediaSession) {
    const set = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (name, fn) => { handlers[name] = fn; set(name, fn); };
  }
  setInterval(() => {
    if (!media || !media.currentSrc) return;
    const m = navigator.mediaSession?.metadata;
    window.postMessage({ pcIsland: "state", state: {
      title: m?.title || document.title, artist: m?.artist || location.hostname,
      art: m?.artwork?.[m.artwork.length - 1]?.src || "",
      position: media.currentTime || 0, duration: Number.isFinite(media.duration) ? media.duration : 0,
      playing: !media.paused && !media.ended, loop: media.loop, notice,
      video: media.tagName === "VIDEO" && media.videoWidth > 0 && location.hostname !== "music.youtube.com"
    } }, location.origin);
  }, 1000);
  window.addEventListener("message", e => {
    if (e.source !== window || e.data?.pcIsland !== "command" || !media) return;
    const c = e.data.command;
    if (c === "toggle") return media.paused ? media.play() : media.pause();
    if (c === "repeat") return (media.loop = !media.loop);
    if (c === "back10") return (media.currentTime = Math.max(0, media.currentTime - 10));
    if (c === "fwd10") return (media.currentTime += 10);
    if (c === "shuffle") {
      const button = [...document.querySelectorAll('button, [role="button"], [class*="shuffle"]')].find(el =>
        /shuffle|перемеш|случайн/i.test(`${el.getAttribute("aria-label")} ${el.title} ${el.getAttribute("class")} ${el.dataset.testid}`));
      if (button) return button.click();
      notice = "Кнопка перемешивания на этой странице не найдена";
      return setTimeout(() => (notice = ""), 3000);
    }
    const action = c === "next" ? "nexttrack" : "previoustrack";
    if (handlers[action]) handlers[action]({ action });
    else document.querySelector(c === "next" ? ".ytp-next-button" : ".ytp-prev-button")?.click();
  });
})();
