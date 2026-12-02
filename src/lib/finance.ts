import type { Contribution, Item, Member } from "./types";

export function itemCost(i: Pick<Item, "quantity" | "unitPrice" | "shippingFee">): number {
  return i.quantity * i.unitPrice + i.shippingFee;
}

/** Anything past "To order" means the money is committed. */
export function isPurchased(status: string): boolean {
  return status !== "to_order";
}

export type MemberBalance = {
  member: Member;
  /** Net money put into the common fund (contributions − refunds). */
  fundIn: number;
  /** Items this member paid for out of their own pocket. */
  paidDirect: number;
  /** fundIn + paidDirect */
  contributed: number;
  /** This member's equal share of the total spent (0 if they don't split costs). */
  share: number;
  /** contributed − share. Negative = owes money, positive = should get money back. */
  balance: number;
};

export type Finance = {
  spent: number;
  planned: number;
  sharerCount: number;
  /** Exact average share, possibly with a fraction of a centavo (for display only). */
  perMember: number;
  collected: number;
  fundSpent: number;
  fundBalance: number;
  balances: MemberBalance[];
};

/**
 * Equal split of everything purchased among members with `splitsCost` on.
 * Centavos that don't divide evenly go to the earliest-added members, one each,
 * so the shares always add up exactly to the total.
 */
export function computeFinance(items: Item[], members: Member[], contributions: Contribution[]): Finance {
  let spent = 0;
  let planned = 0;
  let fundSpent = 0;
  const paidDirect = new Map<number, number>();
  const memberIds = new Set(members.map((m) => m.id));

  for (const item of items) {
    const cost = itemCost(item);
    if (!isPurchased(item.status)) {
      planned += cost;
      continue;
    }
    spent += cost;
    if (item.paidBy != null && memberIds.has(item.paidBy)) {
      paidDirect.set(item.paidBy, (paidDirect.get(item.paidBy) ?? 0) + cost);
    } else {
      fundSpent += cost;
    }
  }

  const fundIn = new Map<number, number>();
  let collected = 0;
  for (const c of contributions) {
    const signed = c.kind === "refund" ? -c.amount : c.amount;
    fundIn.set(c.memberId, (fundIn.get(c.memberId) ?? 0) + signed);
    collected += signed;
  }

  const sharers = members.filter((m) => m.splitsCost).sort((a, b) => a.id - b.id);
  const n = sharers.length;
  const base = n ? Math.floor(spent / n) : 0;
  const remainder = n ? spent - base * n : 0;
  const shares = new Map<number, number>();
  sharers.forEach((m, i) => shares.set(m.id, base + (i < remainder ? 1 : 0)));

  const balances: MemberBalance[] = members
    .filter((m) => m.splitsCost || fundIn.has(m.id) || paidDirect.has(m.id))
    .map((member) => {
      const fi = fundIn.get(member.id) ?? 0;
      const pd = paidDirect.get(member.id) ?? 0;
      const share = shares.get(member.id) ?? 0;
      return { member, fundIn: fi, paidDirect: pd, contributed: fi + pd, share, balance: fi + pd - share };
    });

  return {
    spent,
    planned,
    sharerCount: n,
    perMember: n ? spent / n : 0,
    collected,
    fundSpent,
    fundBalance: collected - fundSpent,
    balances,
  };
}
