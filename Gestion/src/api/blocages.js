/**
 * S1 — MANDAT-40, lot 32 — les blocages financiers, que la comptabilité ou le Director lèvent par dérogation.
 */
import { call } from './client.js';

const M = 'portal_app.api.finance.financial_blocking.';

/** 🟢 `financial_blocking.list_financial_blocks()`. Un étudiant par ligne, avec tous ses blocages actifs ; la garde est celle de la levée. */
export const listFinancialBlocks = () => call(M + 'list_financial_blocks');

/** 🟢 `financial_blocking.manual_unblock(student_id, reason)`. ÉCRITURE. Lève tous les blocages financiers de l'étudiant, qui reçoit le motif. */
export const liftFinancialBlocks = (p) => call(M + 'manual_unblock', { student_id: p.student_id, reason: p.reason });
