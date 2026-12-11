(() => {
  document.getElementById('contact-github').href = portfolioConfig.publicGitHub;
  const year = document.getElementById('copyright-year');
  year.textContent = year.dateTime = String(new Date().getFullYear());
  const status = document.getElementById('contact-status');
  let feedback;
  for (const button of document.querySelectorAll('[data-copy]')) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const link = document.getElementById(button.dataset.copy);
      const label = button.dataset.copy === 'contact-email' ? 'Email address' : 'Phone number';
      let copied = false;
      try {
        await navigator.clipboard.writeText(link.textContent);
        copied = true;
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(link);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      clearTimeout(feedback);
      status.textContent = copied ? label + ' copied.' : label + ' selected. Use your device’s Copy command.';
      feedback = setTimeout(() => { status.textContent = ''; }, 5500);
    });
  }
})();
