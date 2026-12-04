const feedbackForm = document.querySelector("#feedback-form");

function initializeFeedbackForm(form) {
  const formStatus = document.querySelector("#feedback-form-status");
  const submitButton = form.querySelector('[type="submit"]');
  const phoneRegex = /^\+[1-9]\d{6,14}$/;
  const segmenter =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;

  const fields = [
    {
      field: form.querySelector('[name="name"]'),
      error: form.querySelector("#feedback-name-error"),
      label: "Name",
      validate: (field) => countCharacters(field.value.trim()) >= 2,
      message: "Enter your name using at least two characters.",
    },
    {
      field: form.querySelector('[name="email"]'),
      error: form.querySelector("#feedback-email-error"),
      label: "Email",
      validate: (field) => field.checkValidity(),
      message: "Enter a valid email address.",
    },
    {
      field: form.querySelector('[name="phone"]'),
      error: form.querySelector("#feedback-phone-error"),
      label: "Phone",
      validate: (field) => field.value === "" || phoneRegex.test(field.value),
      message: "Enter a phone number in international format, such as +1234567890.",
    },
    {
      field: form.querySelector('[name="message"]'),
      error: form.querySelector("#feedback-message-error"),
      label: "Message",
      validate: (field) => {
        const length = countCharacters(field.value.trim());
        return length >= 10 && length <= 2000;
      },
      message: "Enter a message between 10 and 2,000 characters.",
    },
    {
      field: form.querySelector('[name="privacy_consent"]'),
      error: form.querySelector("#feedback-privacy-error"),
      label: "Privacy Policy agreement",
      validate: (field) => field.checked,
      message: "Please agree to the Privacy Policy before continuing.",
    },
  ];

  const requiredElements = [formStatus, submitButton, ...fields.flatMap(({ field, error }) => [field, error])];

  if (requiredElements.some((element) => !element)) {
    console.error("Feedback validation could not initialize: required form elements are missing.");
    form.addEventListener("submit", (event) => event.preventDefault());
    form.hidden = true;

    if (formStatus) {
      formStatus.hidden = false;
      formStatus.textContent = "The feedback form is unavailable. No message has been sent.";
    }

    return;
  }

  function countCharacters(value) {
    return segmenter
      ? Array.from(segmenter.segment(value)).length
      : Array.from(value).length;
  }

  function showError(entry) {
    entry.field.setAttribute("aria-invalid", "true");
    entry.error.hidden = false;
    entry.error.textContent = entry.message;
  }

  function markValid(entry) {
    entry.field.setAttribute("aria-invalid", "false");
    entry.error.hidden = true;
    entry.error.textContent = "";
  }

  function clearError(entry) {
    entry.field.removeAttribute("aria-invalid");
    entry.error.hidden = true;
    entry.error.textContent = "";
  }

  function validateField(entry) {
    if (entry.validate(entry.field)) {
      markValid(entry);
      return true;
    }

    showError(entry);
    return false;
  }

  function announceStatus(message) {
    formStatus.hidden = false;
    formStatus.textContent = message;
  }

  function clearStatus() {
    formStatus.hidden = true;
    formStatus.textContent = "";
  }

  let preserveErrorOnNextFocus = false;

  fields.forEach((entry) => {
    entry.field.addEventListener("focus", () => {
      if (preserveErrorOnNextFocus) {
        preserveErrorOnNextFocus = false;
      } else {
        clearError(entry);
      }

      entry.field.dataset.editedSinceFocus = "false";
    });

    const markEdited = () => {
      entry.field.dataset.editedSinceFocus = "true";
      clearStatus();
    };

    entry.field.addEventListener(
      entry.field.type === "checkbox" ? "change" : "input",
      markEdited
    );

    entry.field.addEventListener("blur", () => {
      if (entry.field.dataset.editedSinceFocus !== "true") return;

      if (!validateField(entry)) {
        announceStatus(`${entry.label}: ${entry.message}`);
      }

      entry.field.dataset.editedSinceFocus = "false";
    });
  });

  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      fields.forEach((entry) => {
        clearError(entry);
        delete entry.field.dataset.editedSinceFocus;
      });

      clearStatus();
    }, 0);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const invalidFields = fields.filter((entry) => !validateField(entry));

    if (invalidFields.length) {
      const firstInvalid = invalidFields[0];

      if (document.activeElement !== firstInvalid.field) {
        preserveErrorOnNextFocus = true;
        firstInvalid.field.focus();
        preserveErrorOnNextFocus = false;
      }

      const count = invalidFields.length;
      const plural = count === 1 ? "field needs" : "fields need";
      announceStatus(`${count} ${plural} attention. Focus moved to ${firstInvalid.label}.`);
      return;
    }

    announceStatus(
      "Your message passes validation, but delivery is unavailable. Your feedback has not been sent or stored."
    );
  });

  submitButton.disabled = false;
}

if (feedbackForm) {
  initializeFeedbackForm(feedbackForm);
}
