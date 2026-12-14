/**
 * VoteChain Core Frontend Utilities
 */

window.VoteChain = (() => {
  const csrfToken = () =>
    document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

  function showToast(message, type = 'info', duration = 4200) {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const span = document.createElement('span');
    span.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.style.cssText = 'background:transparent;border:none;color:#94A3B8;cursor:pointer;font-size:1.1rem;line-height:1;';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(span);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => toast.remove(), duration);
    }
  }

  async function apiFetch(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = {
      Accept: 'application/json',
      ...(options.headers || {}),
    };

    if (method !== 'GET' && method !== 'HEAD') {
      headers['X-CSRF-Token'] = csrfToken();
      if (!(options.body instanceof FormData) && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    const response = await fetch(endpoint, {
      ...options,
      method,
      headers,
      credentials: 'same-origin',
    });

    const data = await response.json().catch(() => ({
      success: false,
      message: 'Unexpected server response.',
    }));

    if (!response.ok || !data.success) {
      throw new Error(data.message || `Request failed (${response.status})`);
    }
    return data;
  }

  function confirmDialog({ title = 'Confirm Action', message = 'Are you sure?', confirmText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      let backdrop = document.getElementById('vcConfirmModal');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'vcConfirmModal';
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="vcConfirmTitle">
            <h3 id="vcConfirmTitle" style="margin-bottom:0.5rem;"></h3>
            <p id="vcConfirmMsg" style="color:var(--vc-muted);margin-bottom:1.5rem;"></p>
            <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
              <button type="button" class="btn btn-outline" id="vcConfirmCancel">Cancel</button>
              <button type="button" class="btn" id="vcConfirmOk"></button>
            </div>
          </div>`;
        document.body.appendChild(backdrop);
      }

      document.getElementById('vcConfirmTitle').textContent = title;
      document.getElementById('vcConfirmMsg').textContent = message;
      const okBtn = document.getElementById('vcConfirmOk');
      const cancelBtn = document.getElementById('vcConfirmCancel');
      okBtn.textContent = confirmText;
      okBtn.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;

      const cleanup = (result) => {
        backdrop.classList.remove('open');
        okBtn.onclick = null;
        cancelBtn.onclick = null;
        resolve(result);
      };

      okBtn.onclick = () => cleanup(true);
      cancelBtn.onclick = () => cleanup(false);
      backdrop.classList.add('open');
      okBtn.focus();
    });
  }

  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.getAttribute('data-toggle-password'));
        if (!input) return;
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        btn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
      });
    });
  }

  function initSidebar() {
    const sidebar = document.getElementById('appSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const toggle = document.getElementById('sidebarToggle');
    if (!sidebar || !toggle) return;

    const close = () => {
      sidebar.classList.remove('open');
      overlay?.classList.remove('open');
    };
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      overlay?.classList.toggle('open');
    });
    overlay?.addEventListener('click', close);
  }

  function initTableSearch() {
    const globalSearch = document.getElementById('topbarSearchInput');
    if (!globalSearch) return;
    globalSearch.addEventListener('input', (e) => {
      const term = e.target.value.trim().toLowerCase();
      document.querySelectorAll('table[data-searchable] tbody tr').forEach((row) => {
        row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
      });
    });
  }

  function initConfirmForms() {
    document.querySelectorAll('form[data-confirm]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        if (form.dataset.confirmed === 'true') return;
        e.preventDefault();
        const ok = await confirmDialog({
          title: form.dataset.confirmTitle || 'Confirm Action',
          message: form.dataset.confirm,
          confirmText: form.dataset.confirmBtn || 'Proceed',
          danger: form.dataset.confirmDanger === 'true',
        });
        if (ok) {
          form.dataset.confirmed = 'true';
          form.submit();
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
    initPasswordToggles();
    initSidebar();
    initTableSearch();
    initConfirmForms();
  });

  return {
    showToast,
    apiFetch,
    confirmDialog,
    csrfToken,
  };
})();
