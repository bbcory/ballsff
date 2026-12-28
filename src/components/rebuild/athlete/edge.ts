/**
 * A bright edge a place puts behind the players (the Cage at night, park/courts/cage.ts). Black, as it is everywhere else,
 * adds nothing: the picture is the one it always was.
 */
import { Color } from "three";

/** `uFade` is above 0 only while the floor's mirror picture is drawn: a man's image is gone a couple of feet up him. */
export const EDGE = { uEdge: { value: new Color(0, 0, 0) }, uFade: { value: 0 } };
/** The line both players' paints run just before the light is handed on. */
export const EDGE_GLSL = "outgoingLight += uEdge * smoothstep( 0.42, 0.86, 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ) ) * saturate( normal.y * 0.5 + 0.65 );\nif ( uFade > 0.0 ) outgoingLight *= exp( - max( cameraPosition.y - ( vViewPosition * mat3( viewMatrix ) ).y, 0.0 ) * uFade );\n";
