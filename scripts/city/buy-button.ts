/** City · what the buy button in the two shops says and how it looks: gold when he has the coins, grey (and not to be pressed) when he hasn't. */
export const buyLabel = (price: number, have: number): { say: string; can: boolean } =>
  have >= price ? { say: `Buy for ${price}`, can: true } : { say: `${price - have} more ${price - have === 1 ? "coin" : "coins"}`, can: false };
export const buyLook = (can: boolean): string => (can ? "background:#f0b84a;color:#14203a" : "background:rgba(92,98,112,.9);color:#e4e7ee");
