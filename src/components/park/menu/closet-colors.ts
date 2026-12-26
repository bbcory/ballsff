/** The closet's colors. Cloth, not app theme. Each told from the next at a glance (tested). */
export interface Swatch {
  hex: string;
  name: string;
}
export const SWATCHES: readonly Swatch[] = [
  { hex: "#f4f4f2", name: "White" }, { hex: "#e0d3b8", name: "Sand" }, { hex: "#8b92a3", name: "Grey" }, { hex: "#1b1e26", name: "Black" },
  { hex: "#1d4ed8", name: "Blue" }, { hex: "#7fc4e8", name: "Sky" }, { hex: "#1f2a5c", name: "Navy" }, { hex: "#2f8f5b", name: "Green" }, { hex: "#4b5b3a", name: "Olive" },
  { hex: "#f0b429", name: "Yellow" }, { hex: "#e8702a", name: "Orange" }, { hex: "#c22f2f", name: "Red" }, { hex: "#e06a9c", name: "Pink" }, { hex: "#6d4bb8", name: "Purple" }, { hex: "#6b4630", name: "Brown" },
  { hex: "#c9cdd6", name: "Silver" }, { hex: "#4a4f5c", name: "Charcoal" }, { hex: "#0f7f86", name: "Teal" }, { hex: "#9be0c1", name: "Mint" }, { hex: "#b6e63c", name: "Lime" }, { hex: "#c9b4f0", name: "Lavender" },
  { hex: "#f7b89a", name: "Peach" }, { hex: "#d9357e", name: "Magenta" }, { hex: "#7a1c2b", name: "Wine" }, { hex: "#b8862f", name: "Mustard" }, { hex: "#3d63a8", name: "Denim" },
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
