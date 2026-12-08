(() => {
  "use strict";

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  function initScrollCarousel({
    track,
    previousButton,
    nextButton,
    items,
    onScrollSettled,
  }) {
    if (!track || !previousButton || !nextButton || !items.length) {
      return;
    }

    let stepDistance = 0;
    let visibleCount = 1;
    let maxScroll = 0;
    let scrollRafId = null;
    let settledTimer = null;

    function applyControlStates(scrollLeft) {
      const disablePrev = scrollLeft <= 1;
      const disableNext = maxScroll <= 1 || scrollLeft >= maxScroll - 1;

      if (previousButton.disabled !== disablePrev) {
        previousButton.disabled = disablePrev;
      }
      if (nextButton.disabled !== disableNext) {
        nextButton.disabled = disableNext;
      }
    }

    function measureAndSync() {
      // Read phase: gather all layout metrics before mutating DOM.
      const firstItemWidth = items[0].getBoundingClientRect().width;
      const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
      const clientWidth = track.clientWidth;
      const scrollWidth = track.scrollWidth;
      const scrollLeft = track.scrollLeft;

      stepDistance = firstItemWidth + gap;
      visibleCount =
        stepDistance > 0
          ? Math.max(1, Math.round((clientWidth + gap) / stepDistance))
          : 1;
      maxScroll = Math.max(0, scrollWidth - clientWidth);

      // Write phase: update button states only when values change.
      applyControlStates(scrollLeft);
    }

    function scheduleMeasure() {
      if (scrollRafId !== null) return;
      scrollRafId = window.requestAnimationFrame(() => {
        scrollRafId = null;
        measureAndSync();
      });
    }

    function scrollByItem(direction) {
      if (stepDistance <= 0) {
        measureAndSync();
      }
      if (stepDistance <= 0) return;

      const delta = stepDistance * direction;
      if (reducedMotionQuery.matches) {
        track.scrollLeft += delta;
        return;
      }

      track.scrollBy({ left: delta, behavior: "smooth" });
    }

    previousButton.addEventListener("click", () => scrollByItem(-1));
    nextButton.addEventListener("click", () => scrollByItem(1));

    track.addEventListener(
      "scroll",
      () => {
        if (scrollRafId === null) {
          scrollRafId = window.requestAnimationFrame(() => {
            scrollRafId = null;
            applyControlStates(track.scrollLeft);
          });
        }

        if (typeof onScrollSettled === "function") {
          window.clearTimeout(settledTimer);
          settledTimer = window.setTimeout(() => {
            const currentIndex =
              stepDistance > 0
                ? Math.max(
                    0,
                    Math.min(
                      items.length - 1,
                      Math.round(track.scrollLeft / stepDistance),
                    ),
                  )
                : 0;
            onScrollSettled(currentIndex, visibleCount, items.length);
          }, 180);
        }
      },
      { passive: true },
    );

    if (typeof ResizeObserver === "function") {
      const resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(track);
    } else {
      window.addEventListener("resize", scheduleMeasure, { passive: true });
    }

    scheduleMeasure();
  }

  // 1. Prompt Inspiration Gallery
  const promptGallery = document.querySelector("#prompt-gallery");
  if (promptGallery) {
    const track = promptGallery.querySelector("#prompt-gallery-track");
    const previousButton = promptGallery.querySelector("[data-gallery-prev]");
    const nextButton = promptGallery.querySelector("[data-gallery-next]");
    const status = promptGallery.querySelector("#prompt-gallery-status");
    const cards = track ? [...track.querySelectorAll("article")] : [];

    initScrollCarousel({
      track,
      previousButton,
      nextButton,
      items: cards,
    });

    // Enable copy buttons once and handle clicks via a single delegated listener.
    promptGallery.querySelectorAll("[data-copy-prompt]").forEach((button) => {
      button.disabled = false;
    });

    promptGallery.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-copy-prompt]");
      if (!button || !promptGallery.contains(button) || !status) return;

      const promptId = button.getAttribute("aria-describedby");
      const prompt = promptId
        ? promptGallery.querySelector(`#${promptId}`)
        : null;

      if (!prompt) {
        status.textContent = "This prompt is unavailable.";
        return;
      }

      try {
        if (!navigator.clipboard || !window.isSecureContext) {
          throw new Error("Clipboard access is unavailable in this context.");
        }

        await navigator.clipboard.writeText(prompt.textContent.trim());
        status.textContent =
          "Prompt copied. Paste it into your AI image generator.";
      } catch {
        status.textContent =
          "Copy is unavailable. Select and copy the prompt text above.";
      }
    });
  }

  // 2. Community Voices Testimonials Carousel
  const voicesSection = document.querySelector("#community-voices");
  if (voicesSection) {
    const track = voicesSection.querySelector("#testimonial-track");
    const previousButton = voicesSection.querySelector(
      "[data-testimonial-prev]",
    );
    const nextButton = voicesSection.querySelector("[data-testimonial-next]");
    const status = voicesSection.querySelector("#testimonial-status");

    if (!track || !previousButton || !nextButton || !status) {
      console.error(
        "Testimonial carousel could not initialize: required elements are missing.",
      );
      return;
    }

    const slides = [
      ...track.querySelectorAll('[aria-roledescription="slide"]'),
    ];
    if (slides.length === 0) {
      console.error(
        "Testimonial carousel could not initialize: no testimonial slides were found.",
      );
      return;
    }

    initScrollCarousel({
      track,
      previousButton,
      nextButton,
      items: slides,
      onScrollSettled(currentIndex, visibleCount, total) {
        const first = currentIndex + 1;
        const last = Math.min(first + visibleCount - 1, total);
        status.textContent = `Showing testimonials ${first}–${last} of ${total}.`;
      },
    });
  }
})();
