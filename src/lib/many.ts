/** "1 yard", "3 yards": a number with its word. */
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
