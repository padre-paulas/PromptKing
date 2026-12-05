const promptGallery = document.querySelector("#prompt-gallery");

if (promptGallery) {
  const track = promptGallery.querySelector("#prompt-gallery-track");
  const previousButton = promptGallery.querySelector("[data-gallery-prev]");
  const nextButton = promptGallery.querySelector("[data-gallery-next]");
  const status = promptGallery.querySelector("#prompt-gallery-status");
  const cards = [...track.querySelectorAll("article")];

  function updateControls() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    previousButton.disabled = track.scrollLeft <= 1;
    nextButton.disabled = maxScroll <= 1 || track.scrollLeft >= maxScroll - 1;
  }

  function scrollByCard(direction) {
    const firstCard = cards[0];
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = firstCard.getBoundingClientRect().width + gap;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      track.scrollLeft += distance * direction;
      return;
    }

    track.scrollBy({ left: distance * direction, behavior: "smooth" });
  }

  previousButton.addEventListener("click", () => scrollByCard(-1));
  nextButton.addEventListener("click", () => scrollByCard(1));
  track.addEventListener("scroll", updateControls, { passive: true });
  window.addEventListener("resize", updateControls, { passive: true });

  promptGallery.querySelectorAll("[data-copy-prompt]").forEach((button) => {
    button.addEventListener("click", async () => {
      const prompt = promptGallery.querySelector(`#${button.getAttribute("aria-describedby")}`);

      if (!prompt) {
        status.textContent = "This prompt is unavailable.";
        return;
      }

      try {
        if (!navigator.clipboard || !window.isSecureContext) {
          throw new Error("Clipboard access is unavailable in this context.");
        }

        await navigator.clipboard.writeText(prompt.textContent.trim());
        status.textContent = "Prompt copied. Paste it into your AI image generator.";
      } catch {
        status.textContent = "Copy is unavailable. Select and copy the prompt text above.";
      }
    });

    button.disabled = false;
  });

  updateControls();
}
