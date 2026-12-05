(() => {
  const section = document.querySelector("#community-voices");
  if (!section) return;

  const track = section.querySelector("#testimonial-track");
  const previousButton = section.querySelector("[data-testimonial-prev]");
  const nextButton = section.querySelector("[data-testimonial-next]");
  const status = section.querySelector("#testimonial-status");

  if (!track || !previousButton || !nextButton || !status) {
    console.error("Testimonial carousel could not initialize: required elements are missing.");
    return;
  }

  const slides = [...track.querySelectorAll('[aria-roledescription="slide"]')];
  if (slides.length === 0) {
    console.error("Testimonial carousel could not initialize: no testimonial slides were found.");
    return;
  }

  function getCurrentIndex() {
    const trackLeft = track.getBoundingClientRect().left;
    let activeIndex = 0;
    let smallestDistance = Number.POSITIVE_INFINITY;

    slides.forEach((slide, index) => {
      const distance = Math.abs(slide.getBoundingClientRect().left - trackLeft);
      if (distance < smallestDistance) {
        activeIndex = index;
        smallestDistance = distance;
      }
    });

    return activeIndex;
  }

  function getVisibleCount() {
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const slideWidth = slides[0].getBoundingClientRect().width;
    return Math.max(1, Math.round((track.clientWidth + gap) / (slideWidth + gap)));
  }

  function updateControls() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    previousButton.disabled = track.scrollLeft <= 1;
    nextButton.disabled = maxScroll <= 1 || track.scrollLeft >= maxScroll - 1;
  }

  function updateStatus() {
    const first = getCurrentIndex() + 1;
    const last = Math.min(first + getVisibleCount() - 1, slides.length);
    status.textContent = `Showing testimonials ${first}–${last} of ${slides.length}.`;
  }

  function scrollBySlide(direction) {
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = slides[0].getBoundingClientRect().width + gap;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      track.scrollLeft += distance * direction;
      return;
    }

    track.scrollBy({ left: distance * direction, behavior: "smooth" });
  }

  previousButton.addEventListener("click", () => scrollBySlide(-1));
  nextButton.addEventListener("click", () => scrollBySlide(1));

  let statusTimer;
  track.addEventListener(
    "scroll",
    () => {
      updateControls();
      window.clearTimeout(statusTimer);
      statusTimer = window.setTimeout(updateStatus, 180);
    },
    { passive: true },
  );

  window.addEventListener("resize", updateControls, { passive: true });

  previousButton.disabled = false;
  nextButton.disabled = false;
  updateControls();
})();
