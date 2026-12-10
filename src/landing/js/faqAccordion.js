/* one answer at a time: opening a question closes the one that was open */
const faqItems = [...document.querySelectorAll('#faq details')]
faqItems.forEach(item => item.addEventListener('toggle', () => {
  if (!item.open) return
  faqItems.forEach(other => { if (other !== item) other.open = false })
}))
