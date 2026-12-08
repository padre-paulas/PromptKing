(() => {
  "use strict";

  const MIN_PROMPT_LENGTH = 10;
  const MAX_PROMPT_LENGTH = 300;
  const API_ENDPOINT = "/api/generate";
  const REQUEST_TIMEOUT_MS = 35000;
  const CANVAS_WIDTH = 32;
  const CANVAS_HEIGHT = 24;
  const SEMANTIC_WEIGHT = 0.75;
  const VISUAL_WEIGHT = 0.25;
  const BLANK_IMAGE_SRC =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  const IMAGE_CLEAR_DELAY_MS = 320;
  const IMAGE_REVEAL_MS = 460;

  const referenceSelect = document.querySelector("#reference-select");
  const modelSelect = document.querySelector("#model-select");
  const referenceImage = document.querySelector("#reference-image");
  const generatedFigure = document.querySelector("#generated-figure");
  const generatedBox = document.querySelector("#generated-box");
  const generatedPlaceholderText = document.querySelector(
    "#generated-placeholder-text",
  );
  const generatedImage = document.querySelector("#generated-image");
  const promptInput = document.querySelector("#prompt-input");
  const charCounter = document.querySelector("#char-counter");
  const generateBtn = document.querySelector("#generate-btn");
  const generateBtnLabel = document.querySelector("#generate-btn-label");
  const generateBtnArrow = document.querySelector("#generate-btn-arrow");
  const similarityScore = document.querySelector("#similarity-score");
  const errorPrompt = document.querySelector("#error-prompt");
  const statusMessage = document.querySelector("#status-message");

  const requiredElements = [
    referenceSelect,
    referenceImage,
    generatedBox,
    generatedImage,
    promptInput,
    charCounter,
    generateBtn,
    similarityScore,
    errorPrompt,
    statusMessage,
  ];

  if (requiredElements.some((element) => !element)) {
    console.error(
      "Prompt demo could not initialize: one or more required DOM elements are missing.",
    );
    return;
  }

  const form = promptInput.closest("form");
  const segmenter =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;

  let isGenerating = false;
  let activeController = null;
  let requestSequence = 0;
  let hasUserTyped = false;
  let clearImageTimer = null;

  function countCharacters(value) {
    if (!value) return 0;

    let count = 0;
    if (segmenter) {
      for (const _ of segmenter.segment(value)) {
        count += 1;
      }
      return count;
    }

    for (const _ of value) {
      count += 1;
    }
    return count;
  }

  function isSafeImageSrc(src) {
    if (typeof src !== "string") return false;
    const trimmed = src.trim();
    if (!trimmed) return false;

    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
      return true;
    }

    if (/^(https?:\/\/|\/|\.{1,2}\/|assets\/)/i.test(trimmed)) {
      return true;
    }

    return false;
  }

  function setError(message, markPromptInvalid = false) {
    const safeMessage = typeof message === "string" ? message : "";
    errorPrompt.textContent = safeMessage;
    errorPrompt.hidden = safeMessage.length === 0;

    if (markPromptInvalid && safeMessage.length > 0) {
      promptInput.setAttribute("aria-invalid", "true");
    } else {
      promptInput.removeAttribute("aria-invalid");
    }
  }

  function setStatus(message) {
    statusMessage.textContent = typeof message === "string" ? message : "";
  }

  function setSimilarityDisplay(score) {
    if (score === null || score === undefined) {
      similarityScore.textContent = "Similarity: —%";
      return;
    }

    const numericScore = Number(score);
    if (!Number.isFinite(numericScore)) {
      similarityScore.textContent = "Similarity: 0%";
      return;
    }

    const safeScore = Math.round(Math.max(0, Math.min(100, numericScore)));
    similarityScore.textContent = `Similarity: ${safeScore}%`;
  }

  function setGenerateButtonLoading(loading) {
    generateBtn.dataset.loading = String(loading);
    generateBtn.setAttribute("aria-busy", String(loading));
    generateBtn.setAttribute(
      "aria-disabled",
      String(loading || generateBtn.disabled),
    );

    if (loading) {
      generateBtn.disabled = true;
    }

    if (generateBtnLabel) {
      generateBtnLabel.textContent = loading ? "Generating..." : "Generate";
    }

    if (generateBtnArrow) {
      generateBtnArrow.hidden = loading;
    }
  }

  function waitForImageShown(expectedRequestId) {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    return new Promise((resolve) => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (reducedMotion || expectedRequestId !== requestSequence) {
            resolve();
            return;
          }
          window.setTimeout(resolve, IMAGE_REVEAL_MS);
        });
      });
    });
  }

  function setGeneratedBoxState(state) {
    if (clearImageTimer !== null) {
      window.clearTimeout(clearImageTimer);
      clearImageTimer = null;
    }

    const wasShowingResult = generatedBox.dataset.state === "result";
    const isWaitingOrLoading = state === "idle" || state === "loading";

    generatedBox.dataset.state = state;
    if (generatedFigure) {
      generatedFigure.dataset.state = state;
    }
    generatedBox.setAttribute("aria-busy", String(state === "loading"));
    generatedBox.classList.toggle("is-idle", state === "idle");
    generatedBox.classList.toggle("is-loading", state === "loading");
    generatedBox.classList.toggle("has-result", state === "result");
    generatedBox.classList.toggle("animate-pulse", state === "loading");

    if (generatedPlaceholderText) {
      generatedPlaceholderText.textContent =
        state === "loading"
          ? "Generating your recreation..."
          : "Your generated image will appear here";
    }

    generatedImage.hidden = false;
    generatedImage.setAttribute("aria-hidden", String(isWaitingOrLoading));

    if (isWaitingOrLoading) {
      if (wasShowingResult) {
        // Keep pixels visible during the fade-out & collapse transition, then clear.
        clearImageTimer = window.setTimeout(() => {
          clearImageTimer = null;
          if (generatedBox.dataset.state !== "result") {
            generatedImage.src = BLANK_IMAGE_SRC;
            generatedImage.alt = "";
          }
        }, IMAGE_CLEAR_DELAY_MS);
      } else {
        generatedImage.src = BLANK_IMAGE_SRC;
        generatedImage.alt = "";
      }
    }
  }

  function validatePrompt(rawValue, precomputedRawLength) {
    if (typeof rawValue !== "string") {
      return {
        valid: false,
        trimmed: "",
        length: 0,
        message: "Invalid prompt format.",
      };
    }

    const trimmed = rawValue.trim();
    const length =
      trimmed === rawValue && typeof precomputedRawLength === "number"
        ? precomputedRawLength
        : countCharacters(trimmed);

    if (length === 0) {
      return {
        valid: false,
        trimmed,
        length,
        message:
          "Enter an image prompt. Empty or whitespace-only input is not allowed.",
      };
    }

    if (length < MIN_PROMPT_LENGTH) {
      return {
        valid: false,
        trimmed,
        length,
        message: `Prompt is too short (${length}/${MIN_PROMPT_LENGTH}). Add more detail.`,
      };
    }

    if (length > MAX_PROMPT_LENGTH) {
      return {
        valid: false,
        trimmed,
        length,
        message: `Prompt is too long (${length}/${MAX_PROMPT_LENGTH}). Keep it under ${MAX_PROMPT_LENGTH} characters.`,
      };
    }

    return {
      valid: true,
      trimmed,
      length,
      message: "",
    };
  }

  function updateCounterAndControls(showInlineValidation = false) {
    const rawLength = countCharacters(promptInput.value);
    charCounter.textContent = `${rawLength} / ${MAX_PROMPT_LENGTH}`;

    const validation = validatePrompt(promptInput.value, rawLength);
    const shouldDisable = isGenerating || !validation.valid;
    generateBtn.disabled = shouldDisable;
    generateBtn.setAttribute("aria-disabled", String(shouldDisable));

    if (showInlineValidation) {
      if (!validation.valid) {
        setError(validation.message, true);
      } else {
        setError("", false);
      }
    } else if (validation.valid) {
      setError("", false);
    }

    return validation;
  }

  function getSelectedReference() {
    const option =
      referenceSelect.options && referenceSelect.selectedIndex >= 0
        ? referenceSelect.options[referenceSelect.selectedIndex]
        : null;

    if (!option) {
      return null;
    }

    const id = (option.dataset.id || option.value || "").trim();
    const src = (option.dataset.src || option.value || "").trim();
    const alt = (option.dataset.alt || option.textContent || "").trim();

    return { id, src, alt };
  }

  function ensureImageReady(imgElement) {
    return new Promise((resolve, reject) => {
      if (
        imgElement.complete &&
        imgElement.naturalWidth > 0 &&
        imgElement.naturalHeight > 0
      ) {
        resolve();
        return;
      }

      if (!imgElement.getAttribute("src")) {
        reject(new Error("Image is missing a valid source."));
        return;
      }

      const handleLoad = () => {
        cleanup();
        if (imgElement.naturalWidth > 0 && imgElement.naturalHeight > 0) {
          resolve();
        } else {
          reject(new Error("Image loaded with zero dimensions."));
        }
      };

      const handleError = () => {
        cleanup();
        reject(new Error("Failed to load image."));
      };

      const cleanup = () => {
        imgElement.removeEventListener("load", handleLoad);
        imgElement.removeEventListener("error", handleError);
      };

      imgElement.addEventListener("load", handleLoad, { once: true });
      imgElement.addEventListener("error", handleError, { once: true });
    });
  }

  function loadImageSrc(imgElement, src, altText) {
    return new Promise((resolve, reject) => {
      if (!isSafeImageSrc(src)) {
        reject(new Error("Received an invalid or unsafe image URL."));
        return;
      }

      if (imgElement === generatedImage && clearImageTimer !== null) {
        window.clearTimeout(clearImageTimer);
        clearImageTimer = null;
      }

      const handleLoad = () => {
        cleanup();
        if (imgElement.naturalWidth > 0 && imgElement.naturalHeight > 0) {
          resolve();
        } else {
          reject(new Error("Generated image is corrupted or empty."));
        }
      };

      const handleError = () => {
        cleanup();
        reject(new Error("Could not display the generated image."));
      };

      const cleanup = () => {
        imgElement.removeEventListener("load", handleLoad);
        imgElement.removeEventListener("error", handleError);
      };

      imgElement.addEventListener("load", handleLoad, { once: true });
      imgElement.addEventListener("error", handleError, { once: true });

      if (typeof altText === "string" && altText.length > 0) {
        imgElement.alt = altText;
      }

      imgElement.src = src;
    });
  }

  function extractNormalizedPixels(imgElement) {
    if (
      !imgElement ||
      !imgElement.complete ||
      imgElement.naturalWidth <= 0 ||
      imgElement.naturalHeight <= 0
    ) {
      throw new Error("Image is not fully loaded for comparison.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      throw new Error("2D Canvas is not supported for similarity scoring.");
    }

    // Center-crop to match CSS object-cover in the 4:3 comparison frames
    const targetAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
    const srcWidth = imgElement.naturalWidth;
    const srcHeight = imgElement.naturalHeight;
    const srcAspect = srcWidth / srcHeight;

    let cropX = 0;
    let cropY = 0;
    let cropW = srcWidth;
    let cropH = srcHeight;

    if (srcAspect > targetAspect) {
      cropW = srcHeight * targetAspect;
      cropX = (srcWidth - cropW) / 2;
    } else if (srcAspect < targetAspect) {
      cropH = srcWidth / targetAspect;
      cropY = (srcHeight - cropH) / 2;
    }

    context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    context.drawImage(
      imgElement,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
    );

    try {
      return context.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
    } catch {
      throw new Error("Unable to read image pixels due to CORS restrictions.");
    }
  }

  function calculateVisualSimilarity(refImg, genImg) {
    const refPixels = extractNormalizedPixels(refImg);
    const genPixels = extractNormalizedPixels(genImg);

    const pixelCount = CANVAS_WIDTH * CANVAS_HEIGHT;
    const expectedLength = pixelCount * 4;

    if (
      refPixels.length < expectedLength ||
      genPixels.length < expectedLength
    ) {
      throw new Error("Insufficient pixel data for comparison.");
    }

    let totalChannelDiff = 0;

    for (let i = 0; i < expectedLength; i += 4) {
      const diffR = Math.abs(refPixels[i] - genPixels[i]);
      const diffG = Math.abs(refPixels[i + 1] - genPixels[i + 1]);
      const diffB = Math.abs(refPixels[i + 2] - genPixels[i + 2]);
      totalChannelDiff += (diffR + diffG + diffB) / 3;
    }

    const avgDiff = totalChannelDiff / pixelCount;
    if (!Number.isFinite(avgDiff)) {
      return 0;
    }

    const rawPercent = (1 - avgDiff / 255) * 100;
    const clampedPercent = Math.max(0, Math.min(100, rawPercent));

    return Number.isFinite(clampedPercent) ? Math.round(clampedPercent) : 0;
  }

  function handleReferenceChange() {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }

    requestSequence += 1;
    isGenerating = false;
    setGenerateButtonLoading(false);

    const selected = getSelectedReference();
    if (!selected || !isSafeImageSrc(selected.src)) {
      setError("Could not load the selected reference image.", false);
      setGeneratedBoxState("idle");
      setSimilarityDisplay(null);
      updateCounterAndControls(false);
      return;
    }

    referenceImage.src = selected.src;
    referenceImage.alt = selected.alt || "Reference image";

    setGeneratedBoxState("idle");
    setSimilarityDisplay(null);
    setError("", false);
    setStatus("Reference image updated. Enter a prompt to generate.");
    updateCounterAndControls(hasUserTyped);
  }

  async function handleGenerate(event) {
    if (event) {
      event.preventDefault();
    }

    if (isGenerating) {
      return;
    }

    hasUserTyped = true;
    const validation = updateCounterAndControls(true);
    if (!validation.valid) {
      promptInput.focus();
      setStatus("Fix the prompt error before generating.");
      return;
    }

    const selected = getSelectedReference();
    if (!selected || !selected.id) {
      setError("Select a reference image before generating.", false);
      referenceSelect.focus();
      return;
    }

    if (activeController) {
      activeController.abort();
    }

    const controller = new AbortController();
    activeController = controller;
    const currentRequestId = ++requestSequence;
    let didTimeout = false;

    const timeoutId = window.setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    const modelTier =
      modelSelect && modelSelect.value === "quality" ? "quality" : "fast";

    isGenerating = true;
    setGenerateButtonLoading(true);
    if (document.activeElement === promptInput) {
      promptInput.blur();
    }
    setError("", false);
    setSimilarityDisplay(null);
    setGeneratedBoxState("loading");
    setStatus(
      modelTier === "quality"
        ? "Generating high-quality 4:3 image (FLUX.2)..."
        : "Generating image from your prompt...",
    );

    try {
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          prompt: validation.trimmed,
          referenceId: selected.id,
          modelTier,
        }),
        signal: controller.signal,
      });

      if (currentRequestId !== requestSequence) {
        return;
      }

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => null);
        const serverMessage =
          errorPayload && typeof errorPayload.error === "string"
            ? errorPayload.error.trim()
            : "";

        if (serverMessage) {
          throw new Error(serverMessage);
        }

        if (response.status === 429) {
          throw new Error(
            "Rate limit exceeded (HTTP 429). Please wait a moment and try again.",
          );
        }

        if (response.status >= 500) {
          throw new Error(
            `Generation service is temporarily unavailable (HTTP ${response.status}). Please try again later.`,
          );
        }

        throw new Error(
          `Request was rejected by the server (HTTP ${response.status}). Please check your input.`,
        );
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Server returned an invalid JSON response.");
      }

      const imageUrl =
        payload && typeof payload.imageUrl === "string"
          ? payload.imageUrl.trim()
          : "";

      if (!isSafeImageSrc(imageUrl)) {
        throw new Error("Server did not return a valid image.");
      }

      await Promise.all([
        ensureImageReady(referenceImage),
        loadImageSrc(
          generatedImage,
          imageUrl,
          `AI generated image for prompt: ${validation.trimmed}`,
        ),
      ]);

      if (typeof generatedImage.decode === "function") {
        await generatedImage.decode().catch(() => {});
      }

      if (currentRequestId !== requestSequence) {
        return;
      }

      setGeneratedBoxState("result");

      const visualSimilarity = calculateVisualSimilarity(
        referenceImage,
        generatedImage,
      );

      const rawSemantic =
        payload && typeof payload.semanticScore === "number"
          ? payload.semanticScore
          : null;
      const hasSemantic = rawSemantic !== null && Number.isFinite(rawSemantic);

      if (hasSemantic) {
        const clampedSemantic = Math.round(
          Math.max(0, Math.min(100, rawSemantic)),
        );
        const combinedScore = Math.round(
          clampedSemantic * SEMANTIC_WEIGHT + visualSimilarity * VISUAL_WEIGHT,
        );
        setSimilarityDisplay(combinedScore);
        setStatus(
          `Generation complete. Overall: ${combinedScore}% (Semantic AI: ${clampedSemantic}% · Color & Layout: ${visualSimilarity}%).`,
        );
      } else {
        setSimilarityDisplay(visualSimilarity);
        setStatus(
          `Generation complete. Visual similarity: ${visualSimilarity}%.`,
        );
      }

      await waitForImageShown(currentRequestId);
    } catch (error) {
      if (currentRequestId !== requestSequence) {
        return;
      }

      setGeneratedBoxState("idle");
      setSimilarityDisplay(null);

      if (error && error.name === "AbortError") {
        if (didTimeout) {
          setError(
            "Request timed out while waiting for the server. Please try again.",
            false,
          );
          setStatus("Error: generation request timed out.");
        }
        return;
      }

      const isNetworkError = error instanceof TypeError;
      const message = isNetworkError
        ? "Cannot reach /api/generate. Check your network connection or backend proxy."
        : error instanceof Error && error.message
          ? error.message
          : "An unexpected error occurred during generation.";

      setError(message, false);
      setStatus(`Generation error: ${message}`);
    } finally {
      window.clearTimeout(timeoutId);

      if (currentRequestId === requestSequence) {
        isGenerating = false;
        activeController = null;
        setGenerateButtonLoading(false);
        updateCounterAndControls(false);
      }
    }
  }

  referenceSelect.addEventListener("change", handleReferenceChange);

  promptInput.addEventListener("input", () => {
    hasUserTyped = true;
    updateCounterAndControls(true);
  });

  if (form) {
    form.addEventListener("submit", handleGenerate);
  } else {
    generateBtn.addEventListener("click", handleGenerate);
  }

  // Initial sync on page load
  setGeneratedBoxState("idle");
  setSimilarityDisplay(null);
  setError("", false);
  updateCounterAndControls(false);
})();
