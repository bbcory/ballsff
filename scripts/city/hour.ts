/** Day or night in the city: what the address asks for (`hour=day|night`), and when it asks for nothing, what the phone's own clock says. */
export const nightAt = (asked: string | null, now: Date = new Date()): boolean => (asked === "day" || asked === "night" ? asked === "night" : now.getHours() >= 19 || now.getHours() < 6);
