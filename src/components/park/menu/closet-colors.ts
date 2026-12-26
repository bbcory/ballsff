/** The closet's colors. Cloth, not app theme. 23 at the most (three rows of eight, the name first), each told from the next at a glance. */
export interface Swatch {
  hex: string;
  name: string;
}
export const SWATCHES: readonly Swatch[] = [
  { hex: "#f4f4f2", name: "White" }, { hex: "#e0d3b8", name: "Sand" }, { hex: "#8b92a3", name: "Grey" }, { hex: "#1b1e26", name: "Black" },
  { hex: "#1d4ed8", name: "Blue" }, { hex: "#7fc4e8", name: "Sky" }, { hex: "#1f2a5c", name: "Navy" }, { hex: "#2f8f5b", name: "Green" }, { hex: "#4b5b3a", name: "Olive" },
  { hex: "#f0b429", name: "Yellow" }, { hex: "#e8702a", name: "Orange" }, { hex: "#c22f2f", name: "Red" }, { hex: "#e06a9c", name: "Pink" }, { hex: "#6d4bb8", name: "Purple" }, { hex: "#6b4630", name: "Brown" },
];
/** Shoes in colors that go together, one tap each. */
export const SHOE_WAYS: readonly { name: string; shoe: string; shoeB: string; sole: string }[] = [
  { name: "White and blue", shoe: "#f4f4f2", shoeB: "#1d4ed8", sole: "#f4f4f2" },
  { name: "Black and white", shoe: "#1b1e26", shoeB: "#f4f4f2", sole: "#f4f4f2" },
  { name: "Red and black", shoe: "#c22f2f", shoeB: "#1b1e26", sole: "#f4f4f2" },
  { name: "All white", shoe: "#f4f4f2", shoeB: "#e0d3b8", sole: "#f4f4f2" },
  { name: "Wheat", shoe: "#b9813f", shoeB: "#6b4630", sole: "#2a2018" },
  { name: "Green and yellow", shoe: "#2f8f5b", shoeB: "#f0b429", sole: "#f4f4f2" },
];
