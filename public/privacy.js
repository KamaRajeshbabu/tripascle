(() => {
  const form = document.querySelector("[data-privacy-form]");
  if (!form) return;
  const feedback = form.querySelector("[data-privacy-feedback]");
  const submit = form.querySelector('button[type="submit"]');
  const makeIdempotencyKey = () => {
    if (!window.crypto) return null;
    if (typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    if (typeof window.crypto.getRandomValues !== "function") return null;
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  };
  let idempotencyKey = makeIdempotencyKey();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!idempotencyKey) {
      feedback.textContent = "This browser cannot create a secure submission key. Please use an up-to-date browser over HTTPS.";
      feedback.className = "privacy-feedback error";
      return;
    }
    if (form.dataset.turnstileRequired === "true" && !form.elements.turnstileToken?.value) {
      feedback.textContent = "Complete the verification check before submitting.";
      feedback.className = "privacy-feedback error";
      return;
    }
    const data = Object.fromEntries(new FormData(form).entries());
    data.turnstileToken = form.elements.turnstileToken?.value || "";
    data.idempotencyKey = idempotencyKey;
    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submit.textContent = "Submitting…";
    feedback.textContent = "";
    feedback.className = "privacy-feedback";
    try {
      const response = await fetch("/api/privacy-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your request could not be recorded.");
      form.reset();
      window.tripascleTurnstileReset?.(form);
      idempotencyKey = makeIdempotencyKey();
      feedback.textContent = "Your request has been recorded. Reference: " + result.reference + ". This confirms receipt only; the team may contact you to verify your identity before reviewing and fulfilling the request.";
      feedback.classList.add("success");
    } catch (error) {
      feedback.textContent = error.message || "Something went wrong. Please try again.";
      feedback.classList.add("error");
    } finally {
      submit.disabled = false;
      submit.removeAttribute("aria-busy");
      submit.textContent = "Submit request";
    }
  });
})();