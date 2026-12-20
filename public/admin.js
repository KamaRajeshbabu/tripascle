(() => {
  const loginPanel = document.getElementById("admin-login");
  const app = document.getElementById("admin-app");
  const loginLink = document.getElementById("login-link");
  const message = document.getElementById("admin-message");
  const stats = document.getElementById("stats");
  const inquiryList = document.getElementById("inquiries-list");
  const privacyList = document.getElementById("privacy-list");
  const analyticsPanel = document.getElementById("analytics-panel");

  let state = { inquiries: [], privacy: [], overview: null };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const showMessage = (text, isError = false) => {
    message.textContent = text || "";
    message.className = "admin-message" + (isError ? " error" : "");
  };

  async function request(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      redirect: "manual",
      cache: "no-store",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });

    if (response.status === 401 || response.type === "opaqueredirect") {
      const body = response.status === 401 ? await response.json().catch(() => ({})) : {};
      loginPanel.classList.remove("admin-hidden");
      app.classList.add("admin-hidden");
      if (body.login_url) loginLink.href = body.login_url;
      throw new Error("Sign in with the TRIPASCLE project owner account to continue.");
    }
    if (response.status === 403) throw new Error("This account does not have owner/admin access to this project.");

    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "The request failed. Try again.");
    return body;
  }

  async function load() {
    showMessage("Loading secure operations data…");
    try {
      const results = await Promise.all([
        request("/api/admin/overview"),
        request("/api/admin/inquiries?limit=100"),
        request("/api/admin/privacy-requests")
      ]);
      state.overview = results[0];
      state.inquiries = results[1].inquiries || [];
      state.privacy = results[2].requests || [];
      loginPanel.classList.add("admin-hidden");
      app.classList.remove("admin-hidden");
      renderStats();
      renderInquiries();
      renderPrivacy();
      renderAnalytics();
      showMessage(state.inquiries.length + " enquiries · " + state.privacy.length + " privacy requests.");
    } catch (error) {
      showMessage(error.message || "Could not load the owner inbox.", true);
    }
  }

  function stat(label, value) {
    const box = el("div", "admin-stat");
    box.append(el("small", "", label), el("strong", "", value === undefined || value === null ? 0 : value));
    return box;
  }

  function renderStats() {
    const overview = state.overview || {};
    const openPrivacy = (overview.privacy_requests?.new || 0) + (overview.privacy_requests?.verifying || 0);
    stats.replaceChildren(
      stat("Total enquiries", overview.inquiries?.total),
      stat("New enquiries", overview.inquiries?.new),
      stat("Open privacy requests", openPrivacy),
      stat("Admin actions / 30 days", overview.admin_actions_30d)
    );
  }

  function selectOptions(values, current, label) {
    const select = document.createElement("select");
    select.className = "admin-select";
    select.setAttribute("aria-label", label);
    values.forEach(pair => {
      const option = document.createElement("option");
      option.value = pair[0];
      option.textContent = pair[1];
      select.append(option);
    });
    select.value = current;
    return select;
  }

  function renderInquiries() {
    inquiryList.replaceChildren();
    if (!state.inquiries.length) {
      inquiryList.append(el("div", "admin-empty", "No enquiries have been received."));
      return;
    }

    state.inquiries.forEach(item => {
      const card = el("article", "admin-card");
      card.tabIndex = 0;
      const content = el("div");
      content.append(el("div", "admin-meta", (item.interest || "General") + " · " + new Date(item.created_at).toLocaleString()));
      content.append(el("h3", "", item.name || "Unnamed"));
      content.append(el("p", "", item.email || ""));
      if (item.organization) content.append(el("p", "", item.organization));
      content.append(el("p", "", item.message || ""));
      content.append(el("div", "admin-meta", "Privacy notice " + (item.privacy_notice_version || "unknown") + " · Marketing opt-in: " + (item.marketing_consent ? "Yes" : "No")));

      const actions = el("div", "admin-card-actions");
      const status = selectOptions([["new", "New"], ["in_progress", "In progress"], ["resolved", "Resolved"]], item.status, "Enquiry status");
      status.addEventListener("change", async () => {
        status.disabled = true;
        try {
          await request("/api/admin/inquiries/" + encodeURIComponent(item.id), {
            method: "PATCH",
            body: JSON.stringify({ status: status.value })
          });
          showMessage("Enquiry status updated.");
          await load();
        } catch (error) {
          showMessage(error.message, true);
          status.value = item.status;
        } finally {
          status.disabled = false;
        }
      });

      const remove = el("button", "admin-button danger", "Delete enquiry");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm("Permanently delete this enquiry and its message? This cannot be undone.")) return;
        remove.disabled = true;
        try {
          await request("/api/admin/inquiries/" + encodeURIComponent(item.id), { method: "DELETE" });
          showMessage("Enquiry deleted.");
          await load();
        } catch (error) {
          showMessage(error.message, true);
          remove.disabled = false;
        }
      });
      actions.append(status, remove);
      card.append(content, actions);
      inquiryList.append(card);
    });
  }

  function renderPrivacy() {
    privacyList.replaceChildren();
    if (!state.privacy.length) {
      privacyList.append(el("div", "admin-empty", "No privacy requests are waiting."));
      return;
    }

    state.privacy.forEach(item => {
      const card = el("article", "admin-card");
      card.tabIndex = 0;
      const content = el("div");
      content.append(el("div", "admin-meta", item.request_type + " · " + new Date(item.created_at).toLocaleString()));
      content.append(el("h3", "", item.name || "Requester"));
      content.append(el("p", "", item.email || ""));
      if (item.details) content.append(el("p", "", item.details));
      content.append(el("div", "admin-meta", "Current status: " + item.status));
      if (item.identity_verified_at) {
        content.append(el("div", "admin-meta", "Identity verification acknowledged: " + new Date(item.identity_verified_at).toLocaleString()));
      }
      const needsFulfilment = ["access", "correction"].includes(item.request_type);
      if (needsFulfilment) {
        content.append(el("p", "admin-disclaimer", item.request_type === "access"
          ? "This request stays open until a secure export and response-delivery workflow is available. Do not mark it completed."
          : "This request stays open until the correction is applied and the response is recorded. Do not mark it completed."));
      }

      const actions = el("div", "admin-card-actions");
      const options = [["new", "New"], ["verifying", "Verifying"], ["in_progress", "In progress"]];
      if (!needsFulfilment) options.push(["completed", "Completed"]);
      if (needsFulfilment && item.status === "completed") {
        content.append(el("p", "admin-disclaimer", "Legacy record is marked completed. Re-review the evidence; the current system cannot fulfil this request type."));
      }
      options.push(["rejected", "Rejected"]);
      const status = selectOptions(options, item.status, "Privacy request status");
      status.addEventListener("change", async () => {
        let identityVerified = false;
        if (status.value === "completed" && ["deletion", "withdraw_consent"].includes(item.request_type)) {
          const action = item.request_type === "deletion"
            ? "This will permanently delete matching contact enquiry records and redact this request. Backup copies expire separately under the 30-day retention cycle."
            : "This will withdraw the matching email address from marketing consent records.";
          identityVerified = window.confirm("Before continuing, independently verify the requester through an appropriate channel. " + action + " Confirm that identity verification has been completed.");
          if (!identityVerified) {
            status.value = item.status;
            return;
          }
        }
        status.disabled = true;
        try {
          const result = await request("/api/admin/privacy-requests/" + encodeURIComponent(item.id), {
            method: "PATCH",
            body: JSON.stringify({ status: status.value, identityVerified })
          });
          if (result.redacted) {
            showMessage("Primary enquiry records removed (" + (result.deletedEnquiries || 0) + "); request redacted. Backup copies remain subject to scheduled expiry.");
          } else if (result.updatedEnquiries !== undefined) {
            showMessage("Marketing consent withdrawn for " + result.updatedEnquiries + " enquiry record(s).");
          } else {
            showMessage("Privacy request status updated.");
          }
          await load();
        } catch (error) {
          showMessage(error.message, true);
          status.value = item.status;
        } finally {
          status.disabled = false;
        }
      });
      actions.append(status);
      card.append(content, actions);
      privacyList.append(card);
    });
  }

  function renderAnalytics() {
    const overview = state.overview || {};
    analyticsPanel.replaceChildren();
    analyticsPanel.append(el("h3", "", "Aggregate page views · last 30 days"));
    const rows = overview.page_views_30d || [];

    if (!rows.length) {
      analyticsPanel.append(el("p", "admin-empty", "No aggregate page views recorded yet."));
    } else {
      const table = document.createElement("table");
      table.className = "admin-table";
      const head = document.createElement("thead");
      const headerRow = document.createElement("tr");
      headerRow.append(el("th", "", "Page"), el("th", "", "Views"));
      head.append(headerRow);
      table.append(head);
      const body = document.createElement("tbody");
      rows.forEach(row => {
        const tr = document.createElement("tr");
        tr.append(el("td", "", row.page_path), el("td", "", row.views));
        body.append(tr);
      });
      table.append(body);
      analyticsPanel.append(table);
    }

    analyticsPanel.append(el("h3", "", "Private database snapshots · latest 5"));
    const backups = overview.recent_backups || [];
    if (!backups.length) {
      analyticsPanel.append(el("p", "admin-empty", "No backup has completed yet. The first scheduled run is at 02:30 India Standard Time."));
    } else {
      const list = el("div", "admin-list");
      backups.forEach(backup => {
        const card = el("div", "admin-card");
        const left = el("div");
        left.append(el("div", "admin-meta", new Date(backup.created_at).toLocaleString()));
        left.append(el("p", "", "Status: " + backup.status + " · SHA-256: " + backup.checksum_sha256));
        left.append(el("p", "admin-meta", backup.storage_key));
        const button = el("button", "admin-button", "Get 60-second download link");
        button.type = "button";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            const out = await request("/api/admin/backups/" + encodeURIComponent(backup.id));
            window.open(out.url, "_blank", "noopener,noreferrer");
          } catch (error) {
            showMessage(error.message, true);
          } finally {
            button.disabled = false;
          }
        });
        card.append(left, button);
        list.append(card);
      });
      analyticsPanel.append(list);
    }

    analyticsPanel.append(el("p", "admin-disclaimer", "Counts are aggregate page loads, not unique people. Backups include enquiry and privacy data and must be handled as confidential records."));
  }

  const tabs = Array.from(document.querySelectorAll("[data-tab]"));

  function activateTab(selected, moveFocus = false) {
    tabs.forEach(tab => {
      const active = tab === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById("panel-" + tab.dataset.tab)
        .classList.toggle("admin-hidden", !active);
    });
    if (moveFocus) selected.focus();
  }

  tabs.forEach((button, index) => {
    button.addEventListener("click", () => activateTab(button));
    button.addEventListener("keydown", event => {
      let nextIndex;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      else return;

      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    });
  });

  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (!["j", "k", "J", "K"].includes(event.key)) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
    const panel = document.querySelector(".admin-panel:not(.admin-hidden)");
    if (!panel) return;
    const cards = Array.from(panel.querySelectorAll(".admin-card[tabindex='0']"));
    if (!cards.length) return;
    const activeCard = document.activeElement?.closest?.(".admin-card");
    const index = cards.indexOf(activeCard);
    const next = event.key.toLowerCase() === "j"
      ? (index < 0 ? 0 : Math.min(cards.length - 1, index + 1))
      : (index < 0 ? cards.length - 1 : Math.max(0, index - 1));
    event.preventDefault();
    cards[next].focus();
  });

  document.getElementById("refresh-button").addEventListener("click", load);
  load();
})();