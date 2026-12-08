(() => {
  "use strict";

  // 1. Promo Video autoplay/pause on visibility + CTA jump
  const promoVideo = document.querySelector("#promo-video-player");
  const promoVideoLink = document.querySelector(
    'a[href="#promo-video-player"]',
  );

  if (promoVideo && promoVideoLink) {
    promoVideoLink.addEventListener("click", (event) => {
      event.preventDefault();
      history.pushState(null, "", "#promo-video-player");
      promoVideo.currentTime = 0;
      promoVideo.muted = false;
      promoVideo.play().catch(() => {});
      promoVideo.scrollIntoView({ block: "center", inline: "nearest" });
    });
  }

  if (promoVideo && typeof IntersectionObserver === "function") {
    const promoVideoObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (promoVideo.paused) {
            promoVideo.muted = true;
            promoVideo.play().catch(() => {});
          }
        } else if (!promoVideo.paused) {
          promoVideo.pause();
        }
      },
      { threshold: 0.25 },
    );
    promoVideoObserver.observe(promoVideo);
  }

  // 2. Tournament search with pre-indexed text (zero DOM text traversal on input)
  const searchInput = document.querySelector("#tournament-search");
  const emptyState = document.querySelector("#empty-state");
  const resultsStatus = document.querySelector("#search-results-status");
  const indexedCards = [...document.querySelectorAll(".tournament-card")].map(
    (card) => ({
      card,
      searchable:
        `${card.dataset.search || ""} ${card.textContent || ""}`.toLowerCase(),
    }),
  );

  if (searchInput && emptyState && resultsStatus && indexedCards.length > 0) {
    let resultsAnnouncementTimer = null;

    function filterTournaments() {
      const query = searchInput.value.trim().toLowerCase();
      let visibleCount = 0;

      for (let i = 0; i < indexedCards.length; i += 1) {
        const entry = indexedCards[i];
        const matches = query === "" || entry.searchable.includes(query);
        if (entry.card.hidden !== !matches) {
          entry.card.hidden = !matches;
        }
        if (matches) visibleCount += 1;
      }

      emptyState.hidden = visibleCount !== 0;

      window.clearTimeout(resultsAnnouncementTimer);
      resultsAnnouncementTimer = window.setTimeout(() => {
        resultsStatus.textContent = query
          ? visibleCount === 0
            ? "No duels found."
            : `${visibleCount} ${visibleCount === 1 ? "duel" : "duels"} found.`
          : `Showing all ${visibleCount} duels.`;
      }, 250);
    }

    searchInput.addEventListener("input", filterTournaments);

    document.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchInput) {
        searchInput.value = "";
        filterTournaments();
        searchInput.blur();
      }
    });
  }

  // 3. Demo Signup Form with cached status node
  const signupForm = document.querySelector("#signup-form");
  const formMessage = document.querySelector("#form-message");

  if (signupForm && formMessage) {
    signupForm.addEventListener("submit", (event) => {
      event.preventDefault();
      formMessage.textContent =
        "Demo only: profile creation is not connected yet.";
      formMessage.classList.add("form-success");
    });
  }
})();
