(() => {
  const form = document.querySelector("[data-rights-form]");
  if (!form) return;
  const feedback = form.querySelector("[data-rights-feedback]");
  const submit = form.querySelector('[type="submit"]');
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form).entries());
    const original = submit.textContent;
    submit.disabled = true;
    submit.textContent = "Submitting…";
    feedback.textContent = "";
    feedback.className = "form-feedback full";
    try {
      const response = await fetch("/api/privacy-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "We could not record your request. Try again.");
      form.reset();
      feedback.textContent = "Your request has been recorded. Reference: " + (result.reference || "received") + ". We may contact you to verify control of the email address before acting.";
      feedback.classList.add("success");
    } catch (error) {
      feedback.textContent = error.message || "Something went wrong. Please try again.";
      feedback.classList.add("error");
    } finally {
      submit.disabled = false;
      submit.textContent = original;
    }
  });
})();