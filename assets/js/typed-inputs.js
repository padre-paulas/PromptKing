(() => {
  "use strict";

  const typedInputs = document.querySelectorAll(
    "[data-typed-input][data-typed-strings]",
  );

  if (!typedInputs.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const canAnimate =
    !prefersReducedMotion && typeof window.Typed === "function";

  const controllers = new Map();

  typedInputs.forEach((input) => {
    let strings;

    try {
      strings = JSON.parse(input.dataset.typedStrings);
    } catch {
      console.warn(
        "Typed input skipped: data-typed-strings must contain a JSON array.",
        input,
      );
      return;
    }

    if (
      !Array.isArray(strings) ||
      !strings.length ||
      !strings.every((item) => typeof item === "string")
    ) {
      console.warn(
        "Typed input skipped: data-typed-strings must contain one or more strings.",
        input,
      );
      return;
    }

    input.placeholder = strings[0];

    const typeSpeed = Number.parseInt(input.dataset.typedSpeed, 10) || 48;
    const backSpeed = Number.parseInt(input.dataset.typedBackSpeed, 10) || 28;
    const backDelay = Number.parseInt(input.dataset.typedBackDelay, 10) || 1500;

    let typed = null;
    let isVisible = false;

    const createTyped = () =>
      new window.Typed(input, {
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

    const startAnimation = () => {
      if (
        !canAnimate ||
        !isVisible ||
        input.value ||
        document.activeElement === input
      ) {
        return;
      }

      if (!typed) {
        typed = createTyped();
      } else {
        typed.start();
      }
    };

    const stopAnimation = () => {
      typed?.stop();
    };

    input.addEventListener("focus", () => {
      stopAnimation();
      input.placeholder = "";
    });

    input.addEventListener("input", stopAnimation);

    input.addEventListener("blur", () => {
      if (input.value) return;

      if (typed) {
        typed.destroy();
        typed = null;
      }

      if (canAnimate && isVisible) {
        typed = createTyped();
      } else {
        input.placeholder = strings[0];
      }
    });

    controllers.set(input, {
      setVisible(visible) {
        isVisible = visible;
        if (visible) {
          startAnimation();
        } else {
          stopAnimation();
        }
      },
    });
  });

  if (!canAnimate || controllers.size === 0) return;

  if (typeof IntersectionObserver === "function") {
    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          controllers.get(entry.target)?.setVisible(entry.isIntersecting);
        });
      },
      { threshold: 0.1 },
    );

    controllers.forEach((_, input) => visibilityObserver.observe(input));
  } else {
    controllers.forEach((controller) => controller.setVisible(true));
  }
})();
