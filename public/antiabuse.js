(() => {
  const forms = Array.from(document.querySelectorAll("[data-turnstile-form]"));
  if (!forms.length) return;

  const status = (form, message, error = false) => {
    const node = form.querySelector("[data-turnstile-status]");
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("error", error);
  };

  const setToken = (form, token) => {
    const input = form.querySelector('[name="turnstileToken"]');
    if (input) input.value = token || "";
  };

  window.tripascleTurnstileReset = form => {
    setToken(form, "");
    const widgetId = form?.dataset?.turnstileWidget;
    if (widgetId && window.turnstile) {
      try { window.turnstile.reset(widgetId); } catch (_) {}
    }
    status(form, "");
  };

  fetch("/api/public-config", { cache: "no-store", credentials: "same-origin" })
    .then(response => {
      if (!response.ok) throw new Error("verification configuration unavailable");
      return response.json();
    })
    .then(configuration => {
      if (!configuration.turnstileEnabled || !configuration.turnstileSiteKey) {
        forms.forEach(form => {
          form.dataset.turnstileRequired = "true";
          const slot = form.querySelector("[data-turnstile-slot]");
          if (slot) slot.hidden = true;
          const submit = form.querySelector('button[type="submit"]');
          if (submit) {
            submit.disabled = true;
            submit.setAttribute("aria-disabled", "true");
            submit.title = "Form verification is being configured.";
          }
          status(form, "Enquiry submissions are temporarily paused while the site owner configures anti-abuse verification.", true);
        });
        return;
      }

      forms.forEach(form => { form.dataset.turnstileRequired = "true"; });

      const renderWidgets = () => {
        if (!window.turnstile) return;
        forms.forEach(form => {
          const slot = form.querySelector("[data-turnstile-slot]");
          if (!slot || slot.dataset.rendered === "true") return;
          slot.dataset.rendered = "true";
          const widgetId = window.turnstile.render(slot, {
            sitekey: configuration.turnstileSiteKey,
            action: form.dataset.turnstileForm,
            theme: "dark",
            size: "flexible",
            callback: token => {
              setToken(form, token);
              status(form, "Verification complete.");
            },
            "expired-callback": () => {
              setToken(form, "");
              status(form, "Verification expired. Complete the check again.", true);
            },
            "error-callback": () => {
              setToken(form, "");
              status(form, "Verification could not load. Refresh the page and retry.", true);
            }
          });
          form.dataset.turnstileWidget = String(widgetId);
        });
      };

      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = renderWidgets;
      script.onerror = () => forms.forEach(form => status(form, "Verification service could not load. Form submission remains protected.", true));
      document.head.append(script);
      if (window.turnstile) renderWidgets();
    })
    .catch(() => {
      forms.forEach(form => {
        form.dataset.turnstileRequired = "true";
        status(form, "Verification configuration is unavailable. Refresh the page before submitting.", true);
      });
    });
})();
