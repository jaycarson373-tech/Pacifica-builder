/**
 * Real-money stakes: DISABLED. This is an interface stub only. There is no escrow, payment,
 * or custody code in this repository, and the stub refuses every call even if
 * DUEL_STAKES_ENABLED=true. Read docs/legal-checklist.md before anyone builds this:
 * paid-entry head-to-head trading contests are very likely an illegal lottery / betting
 * scheme under Criminal Code (Canada) ss. 197-207 outside a provincial scheme.
 */
export interface StakeQuote {
  duelId: string;
  amountUsd: number;
}

export interface StakeEscrow {
  readonly enabled: false;
  quote(duelId: string, amountUsd: number): Promise<never>;
  lock(duelId: string, player: string, idempotencyKey: string): Promise<never>;
  release(duelId: string, idempotencyKey: string): Promise<never>;
}

const refuse = async (): Promise<never> => {
  throw new Error("Duel stakes are disabled. Free duels only. See docs/legal-checklist.md.");
};

export const disabledEscrow: StakeEscrow = { enabled: false, quote: refuse, lock: refuse, release: refuse };
