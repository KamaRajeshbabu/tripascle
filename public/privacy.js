(() => {
  const form = document.querySelector("[data-privacy-form]");
  if (!form) return;
  const feedback = form.querySelector("[data-privacy-feedback]");
  const submit = form.querySelector('button[type="submit"]');
  const makeIdempotencyKey = () => {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i += 1) bytes[i] = (Date.now() + i * 31) & 255;
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  };
  let idempotencyKey = makeIdempotencyKey();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form).entries());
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