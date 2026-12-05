(() => {
  const typedInputs = document.querySelectorAll(
    "[data-typed-input][data-typed-strings]",
  );

  if (!typedInputs.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  typedInputs.forEach((input) => {
    let strings;

    try {
      strings = JSON.parse(input.dataset.typedStrings);
    } catch {
      console.warn("Typed input skipped: data-typed-strings must contain a JSON array.", input);
      return;
    }

    if (!Array.isArray(strings) || !strings.length || !strings.every((item) => typeof item === "string")) {
      console.warn("Typed input skipped: data-typed-strings must contain one or more strings.", input);
      return;
    }

    input.placeholder = strings[0];

    const createTyped = () => {
      const typeSpeed = Number.parseInt(input.dataset.typedSpeed, 10) || 48;
      const backSpeed = Number.parseInt(input.dataset.typedBackSpeed, 10) || 28;
      const backDelay = Number.parseInt(input.dataset.typedBackDelay, 10) || 1500;

      return new window.Typed(input, {
        strings,
        typeSpeed,
        backSpeed,
        backDelay,
        loop: true,
        smartBackspace: true,
        showCursor: false,
        attr: "placeholder",
        bindInputFocusEvents: false,
      });
    };

    let typed = null;

    if (
      !prefersReducedMotion &&
      !input.value &&
      typeof window.Typed === "function"
    ) {
      typed = createTyped();
    }

    input.addEventListener("focus", () => {
      typed?.stop();
      input.placeholder = "";
    });
    input.addEventListener("input", () => typed?.stop());
    input.addEventListener("blur", function restartEmptyPlaceholder() {
      if (input.value) return;

      if (typed) {
        // Recreate Typed so its paused state cannot block the restarted animation.
        typed.destroy();
        typed = createTyped();
      } else {
        input.placeholder = strings[0];
      }
    });
  });
})();
