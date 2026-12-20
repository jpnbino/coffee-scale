// Overview: the "Can I order?" status line shows the same verdict as the
// checklists on Build & manufacture (computed by order-status.mjs).
import { selectedPromise } from './revision.mjs';
import { orderStatus } from './order-status.mjs';
import { orderSummary } from './readiness-model.mjs';

const line = document.getElementById('status-order');
if (line) {
  const MARK = { ok: '✓', todo: '!', pending: '–' };
  const show = ({ state, text }) => {
    line.className = `state-${state}`;
    line.querySelector('.readiness-mark').textContent = MARK[state];
    line.querySelector('.status-text').textContent = text;
  };
  try { show(orderSummary(await orderStatus(await selectedPromise))); }
  catch (error) { show({ state: 'pending', text: `Order readiness could not be checked: ${error.message}` }); }
}
