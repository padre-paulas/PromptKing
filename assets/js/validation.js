const feedbackForm = document.querySelector("#feedback-form");

if (feedbackForm) {
  const nameField = feedbackForm.querySelector('[name="name"]');
  const emailField = feedbackForm.querySelector('[name="email"]');
  const phoneField = feedbackForm.querySelector('[name="phone"]');
  const messageField = feedbackForm.querySelector('[name="message"]');
  const agreementField = feedbackForm.querySelector('[name="privacy_consent"]');
  const formStatus = feedbackForm.parentElement.querySelector("#feedback-form-status");
  const phoneRegex = /^\+[1-9]\d{6,14}$/;

  const fields = [
    {
      field: nameField,
      error: feedbackForm.querySelector("#feedback-name-error"),
      validate: validateName,
      message: "Enter your name using at least two characters.",
    },
    {
      field: emailField,
      error: feedbackForm.querySelector("#feedback-email-error"),
      validate: validateEmail,
      message: "Enter a valid email address.",
    },
    {
      field: phoneField,
      error: feedbackForm.querySelector("#feedback-phone-error"),
      validate: validatePhone,
      message: "Enter a phone number in international format, such as +1234567890.",
    },
    {
      field: messageField,
      error: feedbackForm.querySelector("#feedback-message-error"),
      validate: validateMessage,
      message: "Enter a message between 10 and 2,000 characters.",
    },
    {
      field: agreementField,
      error: feedbackForm.querySelector("#feedback-privacy-error"),
      validate: validateAgreement,
      message: "Please agree to the Privacy Policy before sending.",
    },
  ];

  function validateName() {
    return nameField.value.trim().length >= 2;
  }

  function validateEmail() {
    return emailField.checkValidity();
  }

  function validatePhone() {
    return phoneField.value === "" || phoneRegex.test(phoneField.value);
  }

  function validateMessage() {
    const length = messageField.value.trim().length;
    return length >= 10 && length <= 2000;
  }

  function validateAgreement() {
    return agreementField.checked;
  }

  function showError(field, error, message) {
    field.setAttribute("aria-invalid", "true");
    error.textContent = message;
  }

  function showSuccess(field, error) {
    field.setAttribute("aria-invalid", "false");
    error.textContent = "";
  }

  function clearError(field, error) {
    field.removeAttribute("aria-invalid");
    error.textContent = "";
  }

  function validateField(entry) {
    const valid = entry.validate();

    if (valid) {
      showSuccess(entry.field, entry.error);
    } else {
      showError(entry.field, entry.error, entry.message);
    }

    return valid;
  }

  fields.forEach(({ field, error, ...entry }) => {
    field.addEventListener("focus", () => {
      clearError(field, error);
      formStatus.hidden = true;
      formStatus.textContent = "";
    });

    field.addEventListener("input", () => {
      field.dataset.edited = "true";
    });

    field.addEventListener("change", () => {
      field.dataset.edited = "true";
    });

    field.addEventListener("blur", () => {
      if (field.dataset.edited === "true") {
        validateField({ field, error, ...entry });
      }
    });
  });

  feedbackForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const invalidFields = fields.filter((entry) => !validateField(entry));

    if (invalidFields.length) {
      invalidFields[0].field.focus();
      // Focusing clears the inline error until the user edits again. Keep the
      // first invalid field marked after a submit attempt so it stays visible.
      validateField(invalidFields[0]);
      formStatus.textContent = "Please correct the highlighted fields before sending.";
    } else {
      feedbackForm.hidden = true;
      formStatus.textContent = "Your feedback has been submitted successfully.";
      formStatus.hidden = false;
      formStatus.focus();
      return;
    }

    formStatus.hidden = false;
  });
}
