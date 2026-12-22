(() => {
  document.documentElement.classList.add("js");

  const header = document.querySelector("[data-site-header]");
  const toggle = document.querySelector("[data-menu-toggle]");
  const menu = document.querySelector("[data-mobile-menu]");
  const form = document.querySelector("[data-contact-form]");

  const closeMenu = () => {
    if (!menu || !toggle) return;
    menu.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open navigation");
  };

  if (header) {
    let scrollFrame = 0;
    window.addEventListener("scroll", () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        header.classList.toggle("scrolled", window.scrollY > 24);
        scrollFrame = 0;
      });
    }, { passive: true });
  }

  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      const open = !menu.classList.contains("open");
      menu.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    });
    menu.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  }

  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }), { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach(item => observer.observe(item));
  } else {
    document.querySelectorAll(".reveal").forEach(item => item.classList.add("is-visible"));
  }

  document.querySelectorAll("[data-year]").forEach(node => {
    node.textContent = String(new Date().getFullYear());
  });

  const isPreviewVisit = new URLSearchParams(location.search).has("_preview") ||
    location.hostname.endsWith("-draft.hatchable.site");
  if (navigator.doNotTrack !== "1" && !isPreviewVisit) {
    const body = JSON.stringify({ path: location.pathname || "/" });
    if (navigator.sendBeacon) {
      let queued = false;
      try {
        queued = navigator.sendBeacon("/api/analytics/pageview", new Blob([body], { type: "application/json" }));
      } catch (_) {}
      if (!queued) {
        fetch("/api/analytics/pageview", {
          method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true
        }).catch(() => {});
      }
    } else {
      fetch("/api/analytics/pageview", {
        method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true
      }).catch(() => {});
    }
  }

  const makeIdempotencyKey = () => {
    if (!window.crypto) return null;
    if (typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    if (typeof window.crypto.getRandomValues !== "function") return null;
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  };

  if (form) {
    const feedback = form.querySelector("[data-form-feedback]");
    const submit = form.querySelector('button[type="submit"]');
    const submitLabelNode = submit ? Array.from(submit.childNodes).find(node => node.nodeType === Node.TEXT_NODE) : null;
    const setSubmitLabel = label => {
      if (!submit) return;
      if (submitLabelNode) submitLabelNode.textContent = label;
      else submit.textContent = label;
    };
    let sentResetTimer = 0;
    const validationFields = Array.from(form.querySelectorAll("[data-live-validate]"));
    const validationCallbacks = [];
    const clearValidationFeedback = [];

    validationFields.forEach(field => {
      const wrapper = field.closest(".field");
      if (!wrapper || !field.id) return;
      const hint = document.createElement("small");
      hint.className = "field-feedback";
      hint.id = field.id + "-feedback";
      hint.setAttribute("aria-live", "off");
      const describedBy = (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      describedBy.push(hint.id);
      field.setAttribute("aria-describedby", Array.from(new Set(describedBy)).join(" "));
      wrapper.append(hint);

      let touched = false;
      const renderFeedback = force => {
        if (force) touched = true;
        if (!touched) return;
        const validity = field.validity;
        const trimmedMissing = field.required && !field.value.trim();
        const messageTooShort = field.name === "message" && field.value.trim().length < field.minLength;
        const invalid = !validity.valid || trimmedMissing || messageTooShort;
        wrapper.classList.toggle("has-invalid", invalid);
        wrapper.classList.toggle("has-valid", !invalid && Boolean(field.value.trim()));
        if (invalid) {
          field.setAttribute("aria-invalid", "true");
          if (trimmedMissing || validity.valueMissing) hint.textContent = "Enter a non-empty value.";
          else if (validity.typeMismatch) hint.textContent = "Enter a valid email address.";
          else if (validity.tooShort || messageTooShort) hint.textContent = "Add at least " + field.minLength + " meaningful characters.";
          else hint.textContent = field.validationMessage || "Check this value.";
        } else {
          field.setAttribute("aria-invalid", "false");
          hint.textContent = field.name === "email"
            ? "Email format looks good."
            : field.name === "message"
              ? "Message length is sufficient."
              : field.name === "interest"
                ? "Area selected."
                : "Name entered.";
        }
      };
      const validateNow = () => renderFeedback(true);
      field.addEventListener("blur", validateNow);
      field.addEventListener("input", () => renderFeedback(false));
      field.addEventListener("change", validateNow);
      validationCallbacks.push(validateNow);
      clearValidationFeedback.push(() => {
        touched = false;
        wrapper.classList.remove("has-invalid", "has-valid");
        field.removeAttribute("aria-invalid");
        hint.textContent = "";
      });
    });

    const topic = new URLSearchParams(location.search).get("topic");
    let idempotencyKey = makeIdempotencyKey();
    if (topic === "akshara" && form.elements.interest) {
      form.elements.interest.value = "AKSHARA — Education & literacy partnership";
    }

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!form.reportValidity()) { validationCallbacks.forEach(validate => validate()); return; }
      if (!idempotencyKey) {
        feedback.textContent = "This browser cannot create a secure submission key. Please use an up-to-date browser over HTTPS.";
        feedback.className = "form-feedback error";
        return;
      }
      if (form.dataset.turnstileRequired === "true" && !form.elements.turnstileToken?.value) {
        feedback.textContent = "Complete the verification check before submitting.";
        feedback.className = "form-feedback error";
        return;
      }
      const data = Object.fromEntries(new FormData(form).entries());
      data.turnstileToken = form.elements.turnstileToken?.value || "";
      data.privacyConsent = form.elements.privacyConsent.checked;
      data.marketingConsent = form.elements.marketingConsent.checked;
      data.idempotencyKey = idempotencyKey;

      window.clearTimeout(sentResetTimer);
      submit.classList.remove("is-sent");
      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");
      setSubmitLabel("Sending…");
      feedback.textContent = "";
      feedback.className = "form-feedback";
      try {
        const response = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Your enquiry could not be sent. Please retry.");
        form.reset();
        clearValidationFeedback.forEach(clear => clear());
        window.tripascleTurnstileReset?.(form);
        idempotencyKey = makeIdempotencyKey();
        feedback.textContent = "Your enquiry has been received. Reference: " + result.reference + ".";
        feedback.classList.add("success");
        setSubmitLabel("Sent ✓");
        submit.classList.add("is-sent");
      } catch (error) {
        feedback.textContent = error.message || "Something went wrong. Please retry.";
        feedback.classList.add("error");
      } finally {
        submit.disabled = false;
        submit.removeAttribute("aria-busy");
        if (feedback.classList.contains("success")) {
          sentResetTimer = window.setTimeout(() => {
            setSubmitLabel("Send enquiry ");
            submit.classList.remove("is-sent");
          }, 1500);
        } else {
          setSubmitLabel("Send enquiry ");
        }
      }
    });
  }

  const filterButtons = Array.from(document.querySelectorAll("[data-stage-filter]"));
  const ventureCards = Array.from(document.querySelectorAll("[data-stage]"));
  const filterStatus = document.querySelector("[data-filter-status]");
  if (filterButtons.length && ventureCards.length) {
    const labels = {
      all: "all portfolio stages",
      active_build: "active builds",
      prototype: "prototypes",
      pilot: "pilot and field-validation work",
      exploration: "exploration-stage directions"
    };
    filterButtons.forEach(button => {
      button.addEventListener("click", () => {
        const stage = button.dataset.stageFilter;
        let visible = 0;
        filterButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        ventureCards.forEach(card => {
          const show = stage === "all" || card.dataset.stage === stage;
          card.hidden = !show;
          if (show) visible += 1;
        });
        if (filterStatus) filterStatus.textContent = "Showing " + visible + " portfolio item" + (visible === 1 ? "" : "s") + " in " + labels[stage] + ".";
      });
    });
  }

  const commandButtons = Array.from(document.querySelectorAll("[data-command-open]"));
  if (commandButtons.length && document.body) {
    const destinations = [
      ["Home", "/", "Company overview"],
      ["Capabilities", "/#capabilities", "Home · Software, applied AI, GIS and automation"],
      ["Venture portfolio", "/#ventures", "Home · Products and initiatives"],
      ["Product portfolio", "/work#venture-grid", "Work · Product stages and briefs"],
      ["NOAH", "/work#noah", "Work · Personal and business intelligence"],
      ["ORIGIN", "/work#origin", "Work · Workforce and business operations"],
      ["ROADNITY", "/work#roadnity", "Work · Infrastructure and GIS intelligence"],
      ["AKSHARA", "/work#akshara", "Work · Telugu reading and literacy"],
      ["TRUSTNITY", "/work#trustnity", "Work · Pickup-first food commerce"],
      ["KISANITY", "/work#kisanity", "Work · Agricultural market access"],
      ["TEJVOLT NETWORK", "/work#tejvolt", "Work · EV charging infrastructure"],
      ["TRIPASCLE OS", "/#architecture", "Home · Internal R&D roadmap"],
      ["Studio", "/studio", "Company and working principles"],
      ["Contact", "/contact", "Start a conversation"],
      ["Privacy notice", "/privacy", "Privacy and data handling"],
      ["Terms of use", "/terms", "Website terms"],
      ["Cookie information", "/cookies", "Cookies and similar technologies"],
      ["Your data rights", "/data-rights", "Access, correction or deletion request"]
    ];
    const dialog = document.createElement("dialog");
    dialog.className = "command-dialog";
    dialog.setAttribute("aria-label", "Find a page or section");
    const head = document.createElement("div");
    head.className = "command-dialog-head";
    const headLabel = document.createElement("span");
    headLabel.textContent = "QUICK FIND";
    const closeHint = document.createElement("kbd");
    closeHint.textContent = "ESC TO CLOSE";
    head.append(headLabel, closeHint);
    const input = document.createElement("input");
    input.className = "command-search";
    input.type = "search";
    input.placeholder = "Find a page, product or section…";
    input.setAttribute("aria-label", "Find a page, product or section");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("spellcheck", "false");
    const list = document.createElement("div");
    list.className = "command-items";
    list.setAttribute("role", "listbox");
    const foot = document.createElement("div");
    foot.className = "command-dialog-foot";
    const navigateHint = document.createElement("span");
    navigateHint.textContent = "↑ ↓ Navigate";
    const openHint = document.createElement("span");
    openHint.textContent = "↵ Open";
    foot.append(navigateHint, openHint);
    dialog.append(head, input, list, foot);
    document.body.append(dialog);

    let selected = 0;
    let visible = [];
    const render = () => {
      const query = input.value.trim().toLowerCase();
      visible = destinations.filter(item => (item[0] + " " + item[1] + " " + item[2]).toLowerCase().includes(query));
      selected = Math.min(selected, Math.max(0, visible.length - 1));
      list.replaceChildren();
      if (!visible.length) {
        const empty = document.createElement("div");
        empty.className = "command-empty";
        empty.textContent = "No matching destination.";
        list.append(empty);
        return;
      }
      visible.forEach((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "command-item";
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(index === selected));
        const title = document.createElement("span");
        title.textContent = item[0];
        const hint = document.createElement("small");
        hint.textContent = item[2];
        button.append(title, hint);
        button.addEventListener("click", () => { window.location.href = item[1]; });
        list.append(button);
      });
    };
    const openPalette = () => {
      closeMenu();
      if (!dialog.open) dialog.showModal();
      input.value = "";
      selected = 0;
      render();
      input.focus();
    };
    commandButtons.forEach(button => button.addEventListener("click", openPalette));
    document.addEventListener("keydown", event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openPalette();
        return;
      }
      if (!dialog.open) {
        if (event.key === "Escape") closeMenu();
        return;
      }
      if (event.key === "ArrowDown" && visible.length) {
        event.preventDefault(); selected = (selected + 1) % visible.length; render();
      } else if (event.key === "ArrowUp" && visible.length) {
        event.preventDefault(); selected = (selected - 1 + visible.length) % visible.length; render();
      } else if (event.key === "Enter" && visible.length) {
        event.preventDefault(); window.location.href = visible[selected][1];
      }
    });
    let searchDebounce = 0;
    input.addEventListener("input", () => {
      selected = 0;
      window.clearTimeout(searchDebounce);
      searchDebounce = window.setTimeout(render, 90);
    });
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
})();