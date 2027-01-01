import { showToast } from './toast';

const buttonTimers = new WeakMap<
  HTMLButtonElement,
  ReturnType<typeof setTimeout>
>();

document.addEventListener('click', async (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>(
    '[data-copy], [data-copy-code]',
  );

  if (!button) return;

  const value =
    button.dataset.copy ??
    button
      .closest('.code-block, .code-block-container')
      ?.querySelector('pre code')?.textContent;

  if (!value) return;

  const isEn = document.documentElement.lang === 'en';
  const fallbackDefault = isEn ? 'Copy' : 'コピー';
  const fallbackCopied = isEn ? 'Copied' : 'コピー済み';

  const label = button.querySelector<HTMLElement>('.copy-label');
  const defaultLabel =
    button.dataset.defaultLabel ?? label?.textContent ?? fallbackDefault;

  if (!button.dataset.defaultLabel) {
    button.dataset.defaultLabel = defaultLabel;
  }

  try {
    await navigator.clipboard.writeText(value);
    showToast(isEn ? 'Copied to clipboard' : 'クリップボードにコピーしました');
    button.dataset.copied = 'true';
    if (label) {
      label.textContent = button.dataset.copiedLabel ?? fallbackCopied;
    } else if (button.hasAttribute('data-copy')) {
      button.textContent = `✓ ${fallbackCopied}`;
    }

    const prevTimer = buttonTimers.get(button);
    if (prevTimer !== undefined) {
      clearTimeout(prevTimer);
    }

    const nextTimer = setTimeout(() => {
      delete button.dataset.copied;
      if (label) {
        label.textContent = button.dataset.defaultLabel ?? fallbackDefault;
      } else if (button.hasAttribute('data-copy')) {
        button.textContent = button.dataset.defaultLabel ?? fallbackDefault;
      }
    }, 2000);
    buttonTimers.set(button, nextTimer);
  } catch {
    showToast(
      isEn
        ? 'Failed to copy. Please select and copy the text manually.'
        : 'コピーできませんでした。テキストを選択してコピーしてください。',
    );
  }
});
