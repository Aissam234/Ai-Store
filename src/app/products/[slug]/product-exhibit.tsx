import type { CSSProperties } from "react";
import type { Product } from "@/types/catalog";
import { DepthStage } from "@/components/depth-stage";
import { ProductImage } from "@/components/product-image";
import { ExhibitControl } from "./exhibit-control";
import "./exhibit.css";

// Only the selected design is rendered. Product data and photography still come from the catalog.
function artwork(slug: string) {
  if (slug.startsWith("chatgpt")) return ["flower", "#f14552", "#adb9c4"];
  if (slug.startsWith("claude")) return ["sun", "#ff864e", "#e63329"];
  if (slug.startsWith("capcut")) return ["cut", "#ff4054", "#9bb9d5"];
  if (slug.startsWith("netflix")) return ["film", "#ff2036", "#ae001d"];
  if (slug.startsWith("canva")) return ["curve", "#12d6e5", "#ac42ff"];
  if (slug.startsWith("spotify")) return ["vinyl", "#25e675", "#00a184"];
  if (slug.startsWith("duolingo")) return ["speech", "#97e924", "#12ba79"];
  if (slug.startsWith("youtube")) return ["pulse", "#ff2236", "#fe558c"];
  if (/^(gemini|google-ai)/.test(slug)) return ["prism", "#518aff", "#e454c1"];
  return ["orbit", "#ff334f", "#d52442"];
}

function series(count: number, draw: (i: number) => React.ReactNode) {
  return Array.from({ length: count }, (_, i) =>
    <g key={i} style={{ "--i": i } as CSSProperties}>{draw(i)}</g>);
}

function Traces({ scene, extended }: { scene: string; extended: boolean }) {
  switch (scene) {
    case "flower":
      return series(12, i => <ellipse transform={`rotate(${i * 15})`} rx="106" ry="230"/>);
    case "sun":
      const rays = extended ? 56 : 32;
      return series(rays, i => <path transform={`rotate(${360 * i / rays})`} strokeWidth={i % 4 ? 1 : 4}
        d={`M0 -133V-${i % 4 ? 217 - i % 3 * 8 : 234}`}/>);
    case "cut":
      return series(7, i => <g transform={`translate(0 ${i * 9 - 27}) rotate(-12)`}>
        <path d="M-252 85 252 -85 M-252 -85 252 85"/>
        <path strokeDasharray="2 10" d="M-250 178H250M-250 -178H250"/>
      </g>);
    case "film":
      return series(15, i => <path strokeWidth={i % 3 ? 2 : 7}
        d={`M${i * 6 - 242} -268l90 536 M${i * 6 + 158} 268l-90 -536`}/>);
    case "curve":
      return <>
        {series(8, i => <ellipse transform={`rotate(${i * 6 - 46})`} rx="273" ry="139"/>)}
        <g fill="currentColor"><path d="M-174 -174H174V174H-174Z" fill="none" strokeDasharray="5 6"/>
          {series(4, i => <rect transform={`rotate(${90 * i})`} x="168" y="168" width="12" height="12" rx="2"/>)}
        </g>
      </>;
    case "vinyl":
      return series(18, i => <circle r={148 + i * 5} strokeWidth={i % 5 ? 1 : 3} strokeDasharray={i % 3 ? undefined : "104 8 22 5"}/>);
    case "speech":
      return series(5, i => <g transform={`rotate(${i * 5 - 10}) scale(${1.08 - i * .044})`}>
        <path d="M-215 48V-50Q-215 -194 0 -194T215 -50V42Q215 149 87 182L11 226V193Q-215 193 -215 48Z"/>
      </g>);
    case "pulse":
      return series(49, i => {
        const x = (i - 24) * 10;
        const h = 16 + (i * 37 % 83);
        return <path strokeWidth="5" d={`M${x} -${h}V${h}`}/>;
      });
    case "prism":
      return series(10, i => <path transform={`rotate(${i * 9})`} d="M0 -242Q12 -12 242 0Q12 12 0 242Q-12 12 -242 0Q-12 -12 0 -242Z"/>);
    default:
      return series(5, i => <ellipse transform={`rotate(${i * 36})`} rx="230" ry="140"/>);
  }
}

export function ProductExhibit({ product }: { product: Product }) {
  const [scene, tone, edge] = artwork(product.slug);
  const extended = scene === "sun" && (product.apiCreditUsd ?? 0) > 100;
  return <DepthStage showcase={product.slug}>
    <ExhibitControl name={product.name} scene={scene} tone={tone} edge={edge}>
      <svg className="exhibit-lines" viewBox="-250 -250 500 500" fill="none" stroke="currentColor"
        strokeLinecap="round" aria-hidden="true">
        <Traces scene={scene} extended={extended}/>
      </svg>
      <span className="exhibit-tile">
        <ProductImage eager darkSrc={product.imageDarkUrl} lightSrc={product.imageLightUrl}
          src={product.imageUrl} name={product.name}>
          <span className="exhibit-mark" dir="auto">
            <b>{product.name.split(" ")[0]}</b>
            <span>{product.name.split(" ").slice(1).join(" ")}</span>
          </span>
        </ProductImage>
      </span>
    </ExhibitControl>
  </DepthStage>;
}
