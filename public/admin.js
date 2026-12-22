(() => {
  const loginPanel = document.getElementById("admin-login");
  const app = document.getElementById("admin-app");
  const loginLink = document.getElementById("login-link");
  const message = document.getElementById("admin-message");
  const stats = document.getElementById("stats");
  const inquiryList = document.getElementById("inquiries-list");
  const privacyList = document.getElementById("privacy-list");
  const analyticsPanel = document.getElementById("analytics-panel");
  const loadingPanel = document.getElementById("admin-loading");
  const readinessPanel = document.getElementById("readiness-panel");
  const readinessSummary = document.getElementById("readiness-summary");
  const readinessStatus = document.getElementById("readiness-status");
  const readinessList = document.getElementById("readiness-list");
  const loadErrorPanel = document.getElementById("admin-load-error");
  const loadErrorMessage = document.getElementById("admin-load-error-message");
  const retryButton = document.getElementById("admin-retry-button");

  let state = { inquiries: [], privacy: [], overview: null, readiness: null, inquiryCursor: null, privacyCursor: null, inquiryLoadingMore: false, privacyLoadingMore: false };
  const inFlightGets = new Map();
  let loadPromise = null;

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
    const method = String(options.method || "GET").toUpperCase();
    const dedupeKey = method === "GET" ? path : null;
    if (dedupeKey && inFlightGets.has(dedupeKey)) return inFlightGets.get(dedupeKey);

    const operation = (async () => {
      const response = await fetch(path, {
        credentials: "same-origin",
        redirect: "manual",
        cache: "no-store",
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) }
      });

      if (response.status === 401 || response.type === "opaqueredirect") {
        const body = response.status === 401 ? await response.json().catch(() => ({})) : {};
        if (loadingPanel) loadingPanel.hidden = true;
        loginPanel.classList.remove("admin-hidden");
        app.classList.add("admin-hidden");
        if (body.login_url) loginLink.href = body.login_url;
        throw new Error("Sign in with the TRIPASCLE project owner account to continue.");
      }
      if (response.status === 403) throw new Error("This account does not have owner/admin access to this project.");

      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "The request failed. Try again.");
      return body;
    })();

    if (dedupeKey) inFlightGets.set(dedupeKey, operation);
    try {
      return await operation;
    } finally {
      if (dedupeKey && inFlightGets.get(dedupeKey) === operation) inFlightGets.delete(dedupeKey);
    }
  }

  async function load() {
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      const initialLoad = app.classList.contains("admin-hidden");
      if (loadingPanel && initialLoad) {
        loadingPanel.hidden = false;
        loadingPanel.classList.remove("is-exiting");
        loadingPanel.setAttribute("aria-busy", "true");
        if (loadErrorPanel) loadErrorPanel.hidden = true;
      }
      showMessage("Loading secure operations data…");
      try {
        const results = await Promise.all([
          request("/api/admin/overview"),
          request("/api/admin/inquiries?limit=30"),
          request("/api/admin/privacy-requests?limit=20"),
          request("/api/admin/readiness").catch(error => ({ readinessError: error.message || "Readiness could not be loaded." }))
        ]);
        state.overview = results[0];
        state.inquiries = results[1].inquiries || [];
        state.privacy = results[2].requests || [];
        state.inquiryCursor = results[1].nextCursor || null;
        state.privacyCursor = results[2].nextCursor || null;
        state.readiness = results[3];
        const firstReveal = app.classList.contains("admin-hidden");
        loginPanel.classList.add("admin-hidden");
        app.classList.remove("admin-hidden");
        if (firstReveal) {
          app.classList.add("admin-app-entering");
          void app.offsetWidth;
          requestAnimationFrame(() => app.classList.add("admin-app-entered"));
        }
        renderStats();
        renderInquiries();
        renderPrivacy();
        renderReadiness();
        renderAnalytics();
        showMessage(state.inquiries.length + " enquiries loaded · " + state.privacy.length + " privacy requests loaded.");
      } catch (error) {
        const detail = error.message || "Could not load the owner inbox.";
        showMessage(detail, true);
        if (loadingPanel && app.classList.contains("admin-hidden") && loginPanel.classList.contains("admin-hidden")) {
          if (loadErrorMessage) loadErrorMessage.textContent = detail;
          if (loadErrorPanel) loadErrorPanel.hidden = false;
        }
      } finally {
        if (loadingPanel) {
          loadingPanel.setAttribute("aria-busy", "false");
          if (!loadingPanel.hidden && !app.classList.contains("admin-hidden")) {
            loadingPanel.classList.add("is-exiting");
            window.setTimeout(() => {
              loadingPanel.hidden = true;
              loadingPanel.classList.remove("is-exiting");
            }, 190);
          } else if (!loginPanel.classList.contains("admin-hidden")) {
            loadingPanel.hidden = true;
          }
        }
      }
    })();
    try {
      return await loadPromise;
    } finally {
      loadPromise = null;
    }
  }

  async function loadMoreInquiries() {
    if (!state.inquiryCursor || state.inquiryLoadingMore) return;
    state.inquiryLoadingMore = true;
    renderInquiries();
    try {
      const query = new URLSearchParams({
        limit: "30",
        cursor_created_at: state.inquiryCursor.created_at,
        cursor_id: state.inquiryCursor.id
      });
      const result = await request("/api/admin/inquiries?" + query.toString());
      const known = new Set(state.inquiries.map(item => item.id));
      (result.inquiries || []).forEach(item => { if (!known.has(item.id)) state.inquiries.push(item); });
      state.inquiryCursor = result.nextCursor || null;
      showMessage(state.inquiries.length + " enquiries loaded.");
    } catch (error) {
      showMessage(error.message || "Could not load more enquiries.", true);
    } finally {
      state.inquiryLoadingMore = false;
      renderInquiries();
    }
  }

  async function loadMorePrivacy() {
    if (!state.privacyCursor || state.privacyLoadingMore) return;
    state.privacyLoadingMore = true;
    renderPrivacy();
    try {
      const query = new URLSearchParams({
        limit: "20",
        cursor_created_at: state.privacyCursor.created_at,
        cursor_id: state.privacyCursor.id
      });
      const result = await request("/api/admin/privacy-requests?" + query.toString());
      const known = new Set(state.privacy.map(item => item.id));
      (result.requests || []).forEach(item => { if (!known.has(item.id)) state.privacy.push(item); });
      state.privacyCursor = result.nextCursor || null;
      showMessage(state.privacy.length + " privacy requests loaded.");
    } catch (error) {
      showMessage(error.message || "Could not load more privacy requests.", true);
    } finally {
      state.privacyLoadingMore = false;
      renderPrivacy();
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
        const previousStatus = item.status;
        const nextStatus = status.value;
        item.status = nextStatus;
        status.disabled = true;
        status.setAttribute("aria-busy", "true");
        showMessage("Saving enquiry status…");
        try {
          await request("/api/admin/inquiries/" + encodeURIComponent(item.id), {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus })
          });
          showMessage("Enquiry status updated.");
          await load();
        } catch (error) {
          item.status = previousStatus;
          status.value = previousStatus;
          showMessage(error.message, true);
        } finally {
          status.disabled = false;
          status.removeAttribute("aria-busy");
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

    if (state.inquiryCursor) {
      const more = el("button", "admin-button admin-load-more", state.inquiryLoadingMore ? "Loading enquiries…" : "Load more enquiries");
      more.type = "button";
      more.disabled = state.inquiryLoadingMore;
      more.addEventListener("click", loadMoreInquiries);
      inquiryList.append(more);
    }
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
      const currentStatusText = el("div", "admin-meta", "Current status: " + item.status);
      content.append(currentStatusText);
      if (item.identity_verified_at) {
        content.append(el("div", "admin-meta", "Identity verification acknowledged: " + new Date(item.identity_verified_at).toLocaleString()));
      }
      const needsFulfilment = ["access", "correction"].includes(item.request_type);
      if (needsFulfilment) {
        content.append(el("p", "admin-disclaimer", item.request_type === "access"
          ? "Verify identity, prepare and download the private export, deliver it through the verified channel, then record delivery."
          : "Verify identity, apply a field-level correction to the selected matching enquiry, then record response delivery."));
      }

      if (item.identity_verification_method) content.append(el("div", "admin-meta", "Verification method: " + item.identity_verification_method));
      if (item.export_created_at) content.append(el("div", "admin-meta", "Private export prepared: " + new Date(item.export_created_at).toLocaleString() + " · stored for up to 24 hours"));
      if (item.correction_applied_at) content.append(el("div", "admin-meta", "Correction applied to " + (item.correction_field || "selected field") + " · " + new Date(item.correction_applied_at).toLocaleString()));
      if (item.response_delivered_at) content.append(el("div", "admin-meta", "Response delivery recorded: " + new Date(item.response_delivered_at).toLocaleString()));

      const actions = el("div", "admin-card-actions");
      const askIdentityVerification = () => {
        if (!window.confirm("Confirm that you independently verified this person's identity through an appropriate channel before handling their personal data.")) return null;
        const method = window.prompt("How was identity independently verified? Record the channel and reference, without entering identity-document numbers.");
        return method && method.trim().length >= 8 ? method.trim() : null;
      };

      if (item.request_type === "access" && item.status !== "completed") {
        const prepare = el("button", "admin-button", "Prepare private data export");
        prepare.type = "button";
        prepare.addEventListener("click", async () => {
          const verificationMethod = askIdentityVerification();
          if (!verificationMethod) return;
          prepare.disabled = true;
          try {
            const result = await request("/api/admin/privacy-requests/" + encodeURIComponent(item.id) + "/fulfillment", {
              method: "POST",
              body: JSON.stringify({ action: "prepare_access_export", identityVerified: true, verificationMethod })
            });
            item.export_created_at = new Date().toISOString();
            item.identity_verified_at = item.identity_verified_at || item.export_created_at;
            item.identity_verification_method = verificationMethod;
            const link = el("a", "admin-button", "Download private export · 30-second link");
            link.href = result.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            actions.append(link);
            const refresh = el("button", "admin-button", "Refresh request after download");
            refresh.type = "button";
            refresh.addEventListener("click", () => load());
            actions.append(refresh);
            showMessage("Private export prepared (" + result.contactEnquiryCount + " enquiry records). Download it now; the signed link expires in 30 seconds and the stored file expires after 24 hours. After downloading, refresh this request to record response delivery.");
          } catch (error) {
            showMessage(error.message, true);
          } finally {
            prepare.disabled = false;
          }
        });
        actions.append(prepare);
      }

      if (item.request_type === "correction" && item.status !== "completed") {
        const related = Array.isArray(item.related_enquiries) ? item.related_enquiries : [];
        const correctionCard = el("div", "admin-correction-controls");
        const target = selectOptions(related.map(entry => [
          entry.id,
          new Date(entry.created_at).toLocaleString() + " · " + (entry.interest || "Enquiry")
        ]), related[0]?.id || "", "Choose the enquiry to correct");
        const field = selectOptions([
          ["name", "Name"], ["email", "Email"], ["organization", "Organisation"],
          ["interest", "Area of interest"], ["message", "Message"]
        ], "name", "Choose the field to correct");
        const value = document.createElement("input");
        value.className = "admin-select";
        value.type = "text";
        value.maxLength = 5000;
        value.placeholder = "Correct value";
        value.setAttribute("aria-label", "Corrected value");
        const apply = el("button", "admin-button", "Apply correction");
        apply.type = "button";
        apply.disabled = related.length === 0;
        apply.addEventListener("click", async () => {
          if (!target.value || !value.value.trim()) {
            showMessage("Choose an enquiry and enter the corrected value.", true);
            return;
          }
          const verificationMethod = askIdentityVerification();
          if (!verificationMethod) return;
          if (!window.confirm("Apply this field-level correction to the selected enquiry record?")) return;
          apply.disabled = true;
          try {
            const result = await request("/api/admin/privacy-requests/" + encodeURIComponent(item.id) + "/fulfillment", {
              method: "POST",
              body: JSON.stringify({
                action: "apply_correction",
                identityVerified: true,
                verificationMethod,
                contactId: target.value,
                field: field.value,
                newValue: value.value
              })
            });
            showMessage("The " + result.correctedField + " field was corrected. Record response delivery before completing this request.");
            await load();
          } catch (error) {
            showMessage(error.message, true);
          } finally {
            apply.disabled = false;
          }
        });
        correctionCard.append(target, field, value, apply);
        actions.append(correctionCard);
      }

      const exportFresh = item.export_created_at && Date.now() - new Date(item.export_created_at).getTime() < 24 * 60 * 60 * 1000;
      const hasFulfilmentEvidence = item.request_type === "access" ? Boolean(exportFresh) : Boolean(item.correction_applied_at);
      if (needsFulfilment && hasFulfilmentEvidence && item.status !== "completed") {
        const delivered = el("button", "admin-button", "Record response delivered");
        delivered.type = "button";
        delivered.addEventListener("click", async () => {
          const confirmed = window.confirm(item.request_type === "access"
            ? "Have you downloaded the export and delivered it only through a channel independently verified for the requester?"
            : "Have you communicated the completed correction to the requester through an appropriate channel?");
          if (!confirmed) return;
          const deliveryMethod = window.prompt("Delivery channel (for example, verified email address):");
          if (!deliveryMethod || deliveryMethod.trim().length < 5) return;
          const deliveryNote = window.prompt("Record a brief delivery reference. Do not include the exported personal data itself:");
          if (!deliveryNote || deliveryNote.trim().length < 8) return;
          delivered.disabled = true;
          try {
            await request("/api/admin/privacy-requests/" + encodeURIComponent(item.id) + "/fulfillment", {
              method: "POST",
              body: JSON.stringify({ action: "mark_response_delivered", deliveryMethod: deliveryMethod.trim(), deliveryNote: deliveryNote.trim() })
            });
            showMessage("Response delivery recorded; privacy request marked completed.");
            await load();
          } catch (error) {
            showMessage(error.message, true);
          } finally {
            delivered.disabled = false;
          }
        });
        actions.append(delivered);
      }

      const options = [["new", "New"], ["verifying", "Verifying"], ["in_progress", "In progress"]];
      if (!needsFulfilment) options.push(["completed", "Completed"]);
      if (needsFulfilment && item.status === "completed") {
        content.append(el("p", "admin-disclaimer", "Legacy record is marked completed. Re-review the evidence; the current system cannot fulfil this request type."));
      }
      options.push(["rejected", "Rejected"]);
      const status = selectOptions(options, item.status, "Privacy request status");
      status.addEventListener("change", async () => {
        let identityVerified = false;
        let verificationMethod = "";
        if (status.value === "completed" && ["deletion", "withdraw_consent"].includes(item.request_type)) {
          const action = item.request_type === "deletion"
            ? "This will permanently delete matching contact enquiry records and redact this request. Backup copies expire separately under the 30-day retention cycle."
            : "This will withdraw the matching email address from marketing consent records.";
          identityVerified = window.confirm("Before continuing, independently verify the requester through an appropriate channel. " + action + " Confirm that identity verification has been completed.");
          if (!identityVerified) {
            status.value = item.status;
            return;
          }
          verificationMethod = window.prompt("How was identity independently verified? Record the channel and reference, without entering identity-document numbers.") || "";
          if (verificationMethod.trim().length < 8) {
            status.value = item.status;
            showMessage("Record the identity-verification method before completing this action.", true);
            return;
          }
        }
        const previousStatus = item.status;
        const nextStatus = status.value;
        status.disabled = true;
        status.setAttribute("aria-busy", "true");
        currentStatusText.textContent = "Saving status: " + nextStatus + "…";
        showMessage("Saving privacy request status…");
        try {
          const result = await request("/api/admin/privacy-requests/" + encodeURIComponent(item.id), {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus, identityVerified, verificationMethod })
          });
          item.status = nextStatus;
          currentStatusText.textContent = "Current status: " + nextStatus;
          if (result.redacted) {
            showMessage("Primary enquiry records removed (" + (result.deletedEnquiries || 0) + "); request redacted. Backup copies remain subject to scheduled expiry.");
          } else if (result.updatedEnquiries !== undefined) {
            showMessage("Marketing consent withdrawn for " + result.updatedEnquiries + " enquiry record(s).");
          } else {
            showMessage("Privacy request status updated.");
          }
          await load();
        } catch (error) {
          item.status = previousStatus;
          status.value = previousStatus;
          currentStatusText.textContent = "Current status: " + previousStatus;
          showMessage(error.message, true);
        } finally {
          status.disabled = false;
          status.removeAttribute("aria-busy");
        }
      });
      actions.append(status);
      card.append(content, actions);
      privacyList.append(card);
    });

    if (state.privacyCursor) {
      const more = el("button", "admin-button admin-load-more", state.privacyLoadingMore ? "Loading requests…" : "Load more privacy requests");
      more.type = "button";
      more.disabled = state.privacyLoadingMore;
      more.addEventListener("click", loadMorePrivacy);
      privacyList.append(more);
    }
  }

  function renderReadiness() {
    if (!readinessPanel || !readinessSummary || !readinessStatus || !readinessList) return;
    readinessList.replaceChildren();

    const readiness = state.readiness || {};
    if (readiness.readinessError) {
      readinessStatus.textContent = "Unavailable";
      readinessStatus.dataset.status = "blocked";
      readinessSummary.textContent = readiness.readinessError;
      readinessList.append(el("p", "admin-empty", "Refresh the dashboard to retry the launch-readiness check."));
      return;
    }

    const checks = Array.isArray(readiness.checks) ? readiness.checks : [];
    const blockers = Number(readiness.blocker_count || 0);
    const pending = Number(readiness.pending_count || 0);
    readinessStatus.textContent = readiness.launch_ready ? "Ready for sign-off" : "Not ready";
    readinessStatus.dataset.status = readiness.launch_ready ? "pass" : blockers ? "blocked" : "pending";
    readinessSummary.textContent = readiness.launch_ready
      ? "All recorded checks passed. Complete final owner review before making the project public."
      : blockers + " blocking item(s) and " + pending + " owner decision(s) remain. The current project should not be publicly launched yet.";

    checks.forEach(check => {
      const row = el("article", "readiness-row");
      const copy = el("div");
      copy.append(el("strong", "", check.label || check.id || "Readiness check"));
      copy.append(el("p", "", check.detail || "No additional detail."));
      const status = el("span", "readiness-tag", String(check.status || "pending").replace(/_/g, " "));
      status.dataset.status = ["pass", "blocked", "pending"].includes(check.status) ? check.status : "pending";
      row.append(copy, status);
      readinessList.append(row);
    });

    if (!checks.length) readinessList.append(el("p", "admin-empty", "No readiness checks were returned."));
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

    analyticsPanel.append(el("h3", "", "Real-user performance · last 7 days"));
    const vitals = Array.isArray(overview.web_vitals_7d) ? overview.web_vitals_7d : [];
    if (!vitals.length) {
      analyticsPanel.append(el("p", "admin-empty", "Performance samples will appear after real visitors use the updated site."));
    } else {
      const grouped = new Map();
      vitals.forEach(sample => {
        const key = sample.page_path + "|" + sample.metric_name;
        if (!grouped.has(key)) grouped.set(key, { path: sample.page_path, metric: sample.metric_name, good: 0, needs_improvement: 0, poor: 0, samples: 0 });
        const row = grouped.get(key);
        const bucket = ["good", "needs_improvement", "poor"].includes(sample.bucket) ? sample.bucket : "poor";
        const count = Number(sample.samples || 0);
        row[bucket] += count;
        row.samples += count;
      });
      const vitalsTable = el("table", "admin-table");
      const vitalsHead = el("thead");
      const vitalsHeader = el("tr");
      ["Page", "Metric", "Good", "Needs work", "Poor", "Samples"].forEach(label => vitalsHeader.append(el("th", "", label)));
      vitalsHead.append(vitalsHeader);
      const vitalsBody = el("tbody");
      grouped.forEach(row => {
        const tr = el("tr");
        const metricLabel = row.metric === "INP_PROXY" ? "Interaction delay (proxy)" : row.metric;
        [row.path, metricLabel, row.good, row.needs_improvement, row.poor, row.samples].forEach(value => tr.append(el("td", "", value)));
        vitalsBody.append(tr);
      });
      vitalsTable.append(vitalsHead, vitalsBody);
      analyticsPanel.append(vitalsTable);
    }
    analyticsPanel.append(el("p", "admin-disclaimer", "Aggregated first-party samples only. Interaction delay is a maximum Event Timing proxy, not the official INP metric. Small samples are directional, not a performance guarantee."));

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
  if (retryButton) retryButton.addEventListener("click", load);
  load();
})();