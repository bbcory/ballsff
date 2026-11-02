import logo from "@/assets/bb-sports-logo.jpeg.asset.json";

/** The supplied BB Sports logo, shared by app chrome and creator exports. */
export function BrandLogo({ className = "h-12 w-12" }: { className?: string }) {
  return <img src={logo.url} alt="BB Sports" className={`shrink-0 rounded-full object-contain ${className}`} />;
}