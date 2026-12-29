/** "12 yds", "1 yd", "-1 yd": the short word after a number of yards. */
export const yds = (n: number): string => `${n} ${Math.abs(n) === 1 ? "yd" : "yds"}`;
