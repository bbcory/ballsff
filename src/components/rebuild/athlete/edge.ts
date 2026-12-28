/**
 * A bright edge a place puts behind the players (the Cage at night, park/courts/cage.ts). Black, as it is everywhere else,
 * adds nothing: the picture is the one it always was.
 */
import { Color } from "three";

export const EDGE = {
  uEdge: { value: new Color(0, 0, 0) },
  /** How much of the edge dark cloth and hair take (1 = all): on them a strong one reads as a white outline. */
  uEdgeDark: { value: 1 },
  /** Above 0 only while the floor's mirror picture is drawn: a man's image is gone a couple of feet up him. */
  uFade: { value: 0 },
};
/** The line both players' paints run just before the light is handed on. */
export const EDGE_GLSL = "outgoingLight += uEdge * mix( uEdgeDark, 1.0, smoothstep( 0.04, 0.22, dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ) ) ) * smoothstep( 0.42, 0.86, 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ) ) * saturate( normal.y * 0.5 + 0.65 );\nif ( uFade > 0.0 ) outgoingLight *= exp( - max( cameraPosition.y - ( vViewPosition * mat3( viewMatrix ) ).y, 0.0 ) * uFade );\n";
