type Turnstile = {
  render(target: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};
const api = () => (window as Window & { turnstile?: Turnstile }).turnstile;

// Only load on explicit admission. Reader links, static pages and the guided path never need a token.
export async function visitorCheck(sitekey: string) {
  const dialog = document.querySelector<HTMLDialogElement>('#visitor-check')!;
  const target = dialog.querySelector('div')!;
  const cancel = dialog.querySelector('button')!;
  const script = document.createElement('script');
  let widget: string | undefined;
  let timer: number;
  const failure = (reason: string) => Object.assign(Error(reason), { status: 503 });
  cancel.disabled = false;
  dialog.showModal();
  try {
    return await new Promise<string>((resolve, reject) => {
      const stop = () => reject(failure('Visitor check cancelled. Try again or use the guided demo.'));
      const failed = () => reject(failure('Could not verify this visit. Try again or use the guided demo.'));
      cancel.onclick = dialog.oncancel = stop;
      timer = window.setTimeout(failed, 90_000);
      const render = () => {
        try {
          widget = api()!.render(target, {
            sitekey, action: 'acorn_open', size: 'flexible', retry: 'never',
            callback: resolve, 'error-callback': failed, 'expired-callback': failed,
          });
        } catch { failed(); }
      };
      if (api()) return render();
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = render;
      script.onerror = failed;
      document.head.append(script);
    });
  } finally {
    clearTimeout(timer!);
    script.onload = script.onerror = cancel.onclick = dialog.oncancel = null;
    script.remove();
    dialog.close();
    if (widget !== undefined) api()?.remove(widget);
    target.replaceChildren();
  }
}
