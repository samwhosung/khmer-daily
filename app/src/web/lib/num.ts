/** A number as both apps write it: "4,871", whatever language the phone is in ("4.871" on a German one reads as four point eight). */
export const num = (n: number): string => n.toLocaleString('en-US')
