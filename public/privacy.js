(() => {
  const form = document.querySelector('[data-privacy-form]');
  if (!form) return;
  const feedback = form.querySelector('[data-privacy-feedback]');
  const submit = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    submit.textContent = 'Submitting…';
    feedback.textContent = '';
    feedback.className = 'privacy-feedback';
    try {
      const response = await fetch('/api/privacy-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Your request could not be recorded.');
      form.reset();
      feedback.textContent = 'Your request has been recorded. Reference: ' + result.reference + '. The team will review it and may contact you to verify your identity.';
      feedback.classList.add('success');
    } catch (error) {
      feedback.textContent = error.message || 'Something went wrong. Please try again.';
      feedback.classList.add('error');
    } finally {
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
      submit.textContent = 'Submit request';
    }
  });
})();