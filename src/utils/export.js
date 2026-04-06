/* ═══════════════════════════════════════════
   PersonaCraft — Export Utilities
   ═══════════════════════════════════════════ */

/** Export data as JSON file download */
export function exportJSON(data, filename = 'personacraft-export') {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, `${filename}.json`);
}

/** Export text as Markdown file download */
export function exportMarkdown(content, filename = 'persona-study') {
  const blob = new Blob([content], { type: 'text/markdown' });
  downloadBlob(blob, `${filename}.md`);
}

/** Export text as Plain Text file download */
export function exportText(content, filename = 'persona-study') {
  const blob = new Blob([content], { type: 'text/plain' });
  downloadBlob(blob, `${filename}.txt`);
}

/** Copy text to clipboard with visual feedback */
export async function copyToClipboard(text, buttonEl) {
  try {
    await navigator.clipboard.writeText(text);
    if (buttonEl) {
      const orig = buttonEl.textContent;
      buttonEl.textContent = 'Copiado ✓';
      setTimeout(() => buttonEl.textContent = orig, 2000);
    }
    return true;
  } catch {
    return false;
  }
}

/** Download a blob as a file */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
