// The "write to me" envelope on every page. Messages go to my inbox through web3forms.com.
// The key only says which inbox to use, so it is fine for it to be public.
(() => {
'use strict';
const KEY = '6a699f48-6944-46a4-954d-ab7f47162b32';
document.body.insertAdjacentHTML('beforeend', `
<button type="button" class="air w-env" aria-haspopup="dialog">write to me</button>
<dialog class="w-pop" aria-labelledby="wTitle"><div class="air w-letter">
  <div class="w-head"><h2 id="wTitle">WRITE TO ME</h2><button type="button" class="w-x" aria-label="Close">✕</button></div>
  <form class="w-form">
    <textarea class="w-ta" name="message" rows="5" maxlength="4000" required aria-label="Your message" placeholder="Hey Shreyas..."></textarea>
    <input class="w-in" name="name" maxlength="100" autocomplete="name" required aria-label="Your name" placeholder="Your name">
    <input class="w-in" name="email" type="email" maxlength="200" autocomplete="email" required aria-label="Your email" placeholder="Your email, so I can reply">
    <input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
    <p class="w-note" role="alert" hidden></p>
    <button class="w-send">POST IT →</button>
  </form>
  <div class="w-done" role="status" tabindex="-1" hidden><span class="stamp">POSTED</span><p>Got it. Thanks for writing!</p><button type="button" class="w-send">WRITE ANOTHER</button></div>
</div></dialog>`);
const env = document.querySelector('.w-env'), pop = document.querySelector('.w-pop'), form = pop.querySelector('form');
const note = pop.querySelector('.w-note'), send = form.querySelector('.w-send'), done = pop.querySelector('.w-done');
const posted = on => { form.hidden = on; done.hidden = !on; };

env.onclick = () => pop.showModal();
pop.querySelector('.w-x').onclick = () => pop.close();
pop.addEventListener('pointerdown', e => { if (e.target === pop) pop.close(); });          // a press outside the letter; what was typed stays
pop.addEventListener('close', () => { if (!done.hidden) posted(false); });
pop.addEventListener('keydown', e => e.stopPropagation());                                  // or typing would walk around the museum
done.querySelector('button').onclick = () => { posted(false); form.elements.message.focus(); };

form.addEventListener('submit', async e => {
  e.preventDefault(); if (send.disabled) return;
  const data = Object.fromEntries(new FormData(form));
  note.hidden = true; send.disabled = true; send.textContent = 'POSTING...';
  try {
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: KEY, subject: `${data.name} wrote to you from your site`, from_name: 'My website', ...data, page: location.pathname }) });
    if (!r.ok || !(await r.json()).success) throw new Error(r.status);
    form.reset(); posted(true); done.focus();
  } catch {
    note.textContent = 'That didn’t send. Your message is still here, so please try again in a minute.'; note.hidden = false;
  }
  send.disabled = false; send.textContent = 'POST IT →';
});
})();
